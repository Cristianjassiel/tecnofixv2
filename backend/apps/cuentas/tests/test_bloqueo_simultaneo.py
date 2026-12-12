"""Bloqueo con intentos simultáneos (8.3, QA-02).

Corre con hilos contra PostgreSQL: cada hilo usa su propia conexión, como los
procesos de Gunicorn. En SQLite en memoria los hilos no comparten la base, así
que ahí se omite.
"""

import threading
import unittest
from collections import Counter
from unittest import mock

from django.core.cache import cache
from django.db import connection, connections
from django.test import TransactionTestCase
from rest_framework.test import APIClient
from rest_framework.throttling import ScopedRateThrottle

from apps.core.models import AccionAuditoria, RegistroAuditoria
from apps.cuentas import services
from apps.cuentas.tests.fabricas import CONTRASENA_DE_PRUEBA, crear_administrador

LOGIN = "/api/auth/login/"


@unittest.skipUnless(connection.vendor == "postgresql", "Requiere PostgreSQL.")
class IntentosSimultaneosTests(TransactionTestCase):
    # Sin esto, el vaciado al terminar cada prueba emite ``post_migrate``, que
    # vuelve a crear los tipos de contenido con otras llaves; la siguiente
    # prueba con restauración serializada (los folios simultáneos de órdenes)
    # choca al reinsertar los suyos. Con ``serialized_rollback`` el vaciado no
    # emite la señal y esta prueba arranca con la base restaurada, igual que esa.
    serialized_rollback = True

    def setUp(self):
        # La caché vive en una tabla que el TransactionTestCase no vacía.
        cache.clear()
        self.addCleanup(cache.clear)
        # Solo el bloqueo propio: el límite de 10 por minuto taparía el de la IP.
        patron = mock.patch.object(
            ScopedRateThrottle, "allow_request", return_value=True
        )
        patron.start()
        self.addCleanup(patron.stop)
        # Cuenta cuántas contraseñas se revisan de verdad.
        self.revisadas = 0
        candado = threading.Lock()
        autenticar_original = services.authenticate

        def contar(*argumentos, **opciones):
            with candado:
                self.revisadas += 1
            return autenticar_original(*argumentos, **opciones)

        patron = mock.patch.object(services, "authenticate", side_effect=contar)
        patron.start()
        self.addCleanup(patron.stop)

    def _a_la_vez(self, peticiones):
        """Manda las peticiones ``(usuario, ip)`` al mismo tiempo; devuelve los códigos."""
        salida = threading.Barrier(len(peticiones))
        codigos = []

        def intentar(usuario, ip):
            try:
                salida.wait()
                respuesta = APIClient().post(
                    LOGIN,
                    {"usuario": usuario, "contrasena": "equivocada"},
                    format="json",
                    REMOTE_ADDR=ip,
                )
                codigos.append(respuesta.status_code)
            finally:
                connections.close_all()

        hilos = [threading.Thread(target=intentar, args=datos) for datos in peticiones]
        for hilo in hilos:
            hilo.start()
        for hilo in hilos:
            hilo.join()
        self.assertEqual(len(codigos), len(peticiones))
        return Counter(codigos)

    def test_veinte_intentos_a_la_vez_revisan_cinco_contrasenas_como_maximo(self):
        victima = crear_administrador(usuario="victima")
        codigos = self._a_la_vez(
            [(victima.username, f"10.0.8.{numero}") for numero in range(20)]
        )

        self.assertLessEqual(self.revisadas, 5, codigos)
        self.assertLessEqual(codigos[401], 4, codigos)
        self.assertEqual(codigos[401] + codigos[429], 20, codigos)
        # La cuenta quedó bloqueada: ni la contraseña correcta entra.
        correcta = APIClient().post(
            LOGIN,
            {"usuario": victima.username, "contrasena": CONTRASENA_DE_PRUEBA},
            format="json",
            REMOTE_ADDR="10.0.9.1",
        )
        self.assertEqual(correcta.status_code, 429)
        self.assertEqual(
            RegistroAuditoria.objects.filter(
                accion=AccionAuditoria.CUENTA_BLOQUEADA
            ).count(),
            1,
        )

    def test_treinta_intentos_a_la_vez_desde_una_ip_revisan_veinte_como_maximo(self):
        crear_administrador(usuario="roberto")
        codigos = self._a_la_vez(
            [(f"persona{numero}", "10.0.10.1") for numero in range(30)]
        )

        self.assertLessEqual(self.revisadas, 20, codigos)
        self.assertLessEqual(codigos[401], 19, codigos)
        correcta = APIClient().post(
            LOGIN,
            {"usuario": "roberto", "contrasena": CONTRASENA_DE_PRUEBA},
            format="json",
            REMOTE_ADDR="10.0.10.1",
        )
        self.assertEqual(correcta.status_code, 429)

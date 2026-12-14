"""Límites ``login`` y ``recuperar`` con peticiones simultáneas (4.2, QA-21).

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

from apps.cuentas import services
from apps.cuentas.tests.fabricas import CONTRASENA_DE_PRUEBA, crear_administrador

LOGIN = "/api/auth/login/"
RECUPERAR = "/api/auth/recuperar/"


@unittest.skipUnless(connection.vendor == "postgresql", "Requiere PostgreSQL.")
class LimitesSimultaneosTests(TransactionTestCase):
    # Misma razón que en ``test_bloqueo_simultaneo``.
    serialized_rollback = True

    def setUp(self):
        # La caché vive en una tabla que el TransactionTestCase no vacía.
        cache.clear()
        self.addCleanup(cache.clear)

    def _a_la_vez(self, ruta, cuerpos, ip):
        """Manda todos los cuerpos al mismo tiempo; devuelve las respuestas."""
        salida = threading.Barrier(len(cuerpos))
        respuestas = []

        def pedir(cuerpo):
            try:
                salida.wait()
                respuestas.append(
                    APIClient().post(ruta, cuerpo, format="json", REMOTE_ADDR=ip)
                )
            finally:
                connections.close_all()

        hilos = [threading.Thread(target=pedir, args=(cuerpo,)) for cuerpo in cuerpos]
        for hilo in hilos:
            hilo.start()
        for hilo in hilos:
            hilo.join()
        self.assertEqual(len(respuestas), len(cuerpos))
        return respuestas

    def _revisar(self, respuestas, correcto, limite, segundos):
        codigos = Counter(respuesta.status_code for respuesta in respuestas)
        self.assertEqual(
            codigos, {correcto: limite, 429: len(respuestas) - limite}, codigos
        )
        for respuesta in respuestas:
            if respuesta.status_code == 429:
                cuerpo = respuesta.json()
                self.assertEqual(set(cuerpo), {"mensaje", "codigo", "reintentarEn"})
                self.assertEqual(cuerpo["codigo"], "DEMASIADAS_SOLICITUDES")
                self.assertTrue(1 <= cuerpo["reintentarEn"] <= segundos, cuerpo)

    def test_treinta_accesos_correctos_a_la_vez_dejan_entrar_a_diez(self):
        # Una cuenta por petición, para no llegar al bloqueo por usuario.
        cuerpos = [
            {
                "usuario": crear_administrador(usuario=f"persona{numero}").username,
                "contrasena": CONTRASENA_DE_PRUEBA,
            }
            for numero in range(30)
        ]
        respuestas = self._a_la_vez(LOGIN, cuerpos, "10.0.21.1")
        self._revisar(respuestas, 200, limite=10, segundos=60)

    def test_veinte_recuperaciones_a_la_vez_dejan_pasar_cinco(self):
        cuerpos = [{"correo": f"nadie{numero}@example.com"} for numero in range(20)]
        respuestas = self._a_la_vez(RECUPERAR, cuerpos, "10.0.21.2")
        self._revisar(respuestas, 204, limite=5, segundos=3600)

    def test_el_turno_se_suelta_antes_de_revisar_la_contrasena(self):
        crear_administrador(usuario="roberto")
        candados = []
        autenticar = services.authenticate

        def mirar(*argumentos, **opciones):
            with connection.cursor() as cursor:
                cursor.execute(
                    "SELECT count(*) FROM pg_locks WHERE locktype = 'advisory' "
                    "AND pid = pg_backend_pid()"
                )
                candados.append(cursor.fetchone()[0])
            return autenticar(*argumentos, **opciones)

        with mock.patch.object(services, "authenticate", side_effect=mirar):
            respuesta = APIClient().post(
                LOGIN,
                {"usuario": "roberto", "contrasena": CONTRASENA_DE_PRUEBA},
                format="json",
            )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(candados, [0])

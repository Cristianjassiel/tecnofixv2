"""Alta de una orden mientras otra persona edita o borra su equipo (QA-18).

El alta bloquea la fila del equipo antes de crear la orden, igual que la
edición y el borrado del equipo en ``apps.clientes.services``. Corre con hilos
contra PostgreSQL: cada hilo usa su propia conexión. En SQLite en memoria los
hilos no comparten la base, así que ahí se omite.
"""

import threading
import time
import unittest
from datetime import timedelta
from unittest import mock

from django.db import connection, connections
from django.test import TransactionTestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.clientes.models import Equipo
from apps.clientes.tests.fabricas import crear_cliente, crear_equipo
from apps.core.errores import Codigo
from apps.cuentas.tests.fabricas import crear_administrador, crear_recepcionista
from apps.ordenes.models import OrdenServicio

# Segundos máximos que se espera cada paso antes de dar la prueba por fallida.
LIMITE = 10


def como(usuario):
    cliente = APIClient()
    cliente.force_authenticate(usuario)
    return cliente


@unittest.skipUnless(connection.vendor == "postgresql", "Requiere PostgreSQL.")
class AltaConEquipoSimultaneoTests(TransactionTestCase):
    # Sin esto, vaciar las tablas al terminar rompe las pruebas que siguen.
    serialized_rollback = True

    def setUp(self):
        self.recepcionista = crear_recepcionista()
        self.administrador = crear_administrador()
        self.cliente = crear_cliente(nombre_completo="María López")
        self.equipo = crear_equipo(self.cliente)

    def registrar(self):
        return como(self.recepcionista).post(
            "/api/ordenes/",
            {
                "equipo": self.equipo.pk,
                "fallaReportada": "No enciende desde ayer.",
                "categoriaFalla": "carga",
                "fechaEntregaEstimada": (
                    timezone.localdate() + timedelta(days=1)
                ).isoformat(),
            },
            format="json",
        )

    def primero_y_durante(self, clase, metodo, primera, segunda):
        """Corre ``primera`` y la detiene justo después de ``clase.metodo``,
        con su transacción abierta; entonces corre ``segunda``. Devuelve las
        respuestas ``(primera, segunda)`` y si la segunda quedó esperando un
        bloqueo de PostgreSQL mientras la primera seguía abierta.

        La segunda abre su conexión antes de empezar (en Windows conectar puede
        tardar segundos), y la espera se mira en ``pg_stat_activity``, no con
        el reloj."""
        original = getattr(clase, metodo)
        llego, soltar = threading.Event(), threading.Event()
        conectada, arrancar = threading.Event(), threading.Event()
        respuestas, procesos = {}, {}

        def con_pausa(objeto, *argumentos, **opciones):
            resultado = original(objeto, *argumentos, **opciones)
            if threading.current_thread().name == "primera":
                llego.set()
                soltar.wait(LIMITE)
            return resultado

        def correr_primera():
            try:
                respuestas["primera"] = primera()
            finally:
                connections.close_all()

        def correr_segunda():
            try:
                with connections["default"].cursor() as cursor:
                    cursor.execute("SELECT pg_backend_pid()")
                    procesos["segunda"] = cursor.fetchone()[0]
                conectada.set()
                arrancar.wait(LIMITE)
                respuestas["segunda"] = segunda()
            finally:
                connections.close_all()

        def esperando_bloqueo(hilo):
            """``True`` en cuanto la segunda espera un bloqueo; ``False`` si
            termina sin esperar."""
            for _ in range(LIMITE * 20):
                if not hilo.is_alive():
                    return False
                with connection.cursor() as cursor:
                    cursor.execute(
                        "SELECT wait_event_type FROM pg_stat_activity WHERE pid = %s",
                        [procesos["segunda"]],
                    )
                    fila = cursor.fetchone()
                if fila and fila[0] == "Lock":
                    return True
                time.sleep(0.05)
            return False

        hilo_primera = threading.Thread(target=correr_primera, name="primera")
        hilo_segunda = threading.Thread(target=correr_segunda, name="segunda")
        with mock.patch.object(clase, metodo, con_pausa):
            hilo_segunda.start()
            self.assertTrue(conectada.wait(LIMITE))
            hilo_primera.start()
            self.assertTrue(llego.wait(LIMITE))
            arrancar.set()
            espero = esperando_bloqueo(hilo_segunda)
            soltar.set()
            hilo_primera.join()
            hilo_segunda.join()
        return respuestas["primera"], respuestas["segunda"], espero

    def test_cambiar_el_cliente_espera_a_la_orden_y_responde_409(self):
        otro = crear_cliente(nombre_completo="Jorge Téllez")
        alta, edicion, espero = self.primero_y_durante(
            OrdenServicio,
            "save",
            self.registrar,
            lambda: como(self.recepcionista).patch(
                f"/api/equipos/{self.equipo.pk}/", {"cliente": otro.pk}, format="json"
            ),
        )
        self.assertTrue(espero)
        self.assertEqual(alta.status_code, 201)
        self.assertEqual(edicion.status_code, 409)
        self.assertEqual(edicion.json()["codigo"], Codigo.CONFLICTO)
        self.equipo.refresh_from_db()
        self.assertEqual(self.equipo.cliente_id, self.cliente.pk)
        orden = OrdenServicio.objects.get(folio=alta.json()["folio"])
        self.assertEqual(orden.equipo.cliente_id, self.cliente.pk)

    def test_borrar_el_equipo_espera_a_la_orden_y_responde_409(self):
        alta, borrado, espero = self.primero_y_durante(
            OrdenServicio,
            "save",
            self.registrar,
            lambda: como(self.administrador).delete(f"/api/equipos/{self.equipo.pk}/"),
        )
        self.assertTrue(espero)
        self.assertEqual(alta.status_code, 201)
        self.assertEqual(borrado.status_code, 409)
        self.assertEqual(borrado.json()["codigo"], Codigo.CONFLICTO)
        self.assertTrue(Equipo.objects.filter(pk=self.equipo.pk).exists())
        self.assertEqual(OrdenServicio.objects.filter(equipo=self.equipo).count(), 1)

    def test_alta_de_un_equipo_que_se_borra_antes_responde_400(self):
        borrado, alta, espero = self.primero_y_durante(
            Equipo,
            "delete",
            lambda: como(self.administrador).delete(f"/api/equipos/{self.equipo.pk}/"),
            self.registrar,
        )
        self.assertTrue(espero)
        self.assertEqual(borrado.status_code, 204)
        self.assertEqual(alta.status_code, 400)
        self.assertIn("equipo", alta.json()["errores"])
        self.assertFalse(OrdenServicio.objects.exists())

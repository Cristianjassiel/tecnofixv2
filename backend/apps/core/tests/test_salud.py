"""GET /api/salud/ (sección 5.7)."""

from unittest import mock

from django.db import OperationalError
from django.test import TestCase
from rest_framework.test import APIClient


class SaludTests(TestCase):
    def setUp(self):
        self.cliente = APIClient()

    def test_responde_200_con_la_base_arriba(self):
        respuesta = self.cliente.get("/api/salud/")
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json(), {"estado": "ok", "baseDatos": "ok"})

    def test_responde_503_con_la_base_abajo(self):
        with (
            mock.patch(
                "apps.core.salud.connection.cursor",
                side_effect=OperationalError("sin conexión a 10.0.0.5"),
            ),
            self.assertLogs("apps.core.salud", level="ERROR"),
        ):
            respuesta = self.cliente.get("/api/salud/")
        self.assertEqual(respuesta.status_code, 503)
        self.assertEqual(respuesta.json(), {"estado": "error", "baseDatos": "error"})
        self.assertNotIn("10.0.0.5", respuesta.content.decode())

    def test_es_publico_y_no_pide_csrf(self):
        cliente = APIClient(enforce_csrf_checks=True)
        self.assertEqual(cliente.get("/api/salud/").status_code, 200)

    def test_no_tiene_limite_de_peticiones(self):
        from apps.core.salud import VistaSalud

        self.assertEqual(tuple(VistaSalud.throttle_classes), ())

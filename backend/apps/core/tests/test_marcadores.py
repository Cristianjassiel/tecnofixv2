"""Los marcadores de la fase B1 responden con el formato único mientras llegan sus dueños.

Esta prueba es temporal: cuando un agente implementa su módulo en B3, su ruta
deja de responder 501 y se quita de aquí (lo pide el orquestador al arquitecto).
"""

from django.test import SimpleTestCase
from rest_framework.test import APIClient


class MarcadoresTests(SimpleTestCase):
    def test_endpoint_publico_sin_implementar_responde_501(self):
        respuesta = APIClient().get("/api/auth/csrf/")
        self.assertEqual(respuesta.status_code, 501)
        self.assertEqual(
            respuesta.json(),
            {
                "mensaje": "Esta función todavía no está disponible.",
                "codigo": "DESCONOCIDO",
            },
        )

    def test_endpoint_con_sesion_pide_sesion_antes_de_responder(self):
        respuesta = APIClient().get("/api/clientes/")
        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(respuesta.json()["codigo"], "SESION_EXPIRADA")

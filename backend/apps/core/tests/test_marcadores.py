"""Un endpoint con sesión pide sesión antes de responder.

La prueba del 501 de los marcadores se quitó: en el paso 3 cada agente
implementó su módulo y esas rutas ya no responden 501.
"""

from django.test import SimpleTestCase
from rest_framework.test import APIClient


class MarcadoresTests(SimpleTestCase):
    def test_endpoint_con_sesion_pide_sesion_antes_de_responder(self):
        respuesta = APIClient().get("/api/clientes/")
        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(respuesta.json()["codigo"], "SESION_EXPIRADA")

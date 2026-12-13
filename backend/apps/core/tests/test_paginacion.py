"""Los listados devuelven { items, total, pagina, porPagina } y nunca más de 100."""

from django.test import SimpleTestCase, override_settings
from rest_framework.test import APIClient


@override_settings(ROOT_URLCONF="apps.core.tests.vistas_de_prueba")
class PaginacionTests(SimpleTestCase):
    def setUp(self):
        self.cliente = APIClient()

    def test_forma_y_tamano_por_defecto(self):
        cuerpo = self.cliente.get("/prueba/lista/").json()
        self.assertEqual(list(cuerpo), ["items", "total", "pagina", "porPagina"])
        self.assertEqual(cuerpo["total"], 250)
        self.assertEqual(cuerpo["pagina"], 1)
        self.assertEqual(cuerpo["porPagina"], 20)
        self.assertEqual(len(cuerpo["items"]), 20)

    def test_los_elementos_salen_en_camel_case(self):
        elemento = self.cliente.get("/prueba/lista/").json()["items"][0]
        self.assertEqual(elemento, {"id": 1, "nombreCompleto": "Cliente 1"})

    def test_pagina_y_por_pagina(self):
        cuerpo = self.cliente.get("/prueba/lista/?pagina=2&porPagina=50").json()
        self.assertEqual(cuerpo["pagina"], 2)
        self.assertEqual(cuerpo["porPagina"], 50)
        self.assertEqual(cuerpo["items"][0]["id"], 51)
        self.assertEqual(len(cuerpo["items"]), 50)

    def test_por_pagina_nunca_pasa_de_100(self):
        cuerpo = self.cliente.get("/prueba/lista/?porPagina=500").json()
        self.assertEqual(cuerpo["porPagina"], 100)
        self.assertEqual(len(cuerpo["items"]), 100)

    def test_pagina_inexistente_responde_no_encontrado(self):
        respuesta = self.cliente.get("/prueba/lista/?pagina=99")
        self.assertEqual(respuesta.status_code, 404)
        self.assertEqual(respuesta.json()["codigo"], "NO_ENCONTRADO")

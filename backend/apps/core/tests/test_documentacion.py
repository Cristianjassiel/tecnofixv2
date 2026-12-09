"""La documentación viva solo existe con DEBUG=True (sección 5.6)."""

import importlib

from django.test import SimpleTestCase, override_settings
from django.urls import clear_url_caches

import config.urls


def recargar_rutas():
    importlib.reload(config.urls)
    clear_url_caches()


class DocumentacionTests(SimpleTestCase):
    def tearDown(self):
        recargar_rutas()

    def test_con_debug_existen_swagger_y_el_esquema(self):
        with override_settings(DEBUG=True):
            recargar_rutas()
            self.assertEqual(self.client.get("/api/docs/").status_code, 200)
            esquema = self.client.get("/api/schema/")
            self.assertEqual(esquema.status_code, 200)
            self.assertIn(b"nombreCompleto", esquema.content)
            self.assertNotIn(b"nombre_completo", esquema.content)

    def test_sin_debug_no_existen(self):
        with override_settings(DEBUG=False):
            recargar_rutas()
            for ruta in ("/api/docs/", "/api/schema/"):
                respuesta = self.client.get(ruta)
                self.assertEqual(respuesta.status_code, 404)
                self.assertEqual(respuesta.json()["codigo"], "NO_ENCONTRADO")

"""Una petición ilegible es un 400 con la forma única, nunca un 500 (5.4)."""

import encodings
import json
import os
import pkgutil
import subprocess
import sys

from django.conf import settings
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase, override_settings
from rest_framework.test import APIClient

CUERPO_ILEGIBLE = {
    "mensaje": "Revisa los campos marcados.",
    "codigo": "VALIDACION",
    "errores": {
        "general": (
            "No pudimos leer los datos enviados. Revisa el formulario e intenta "
            "de nuevo."
        )
    },
}
CUERPO_VALIDO = {"numeroSerie": "ABCD1", "telefono": "4181234567", "precio": 10}


class ImportacionTests(SimpleTestCase):
    def test_se_puede_importar_primero_cualquier_modulo(self):
        """El lector vive en la configuración de DRF: no puede haber un ciclo."""
        for modulo in (
            "rest_framework.views",
            "apps.core.lectores",
            "apps.core.errores",
            "apps.core.codificacion",
        ):
            with self.subTest(modulo=modulo):
                proceso = subprocess.run(
                    [
                        sys.executable,
                        "-c",
                        f"import django; django.setup(); import {modulo}",
                    ],
                    cwd=settings.BASE_DIR,
                    env={
                        **os.environ,
                        "DJANGO_SETTINGS_MODULE": "config.settings.test",
                    },
                    capture_output=True,
                    text=True,
                    check=False,
                )
                self.assertEqual(proceso.returncode, 0, proceso.stderr)


@override_settings(ROOT_URLCONF="apps.core.tests.vistas_de_prueba")
class PeticionesIlegiblesTests(SimpleTestCase):
    def setUp(self):
        self.cliente = APIClient()

    def mandar(self, cuerpo, tipo="application/json", ruta="/prueba/validacion/"):
        return self.cliente.generic("POST", ruta, cuerpo, content_type=tipo)

    def assertIlegible(self, respuesta):
        self.assertEqual(respuesta.status_code, 400, respuesta.content[:200])
        self.assertEqual(respuesta["Content-Type"], "application/json")
        self.assertEqual(respuesta.json(), CUERPO_ILEGIBLE)

    def test_json_demasiado_anidado(self):
        for cuerpo in (
            "[" * 100_000,
            "[" * 100_000 + "]" * 100_000,
            # Cabe en el lector de JSON, pero no al convertir las claves.
            '{"a":' * 900 + "1" + "}" * 900,
        ):
            with self.subTest(cuerpo=cuerpo[:10]):
                respuesta = self.mandar(cuerpo)
                self.assertEqual(respuesta.status_code, 400)
                self.assertEqual(respuesta.json()["codigo"], "VALIDACION")
        self.assertIlegible(self.mandar("[" * 100_000))

    def test_cuerpo_nulo_responde_en_espanol(self):
        self.assertIlegible(self.mandar("null"))

    def test_codificacion_que_no_es_de_texto(self):
        for codificacion in ("hex", "zlib", "base64", "rot13", "idna", "undefined"):
            with self.subTest(codificacion=codificacion):
                tipo = f"application/json; charset={codificacion}"
                self.assertIlegible(self.mandar(json.dumps(CUERPO_VALIDO), tipo))
                self.assertIlegible(
                    self.mandar("a=1", f"multipart/form-data; charset={codificacion}")
                )

    def test_ninguna_codificacion_de_python_provoca_un_500(self):
        for modulo in pkgutil.iter_modules(encodings.__path__):
            with self.subTest(codificacion=modulo.name):
                respuesta = self.mandar(
                    json.dumps(CUERPO_VALIDO),
                    f"application/json; charset={modulo.name}",
                )
                self.assertIn(respuesta.status_code, (200, 400))

    def test_las_codificaciones_normales_siguen_igual(self):
        for codificacion in ("utf-8", "latin-1", "utf-16", "no-existe"):
            with self.subTest(codificacion=codificacion):
                cuerpo = json.dumps(CUERPO_VALIDO)
                if codificacion != "no-existe":
                    cuerpo = cuerpo.encode(codificacion)
                respuesta = self.mandar(
                    cuerpo, f"application/json; charset={codificacion}"
                )
                self.assertEqual(respuesta.status_code, 200, respuesta.content)

    def test_formularios_que_pasan_los_limites_de_django(self):
        casos = {
            "campos": {f"campo{n}": "1" for n in range(1500)},
            "datos": {"campo": "x" * 3_000_000},
            "archivos": {
                f"archivo{n}": SimpleUploadedFile("a.png", b"x") for n in range(150)
            },
        }
        # La segunda ruta falla fuera de DRF, al revisar el token de seguridad.
        for ruta in ("/prueba/validacion/", "/prueba/csrf-manual/"):
            for caso, datos in casos.items():
                with self.subTest(ruta=ruta, caso=caso):
                    for valor in datos.values():
                        if hasattr(valor, "seek"):
                            valor.seek(0)
                    cliente = APIClient(enforce_csrf_checks=True)
                    cliente.cookies["csrftoken"] = "a" * 32
                    self.assertIlegible(cliente.post(ruta, datos, format="multipart"))

    def test_el_formulario_mal_armado_responde_400(self):
        for ruta in ("/prueba/validacion/", "/prueba/csrf-manual/"):
            with self.subTest(ruta=ruta):
                cliente = APIClient(enforce_csrf_checks=True)
                cliente.cookies["csrftoken"] = "a" * 32
                self.assertIlegible(
                    cliente.generic(
                        "POST", ruta, "x", content_type="multipart/form-data"
                    )
                )

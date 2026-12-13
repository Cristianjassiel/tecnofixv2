"""Lectura de backend/.env: las variables del sistema siempre mandan."""

import os
import tempfile
from pathlib import Path
from unittest import mock

from django.core.exceptions import ImproperlyConfigured
from django.test import SimpleTestCase

from config.entorno import (
    cargar_archivo_de_entorno,
    leer_booleano,
    leer_lista,
    leer_texto,
)


class EntornoTests(SimpleTestCase):
    def test_carga_el_archivo_sin_pisar_variables_existentes(self):
        with tempfile.TemporaryDirectory() as carpeta:
            ruta = Path(carpeta) / ".env"
            ruta.write_text(
                '# comentario\nPRUEBA_A=uno\nexport PRUEBA_B="dos"\nPRUEBA_C=archivo\n',
                encoding="utf-8",
            )
            with mock.patch.dict(os.environ, {"PRUEBA_C": "sistema"}, clear=False):
                cargar_archivo_de_entorno(ruta)
                self.assertEqual(os.environ["PRUEBA_A"], "uno")
                self.assertEqual(os.environ["PRUEBA_B"], "dos")
                self.assertEqual(os.environ["PRUEBA_C"], "sistema")
            for nombre in ("PRUEBA_A", "PRUEBA_B"):
                os.environ.pop(nombre, None)

    def test_linea_mal_formada_avisa(self):
        with tempfile.TemporaryDirectory() as carpeta:
            ruta = Path(carpeta) / ".env"
            ruta.write_text("SIN_IGUAL\n", encoding="utf-8")
            with self.assertRaises(ImproperlyConfigured):
                cargar_archivo_de_entorno(ruta)

    def test_variable_obligatoria_faltante_avisa(self):
        with (
            mock.patch.dict(os.environ, {}, clear=True),
            self.assertRaises(ImproperlyConfigured),
        ):
            leer_texto("SECRET_KEY")

    def test_booleanos_y_listas(self):
        with mock.patch.dict(os.environ, {"BANDERA": "1", "LISTA": "a, b,,c"}):
            self.assertTrue(leer_booleano("BANDERA"))
            self.assertEqual(leer_lista("LISTA"), ["a", "b", "c"])
        with (
            mock.patch.dict(os.environ, {"BANDERA": "quizas"}),
            self.assertRaises(ImproperlyConfigured),
        ):
            leer_booleano("BANDERA")

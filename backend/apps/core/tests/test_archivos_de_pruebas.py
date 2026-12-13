"""Las pruebas guardan sus archivos en una carpeta temporal fuera del repositorio."""

from pathlib import Path

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.test import SimpleTestCase


class CarpetaDeArchivosDePruebasTests(SimpleTestCase):
    def test_la_carpeta_de_archivos_esta_fuera_del_repositorio(self):
        carpeta = Path(settings.MEDIA_ROOT).resolve()
        repositorio = Path(settings.BASE_DIR).resolve().parent
        self.assertTrue(carpeta.is_dir())
        self.assertFalse(carpeta.is_relative_to(repositorio))
        self.assertTrue(carpeta.name.startswith("tecnofix-pruebas-"))

    def test_lo_que_se_guarda_queda_en_la_carpeta_temporal(self):
        nombre = default_storage.save("evidencias/prueba.txt", ContentFile(b"hola"))
        self.addCleanup(default_storage.delete, nombre)
        ruta = Path(default_storage.path(nombre)).resolve()
        self.assertTrue(ruta.is_relative_to(Path(settings.MEDIA_ROOT).resolve()))
        self.assertFalse(
            ruta.is_relative_to(Path(settings.BASE_DIR).resolve() / "media")
        )

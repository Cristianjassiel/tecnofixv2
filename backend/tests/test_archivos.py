"""Fotos de evidencia (secciones 9.3 y 12): solo JPG y PNG de hasta 5 MB."""

from django.core.files.uploadedfile import SimpleUploadedFile

from apps.ordenes.models import EvidenciaFoto

from .utilidades import PruebaTransversal, archivo_de_imagen, navegador

MAXIMO = 5 * 1024 * 1024


def archivo(contenido, nombre="foto.png", tipo="image/png"):
    return SimpleUploadedFile(nombre, contenido, content_type=tipo)


class FotosTests(PruebaTransversal):
    def subir(self, imagen, momento="recepcion"):
        orden = self.orden()
        return navegador(self.tecnico).post(
            f"/api/ordenes/{orden.folio}/evidencias/",
            {"imagen": imagen, "momento": momento},
            format="multipart",
        )

    def test_lo_que_no_es_jpg_ni_png_no_pasa(self):
        png = archivo_de_imagen().read()
        casos = {
            "página web": archivo(b"<html><script>alert(1)</script></html>"),
            "svg": archivo(b"<svg onload='alert(1)'/>", "foto.svg", "image/svg+xml"),
            "gif": archivo_de_imagen("GIF", "foto.gif"),
            "gif con nombre de png": archivo(
                archivo_de_imagen("GIF", "foto.gif").read()
            ),
            "programa": archivo(b"MZ" + b"\0" * 100, "foto.exe"),
            "png cortado": archivo(png[:30]),
            "vacío": archivo(b""),
            "más de 5 MB": archivo(png + b"\0" * MAXIMO),
            "texto": "foto.png",
        }
        for nombre, imagen in casos.items():
            with self.subTest(caso=nombre):
                self.assertError(self.subir(imagen), 400, "VALIDACION")
        self.assertFalse(EvidenciaFoto.objects.exists())

    def test_la_extension_sale_del_contenido_no_del_nombre(self):
        png = archivo_de_imagen().read()
        for nombre in ("foto.html", "foto.php.png", "foto", "foto.svg"):
            with self.subTest(nombre=nombre):
                respuesta = self.subir(archivo(png, nombre, "text/html"))
                if respuesta.status_code == 201:
                    self.assertRegex(
                        respuesta.json()["imagen"],
                        r"^(https?://\w+)?/media/evidencias/[0-9a-f]{32}\.(png|jpg)$",
                    )
                else:
                    self.assertError(respuesta, 400, "VALIDACION")

    def test_jpg_y_png_si_pasan(self):
        for formato, nombre in (("PNG", "a.png"), ("JPEG", "a.jpg")):
            self.assertEqual(
                self.subir(archivo_de_imagen(formato, nombre)).status_code, 201
            )

    def test_el_momento_debe_ser_de_la_lista(self):
        respuesta = self.subir(archivo_de_imagen(), "otro")
        self.assertError(respuesta, 400, "VALIDACION")

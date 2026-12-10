"""Pruebas de /api/accesorios/: lista corta de solo lectura, sin paginación (sección 10)."""

from rest_framework.test import APITestCase

from apps.catalogo.models import Accesorio
from apps.catalogo.tests.fabricas import crear_accesorio
from apps.cuentas.tests.fabricas import (
    crear_administrador,
    crear_cliente_usuario,
    crear_recepcionista,
    crear_tecnico,
)

RUTA = "/api/accesorios/"


class AccesoriosTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.funda = crear_accesorio("Funda")
        cls.cargador = crear_accesorio("Cargador")
        cls.chip = crear_accesorio("Chip SIM")

    def test_es_una_lista_simple_por_nombre_sin_paginacion(self):
        self.client.force_login(crear_recepcionista())
        respuesta = self.client.get(RUTA, {"pagina": 2, "porPagina": 1})
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(
            respuesta.json(),
            [
                {"id": self.cargador.pk, "nombre": "Cargador"},
                {"id": self.chip.pk, "nombre": "Chip SIM"},
                {"id": self.funda.pk, "nombre": "Funda"},
            ],
        )

    def test_la_ven_recepcion_tecnicos_y_administrador(self):
        for usuario in (crear_recepcionista(), crear_tecnico(), crear_administrador()):
            with self.subTest(rol=usuario.username):
                self.client.force_login(usuario)
                self.assertEqual(self.client.get(RUTA).status_code, 200)

    def test_el_cliente_no_tiene_permiso(self):
        self.client.force_login(crear_cliente_usuario())
        respuesta = self.client.get(RUTA)
        self.assertEqual(respuesta.status_code, 403)
        self.assertEqual(respuesta.json()["codigo"], "SIN_PERMISO")

    def test_sin_sesion_responde_401(self):
        self.assertEqual(self.client.get(RUTA).status_code, 401)

    def test_post_con_sesion_responde_405_y_no_crea_nada(self):
        # Un método que no existe en el endpoint: 405 en el formato único.
        self.client.force_login(crear_administrador())
        respuesta = self.client.post(RUTA, {"nombre": "Audífonos"}, format="json")
        self.assertEqual(respuesta.status_code, 405)
        self.assertEqual(
            respuesta.json(),
            {
                "mensaje": "Esta operación no está disponible en esta dirección.",
                "codigo": "DESCONOCIDO",
            },
        )
        self.assertFalse(Accesorio.objects.filter(nombre="Audífonos").exists())
        self.assertEqual(Accesorio.objects.count(), 3)

    def test_post_sin_sesion_responde_401(self):
        respuesta = self.client.post(RUTA, {"nombre": "Audífonos"}, format="json")
        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(respuesta.json()["codigo"], "SESION_EXPIRADA")
        self.assertFalse(Accesorio.objects.filter(nombre="Audífonos").exists())

    def test_no_hay_detalle_de_un_accesorio(self):
        self.client.force_login(crear_administrador())
        self.assertEqual(self.client.get(f"{RUTA}{self.funda.pk}/").status_code, 404)

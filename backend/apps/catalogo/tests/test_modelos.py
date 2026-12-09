"""Pruebas del catálogo: montos en la base, opciones, unicidad, borrado
protegido y panel (secciones 6.1 y 6.3)."""

from decimal import Decimal

from django.db import IntegrityError, transaction
from django.db.models import ProtectedError
from django.test import TestCase

from apps.catalogo.models import Accesorio, Servicio
from apps.catalogo.tests.fabricas import crear_accesorio, crear_servicio
from apps.cuentas.models import Usuario
from apps.ordenes.models import Estado
from apps.ordenes.tests.fabricas import crear_orden


class ServicioTests(TestCase):
    def test_la_fabrica_crea_servicios_validos(self):
        crear_servicio().full_clean()

    def test_los_precios_van_de_0_a_100000(self):
        crear_servicio(precio_refaccion=Decimal(0), precio_mano_obra=Decimal(100000))
        for campo in ("precio_refaccion", "precio_mano_obra"):
            for valor in (Decimal("-0.01"), Decimal("100000.01")):
                with (
                    self.subTest(campo=campo, valor=valor),
                    self.assertRaises(IntegrityError),
                    transaction.atomic(),
                ):
                    crear_servicio(**{campo: valor})

    def test_el_tipo_de_equipo_solo_acepta_sus_opciones(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            crear_servicio(tipo_equipo="consola")

    def test_un_servicio_usado_en_una_cotizacion_no_se_borra(self):
        servicio = crear_servicio()
        crear_orden(Estado.REVISION, servicio=servicio)
        with self.assertRaises(ProtectedError):
            servicio.delete()


class AccesorioTests(TestCase):
    def test_el_nombre_es_unico(self):
        Accesorio.objects.create(nombre="Cargador")
        with self.assertRaises(IntegrityError), transaction.atomic():
            Accesorio.objects.create(nombre="Cargador")

    def test_la_fabrica_reutiliza_el_accesorio_con_el_mismo_nombre(self):
        self.assertEqual(crear_accesorio("Funda"), crear_accesorio("Funda"))

    def test_un_accesorio_dejado_en_una_orden_no_se_borra(self):
        accesorio = crear_accesorio("Chip SIM")
        crear_orden(accesorios=[accesorio])
        with self.assertRaises(ProtectedError):
            accesorio.delete()


class PanelDelCatalogoTests(TestCase):
    def setUp(self):
        self.client.force_login(
            Usuario.objects.create_superuser("jefe", "jefe@example.com", "x")
        )

    def test_servicios_con_busqueda_y_filtros_editables_y_sin_borrado(self):
        servicio = crear_servicio("Cambio de pantalla")
        ruta = "/django-admin/catalogo/servicio/"
        respuesta = self.client.get(
            ruta, {"q": "pantalla", "tipo_equipo": "celular", "activo__exact": "1"}
        )
        self.assertContains(respuesta, "Cambio de pantalla")
        self.assertContains(self.client.get(f"{ruta}{servicio.pk}/change/"), "_save")
        borrado = self.client.post(f"{ruta}{servicio.pk}/delete/", {"post": "yes"})
        self.assertEqual(borrado.status_code, 403)
        self.assertTrue(Servicio.objects.filter(pk=servicio.pk).exists())

    def test_accesorios_sin_borrado(self):
        accesorio = crear_accesorio("Lápiz óptico")
        ruta = "/django-admin/catalogo/accesorio/"
        self.assertContains(self.client.get(ruta, {"q": "Lápiz"}), "Lápiz óptico")
        borrado = self.client.post(f"{ruta}{accesorio.pk}/delete/", {"post": "yes"})
        self.assertEqual(borrado.status_code, 403)

    def test_al_editar_un_servicio_los_precios_y_activo_son_de_solo_lectura(self):
        servicio = crear_servicio(
            "Cambio de pantalla",
            precio_refaccion=Decimal(850),
            precio_mano_obra=Decimal(400),
        )
        ruta = f"/django-admin/catalogo/servicio/{servicio.pk}/change/"
        formulario = self.client.get(ruta)
        self.assertEqual(formulario.status_code, 200)
        for campo in ("precio_refaccion", "precio_mano_obra", "activo"):
            self.assertNotContains(formulario, f'name="{campo}"')
        self.assertContains(formulario, 'name="nombre"')
        self.assertContains(formulario, 'name="tipo_equipo"')

        respuesta = self.client.post(
            ruta,
            {
                "nombre": "Cambio de pantalla original",
                "tipo_equipo": "celular",
                "precio_refaccion": "1",
                "precio_mano_obra": "1",
                "activo": "",
            },
        )
        self.assertEqual(respuesta.status_code, 302)
        servicio.refresh_from_db()
        self.assertEqual(servicio.nombre, "Cambio de pantalla original")
        self.assertEqual(servicio.precio_refaccion, Decimal(850))
        self.assertEqual(servicio.precio_mano_obra, Decimal(400))
        self.assertTrue(servicio.activo)

    def test_al_dar_de_alta_un_servicio_se_capturan_sus_precios(self):
        ruta = "/django-admin/catalogo/servicio/add/"
        formulario = self.client.get(ruta)
        for campo in ("precio_refaccion", "precio_mano_obra", "activo"):
            self.assertContains(formulario, f'name="{campo}"')
        respuesta = self.client.post(
            ruta,
            {
                "nombre": "Cambio de micrófono",
                "tipo_equipo": "celular",
                "precio_refaccion": "200",
                "precio_mano_obra": "250",
                "activo": "on",
            },
        )
        self.assertEqual(respuesta.status_code, 302)
        nuevo = Servicio.objects.get(nombre="Cambio de micrófono")
        self.assertEqual(
            (nuevo.precio_refaccion, nuevo.precio_mano_obra, nuevo.activo),
            (Decimal(200), Decimal(250), True),
        )

"""Pruebas de clientes y equipos: restricciones, borrado protegido y panel
(secciones 6.1 y 6.3)."""

from django.db import IntegrityError, connection, transaction
from django.db.models import ProtectedError
from django.test import TestCase

from apps.clientes.models import Cliente, Equipo
from apps.clientes.tests.fabricas import crear_cliente, crear_equipo, dar_cuenta
from apps.cuentas.models import Rol, Usuario, rol_de
from apps.ordenes.tests.fabricas import crear_orden


class ClienteTests(TestCase):
    def test_la_fabrica_crea_clientes_validos_con_y_sin_cuenta(self):
        sin_cuenta = crear_cliente()
        sin_cuenta.full_clean()
        self.assertIsNone(sin_cuenta.usuario)
        self.assertIsNone(sin_cuenta.correo)
        con_cuenta = crear_cliente(con_cuenta=True)
        self.assertEqual(rol_de(con_cuenta.usuario), Rol.CLIENTE)
        self.assertEqual(con_cuenta.correo, con_cuenta.usuario.email)

    def test_dar_cuenta_liga_una_cuenta_de_cliente(self):
        cliente = dar_cuenta(crear_cliente())
        self.assertEqual(rol_de(cliente.usuario), Rol.CLIENTE)

    def test_el_correo_es_unico_sin_distinguir_mayusculas(self):
        crear_cliente(correo="maria@example.com")
        with self.assertRaises(IntegrityError), transaction.atomic():
            crear_cliente(correo="Maria@Example.com")

    def test_varios_clientes_pueden_no_tener_correo(self):
        crear_cliente()
        crear_cliente()
        self.assertEqual(Cliente.objects.filter(correo__isnull=True).count(), 2)

    def test_el_correo_vacio_se_guarda_como_nulo_y_no_como_texto_vacio(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            crear_cliente(correo="")

    def test_un_cliente_con_equipos_no_se_borra(self):
        equipo = crear_equipo()
        with self.assertRaises(ProtectedError):
            equipo.cliente.delete()

    def test_la_base_impide_borrar_un_cliente_con_equipos_aunque_se_salte_django(self):
        equipo = crear_equipo()
        with self.assertRaises(IntegrityError), transaction.atomic():
            with connection.cursor() as cursor:
                cursor.execute(
                    "DELETE FROM clientes_cliente WHERE id = %s", [equipo.cliente_id]
                )
            connection.check_constraints()

    def test_la_cuenta_de_un_cliente_no_se_borra(self):
        cliente = crear_cliente(con_cuenta=True)
        with self.assertRaises(ProtectedError):
            cliente.usuario.delete()


class EquipoTests(TestCase):
    def test_la_fabrica_crea_equipos_validos(self):
        equipo = crear_equipo()
        equipo.full_clean()

    def test_el_numero_de_serie_se_guarda_en_mayusculas(self):
        self.assertEqual(
            crear_equipo(numero_serie="r58t-90ab").numero_serie, "R58T-90AB"
        )

    def test_la_base_rechaza_un_numero_de_serie_en_minusculas(self):
        equipo = crear_equipo()
        with self.assertRaises(IntegrityError), transaction.atomic():
            Equipo.objects.filter(pk=equipo.pk).update(numero_serie="abc-123")

    def test_el_numero_de_serie_es_unico(self):
        crear_equipo(numero_serie="SERIE-1")
        with self.assertRaises(IntegrityError), transaction.atomic():
            crear_equipo(numero_serie="serie-1")

    def test_el_tipo_solo_acepta_sus_opciones(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            crear_equipo(tipo="consola")

    def test_un_equipo_con_ordenes_no_se_borra(self):
        orden = crear_orden()
        with self.assertRaises(ProtectedError):
            orden.equipo.delete()


class PanelDeClientesTests(TestCase):
    def setUp(self):
        self.client.force_login(
            Usuario.objects.create_superuser("jefe", "jefe@example.com", "x")
        )
        self.equipo = crear_equipo(
            crear_cliente(nombre_completo="Rosa Méndez"), numero_serie="XYZ-9"
        )

    def test_clientes_con_busqueda_y_filtros(self):
        respuesta = self.client.get(
            "/django-admin/clientes/cliente/",
            {"q": "Rosa", "usuario__isempty": "1"},
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertContains(respuesta, "Rosa Méndez")

    def test_equipos_con_busqueda_y_filtros(self):
        respuesta = self.client.get(
            "/django-admin/clientes/equipo/", {"q": "XYZ", "tipo": "celular"}
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertContains(respuesta, "XYZ-9")

    def test_clientes_y_equipos_se_pueden_editar(self):
        for ruta in (
            f"/django-admin/clientes/cliente/{self.equipo.cliente_id}/change/",
            f"/django-admin/clientes/equipo/{self.equipo.pk}/change/",
        ):
            with self.subTest(ruta=ruta):
                respuesta = self.client.get(ruta)
                self.assertEqual(respuesta.status_code, 200)
                self.assertContains(respuesta, 'name="_save"')

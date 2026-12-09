"""Pruebas de la bitácora de seguridad (restricciones y panel de solo lectura) y
de los comandos de datos de demostración (secciones 6.1, 6.3, 8.6 y 14.1)."""

from datetime import timedelta
from io import StringIO
from unittest import mock

from django.contrib.auth.models import Group
from django.core.management import CommandError, call_command
from django.db import IntegrityError, transaction
from django.db.models import ProtectedError
from django.test import TestCase, TransactionTestCase
from django.utils import timezone

from apps.catalogo.models import Accesorio, Servicio
from apps.clientes.models import Cliente, Equipo
from apps.core.management.commands.preparar_demo import Command as PrepararDemo
from apps.core.management.commands.seed_demo import (
    ORDENES,
    USUARIOS_DEMO,
    comprobar_casos_del_guion,
)
from apps.core.models import AccionAuditoria, RegistroAuditoria
from apps.core.tests.fabricas import crear_registro_auditoria
from apps.cuentas.models import Especialidad, Rol, Usuario, rol_de
from apps.cuentas.tests.fabricas import crear_usuario
from apps.ordenes.models import Calificacion, Estado, OrdenServicio
from apps.ordenes.tests.test_modelos import RevisaCoherencia


class RegistroAuditoriaTests(TestCase):
    def test_la_fabrica_escribe_con_registrar_auditoria(self):
        usuario = crear_usuario()
        registro = crear_registro_auditoria(
            AccionAuditoria.USUARIO_EDITADO,
            usuario,
            objeto=usuario,
            detalle={"antes": {"rol": "cliente"}, "contrasena": "no"},
        )
        registro.refresh_from_db()
        self.assertEqual(registro.usuario, usuario)
        self.assertEqual(registro.objeto_tipo, "cuentas.usuario")
        self.assertEqual(registro.detalle, {"antes": {"rol": "cliente"}})

    def test_la_accion_solo_acepta_las_de_la_tabla_8_6(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            RegistroAuditoria.objects.create(accion="borrar_todo")

    def test_un_usuario_con_registros_no_se_borra(self):
        usuario = crear_usuario()
        crear_registro_auditoria(AccionAuditoria.LOGIN_CORRECTO, usuario)
        with self.assertRaises(ProtectedError):
            usuario.delete()


class PanelDeAuditoriaTests(TestCase):
    def setUp(self):
        self.client.force_login(
            Usuario.objects.create_superuser("jefe", "jefe@example.com", "x")
        )
        self.registro = crear_registro_auditoria(AccionAuditoria.LOGOUT, "alguien")
        self.ruta = "/django-admin/core/registroauditoria/"

    def test_se_consulta_con_busqueda_y_filtros(self):
        respuesta = self.client.get(self.ruta, {"q": "alguien", "accion": "logout"})
        self.assertEqual(respuesta.status_code, 200)
        self.assertContains(respuesta, "alguien")
        detalle = self.client.get(f"{self.ruta}{self.registro.pk}/change/")
        self.assertEqual(detalle.status_code, 200)

    def test_no_se_agrega_ni_se_edita_ni_se_borra(self):
        self.assertEqual(self.client.get(f"{self.ruta}add/").status_code, 403)
        edicion = self.client.post(
            f"{self.ruta}{self.registro.pk}/change/", {"accion": "login_correcto"}
        )
        self.assertEqual(edicion.status_code, 403)
        borrado = self.client.post(
            f"{self.ruta}{self.registro.pk}/delete/", {"post": "yes"}
        )
        self.assertEqual(borrado.status_code, 403)
        self.registro.refresh_from_db()
        self.assertEqual(self.registro.accion, AccionAuditoria.LOGOUT)


class DatosDeDemostracionTests(RevisaCoherencia, TestCase):
    """seed_demo deja las cuentas, los volúmenes y los casos de la sección 14.1
    y se puede correr dos veces seguidas."""

    @classmethod
    def setUpTestData(cls):
        cls.superusuario = Usuario.objects.create_superuser(
            "jefe", "jefe@example.com", "x"
        )
        call_command("seed_demo", stdout=StringIO())
        call_command("seed_demo", stdout=StringIO())

    folios_con_ajuste = tuple(
        1001 + numero for numero, demo in enumerate(ORDENES) if demo.ajuste
    )

    def test_conserva_a_los_usuarios_que_no_son_de_la_demostracion(self):
        self.assertTrue(Usuario.objects.filter(pk=self.superusuario.pk).exists())

    def test_las_cuentas_de_siempre_con_su_rol_y_contrasena(self):
        esperadas = {
            "roberto": Rol.ADMINISTRADOR,
            "ana": Rol.RECEPCIONISTA,
            "luis": Rol.TECNICO,
            "jorge": Rol.TECNICO,
            "maria": Rol.CLIENTE,
            "joseluis": Rol.CLIENTE,
            "anakaren": Rol.CLIENTE,
        }
        for usuario, rol in esperadas.items():
            with self.subTest(usuario=usuario):
                cuenta = Usuario.objects.get(username=usuario)
                self.assertEqual(rol_de(cuenta), rol)
                self.assertTrue(cuenta.check_password("demo1234"))
        self.assertEqual(
            Usuario.objects.get(username="luis").especialidad, Especialidad.CELULARES
        )
        self.assertEqual(
            Usuario.objects.get(username="jorge").especialidad,
            Especialidad.LAPTOPS_TABLETS,
        )

    def test_correos_del_personal_y_de_los_clientes(self):
        for usuario in Usuario.objects.filter(username__in=USUARIOS_DEMO):
            with self.subTest(usuario=usuario.username):
                dominio = (
                    "@example.com" if rol_de(usuario) == Rol.CLIENTE else "@tecnofix.mx"
                )
                self.assertEqual(usuario.email, f"{usuario.username}{dominio}")

    def test_ninguna_cuenta_de_demostracion_entra_al_panel(self):
        cuentas = Usuario.objects.filter(username__in=USUARIOS_DEMO)
        self.assertEqual(cuentas.count(), len(USUARIOS_DEMO))
        self.assertFalse(cuentas.filter(is_staff=True).exists())
        self.assertFalse(cuentas.filter(is_superuser=True).exists())
        for cuenta in cuentas:
            self.client.force_login(cuenta)
            respuesta = self.client.get("/django-admin/")
            self.assertEqual(respuesta.status_code, 302, cuenta.username)

    def test_volumenes_de_la_seccion_14_1(self):
        self.assertGreaterEqual(Cliente.objects.count(), 25)
        self.assertGreaterEqual(Equipo.objects.count(), 35)
        self.assertGreaterEqual(OrdenServicio.objects.count(), 40)
        self.assertGreaterEqual(Servicio.objects.count(), 12)
        self.assertEqual(
            set(Accesorio.objects.values_list("nombre", flat=True)),
            {"Cargador", "Funda", "Memoria SD", "Chip SIM", "Lápiz óptico"},
        )
        self.assertEqual(
            set(OrdenServicio.objects.values_list("estado", flat=True)),
            set(Estado.values),
        )
        hace_90_dias = timezone.now() - timedelta(days=90)
        self.assertFalse(
            OrdenServicio.objects.filter(fecha_recepcion__lt=hace_90_dias).exists()
        )
        self.assertTrue(OrdenServicio.objects.filter(orden_original__isnull=False))
        self.assertTrue(Calificacion.objects.exists())

    def test_los_folios_empiezan_en_1001_sin_huecos(self):
        folios = sorted(OrdenServicio.objects.values_list("folio", flat=True))
        self.assertEqual(folios, list(range(1001, 1001 + len(folios))))

    def test_todas_las_ordenes_respetan_la_tabla_9_1(self):
        for orden in OrdenServicio.objects.select_related("equipo__cliente"):
            with self.subTest(folio=orden.folio):
                self.revisar_coherencia(orden)

    def test_quien_respondio_una_cotizacion_tiene_cuenta_de_demostracion(self):
        respondidas = OrdenServicio.objects.filter(cotizacion__aprobada__isnull=False)
        self.assertTrue(respondidas.exists())
        for orden in respondidas.select_related("equipo__cliente__usuario"):
            with self.subTest(folio=orden.folio):
                self.assertIn(orden.equipo.cliente.usuario.username, USUARIOS_DEMO)

    def test_los_casos_del_guion(self):
        self.assertEqual(comprobar_casos_del_guion(), [])

    def test_hay_eventos_de_auditoria_de_ejemplo(self):
        acciones = set(RegistroAuditoria.objects.values_list("accion", flat=True))
        self.assertGreaterEqual(len(acciones), 10)


class PrepararDemoTests(TransactionTestCase):
    serialized_rollback = True

    def test_con_no_input_corre_sin_preguntar_nada(self):
        Usuario.objects.create_superuser("jefe", "jefe@example.com", "x")
        salida = StringIO()
        with mock.patch(
            "builtins.input", side_effect=AssertionError("No debe preguntar")
        ):
            call_command("preparar_demo", "--no-input", verbosity=0, stdout=salida)
        self.assertIn("Base lista para la revisión.", salida.getvalue())
        self.assertIn("#1001", salida.getvalue())
        self.assertFalse(Usuario.objects.filter(username="jefe").exists())
        self.assertEqual(comprobar_casos_del_guion(), [])
        self.assertEqual(Group.objects.count(), 4)

    def test_sin_no_input_pide_confirmacion_y_se_puede_cancelar(self):
        Usuario.objects.create_superuser("jefe", "jefe@example.com", "x")
        with (
            mock.patch("builtins.input", return_value="no"),
            self.assertRaises(CommandError),
        ):
            call_command("preparar_demo", stdout=StringIO())
        self.assertTrue(Usuario.objects.filter(username="jefe").exists())

    def test_la_ayuda_explica_que_en_el_contenedor_se_usa_no_input(self):
        ayuda = PrepararDemo().create_parser("manage.py", "preparar_demo").format_help()
        self.assertIn("preparar_demo --no-input", " ".join(ayuda.split()))
        self.assertIn("contenedor", ayuda)

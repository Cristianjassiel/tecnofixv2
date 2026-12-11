"""Pruebas del comando ``crear_administrador`` (agente de base de datos)."""

import getpass
import io
import json
from unittest import mock

from django.contrib.auth.models import Group
from django.core.management import CommandError, call_command
from django.test import TestCase
from rest_framework.test import APIClient

from apps.core.models import AccionAuditoria, RegistroAuditoria
from apps.cuentas.models import Rol, Usuario, rol_de
from apps.cuentas.tests.fabricas import crear_usuario

MODULO = "apps.core.management.commands.crear_administrador"
CLAVE = "tornillo-azul-82"


class CrearAdministradorTests(TestCase):
    def correr(
        self,
        usuario="jefa",
        correo="jefa@example.com",
        contrasenas=(CLAVE, CLAVE),
        terminal=True,
        entrada=None,
    ):
        salida = io.StringIO()
        with (
            mock.patch(f"{MODULO}.sys.stdin.isatty", return_value=terminal),
            mock.patch("builtins.input", side_effect=entrada or [usuario, correo]),
            mock.patch(f"{MODULO}.getpass.getpass", side_effect=contrasenas) as oculta,
        ):
            call_command("crear_administrador", stdout=salida, stderr=salida)
        self.assertEqual(oculta.call_count, 2)
        return salida.getvalue()

    def falla(self, texto, **opciones):
        """El comando falla con ese texto, sin crear nada ni mostrar la clave."""
        antes = Usuario.objects.count(), RegistroAuditoria.objects.count()
        with self.assertRaises(CommandError) as error:
            self.correr(**opciones)
        self.assertIn(texto, str(error.exception))
        self.assertNotIn(CLAVE, str(error.exception))
        self.assertEqual(
            (Usuario.objects.count(), RegistroAuditoria.objects.count()), antes
        )

    def test_la_cuenta_entra_a_la_api_como_administrador(self):
        self.correr()
        navegador = APIClient()
        respuesta = navegador.post(
            "/api/auth/login/",
            {"usuario": " JEFA ", "contrasena": CLAVE},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["usuario"]["rol"], "administrador")
        self.assertEqual(navegador.get("/api/usuarios/").status_code, 200)

    def test_la_cuenta_no_entra_al_panel(self):
        self.correr()
        cuenta = Usuario.objects.get(username="jefa")
        self.assertEqual(rol_de(cuenta), Rol.ADMINISTRADOR)
        self.assertFalse(cuenta.is_staff or cuenta.is_superuser)
        self.client.force_login(cuenta)
        self.assertEqual(self.client.get("/django-admin/").status_code, 302)

    def test_deja_rastro_y_nunca_la_contrasena(self):
        salida = self.correr()
        registro = RegistroAuditoria.objects.get()
        self.assertEqual(registro.accion, AccionAuditoria.USUARIO_CREADO)
        self.assertEqual(registro.usuario_texto, "comando crear_administrador")
        self.assertEqual(
            registro.objeto_id, str(Usuario.objects.get(username="jefa").pk)
        )
        self.assertEqual(registro.detalle["despues"]["rol"], "administrador")
        self.assertNotIn(CLAVE, json.dumps(registro.detalle))
        self.assertIn("jefa", salida)
        self.assertNotIn(CLAVE, salida)

    def test_el_correo_se_guarda_en_minusculas(self):
        self.correr(correo=" Jefa@Example.COM ")
        self.assertEqual(Usuario.objects.get().email, "jefa@example.com")

    def test_rechaza_usuario_o_correo_repetidos(self):
        crear_usuario(usuario="jefa", email="otra@example.com")
        self.falla("Usuario: Ya existe un usuario con ese nombre.")
        self.falla(
            "Correo: Ya existe un usuario con ese correo.",
            usuario="jefe",
            correo="OTRA@example.com",
        )

    def test_rechaza_datos_que_la_api_rechaza(self):
        for campo, opciones in (
            ("Usuario", {"usuario": "Jefa"}),
            ("Usuario", {"usuario": "ab"}),
            ("Usuario", {"usuario": "a" * 31}),
            ("Usuario", {"usuario": ""}),
            ("Correo", {"correo": "sin-arroba"}),
            ("Correo", {"correo": ""}),
        ):
            with self.subTest(opciones=opciones):
                self.falla(f"{campo}: ", **opciones)

    def test_rechaza_contrasenas_no_validas(self):
        for clave in ("", "corta1", "password123", "82736451928", "jefa@example"):
            with self.subTest(clave=clave):
                self.falla("Contraseña: ", contrasenas=(clave, clave))

    def test_rechaza_una_confirmacion_distinta(self):
        self.falla("no coinciden", contrasenas=(CLAVE, CLAVE + "x"))

    def test_sin_terminal_interactiva_no_pide_nada(self):
        self.falla("terminal interactiva", terminal=False)

    def test_se_puede_cancelar(self):
        for motivo in (KeyboardInterrupt, EOFError):
            with self.subTest(motivo=motivo):
                self.falla("Cancelado", entrada=motivo)

    def test_si_algo_falla_al_final_no_queda_nada(self):
        with (
            mock.patch(
                "apps.cuentas.services.registrar_auditoria", side_effect=RuntimeError
            ),
            self.assertRaises(RuntimeError),
        ):
            self.correr()
        self.assertFalse(Usuario.objects.exists())

    def test_funciona_aunque_falten_los_grupos(self):
        Group.objects.all().delete()
        self.correr()
        self.assertEqual(rol_de(Usuario.objects.get()), Rol.ADMINISTRADOR)

    def test_si_la_terminal_mostraria_la_contrasena_no_sigue(self):
        self.falla("ocultar", contrasenas=getpass.GetPassWarning())

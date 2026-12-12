"""Cuentas sin exactamente un rol (QA B4, duda F).

El login de la API trata una cuenta sin rol o con varios igual que una
contraseña incorrecta: 401 ``CREDENCIALES_INVALIDAS``, ``login_fallido`` y un
fallo más para el bloqueo. ``/api/auth/me/`` con una sesión así responde 401
``SESION_EXPIRADA``, nunca ``rol: null``. El panel no aplica la regla: un
superusuario de ``createsuperuser`` (sin rol) sigue entrando.
"""

from django.test import RequestFactory
from rest_framework.test import APIClient, APITestCase

from apps.core.models import AccionAuditoria, RegistroAuditoria
from apps.cuentas.models import Rol, Usuario
from apps.cuentas.panel import FormularioDeAccesoAlPanel
from apps.cuentas.tests.fabricas import (
    CONTRASENA_DE_PRUEBA,
    crear_usuario,
    grupo_de,
)
from apps.cuentas.tests.test_sesion import sin_limite_de_login

LOGIN = "/api/auth/login/"
ME = "/api/auth/me/"
IP = "10.0.30.1"


class LoginDeCuentasSinUnSoloRolTests(APITestCase):
    def setUp(self):
        self.sin_rol = crear_usuario(None, usuario="raiz", email="raiz@example.com")
        Usuario.objects.filter(pk=self.sin_rol.pk).update(
            is_staff=True, is_superuser=True
        )
        self.dos_roles = crear_usuario(Rol.RECEPCIONISTA, usuario="doble")
        self.dos_roles.groups.add(grupo_de(Rol.ADMINISTRADOR))

    def _login(self, usuario, contrasena=CONTRASENA_DE_PRUEBA, ip=IP):
        return APIClient().post(
            LOGIN,
            {"usuario": usuario, "contrasena": contrasena},
            format="json",
            REMOTE_ADDR=ip,
        )

    def _fallidos(self, texto):
        return RegistroAuditoria.objects.filter(
            accion=AccionAuditoria.LOGIN_FALLIDO, usuario_texto=texto
        )

    def _comprobar_rechazo(self, usuario):
        correcta = self._login(usuario)
        equivocada = self._login(usuario, "equivocada")
        self.assertEqual(correcta.status_code, 401)
        # Mismo cuerpo que una contraseña incorrecta: no revela que era buena.
        self.assertEqual(correcta.json(), equivocada.json())
        self.assertEqual(correcta.json()["codigo"], "CREDENCIALES_INVALIDAS")
        self.assertNotIn("sessionid", correcta.cookies)
        self.assertEqual(self._fallidos(usuario).count(), 2)
        registro = self._fallidos(usuario).order_by("pk").first()
        self.assertIsNone(registro.usuario_id)
        self.assertEqual(registro.detalle, {"usuario_tecleado": usuario})
        self.assertFalse(
            RegistroAuditoria.objects.filter(
                accion=AccionAuditoria.LOGIN_CORRECTO
            ).exists()
        )

    def test_cuenta_sin_rol_recibe_401_y_deja_login_fallido(self):
        self._comprobar_rechazo("raiz")

    def test_cuenta_sin_rol_por_correo_tambien_se_rechaza(self):
        respuesta = self._login("raiz@example.com")
        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(respuesta.json()["codigo"], "CREDENCIALES_INVALIDAS")

    def test_cuenta_con_dos_roles_recibe_401_y_deja_login_fallido(self):
        self._comprobar_rechazo("doble")

    def test_los_rechazos_por_rol_cuentan_para_el_bloqueo(self):
        with sin_limite_de_login():
            codigos = [self._login("raiz").status_code for _ in range(5)]
            self.assertEqual(codigos, [401] * 4 + [429])
            # Bloqueada: ni dándole su rol entra hasta que pase el bloqueo.
            self.sin_rol.groups.add(grupo_de(Rol.ADMINISTRADOR))
            self.assertEqual(self._login("raiz", ip="10.0.30.2").status_code, 429)
        self.assertTrue(
            RegistroAuditoria.objects.filter(
                accion=AccionAuditoria.CUENTA_BLOQUEADA, usuario_texto="raiz"
            ).exists()
        )

    def test_fallos_por_rol_y_por_contrasena_se_suman(self):
        with sin_limite_de_login():
            for _ in range(3):
                self._login("doble", "equivocada")
            self.assertEqual(self._login("doble").status_code, 401)
            self.assertEqual(self._login("doble").status_code, 429)


class SesionSinRolTests(APITestCase):
    def _sesion_de(self, usuario):
        cliente = APIClient()
        cliente.force_login(usuario)
        return cliente

    def test_me_con_sesion_sin_rol_responde_401_sesion_expirada(self):
        raiz = crear_usuario(None, usuario="raiz")
        respuesta = self._sesion_de(raiz).get(ME)
        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(respuesta.json()["codigo"], "SESION_EXPIRADA")
        self.assertNotIn("usuario", respuesta.json())

    def test_me_con_sesion_de_dos_roles_responde_401_sesion_expirada(self):
        doble = crear_usuario(Rol.TECNICO, usuario="doble")
        doble.groups.add(grupo_de(Rol.CLIENTE))
        respuesta = self._sesion_de(doble).get(ME)
        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(respuesta.json()["codigo"], "SESION_EXPIRADA")

    def test_me_con_sesion_de_un_rol_sigue_respondiendo(self):
        luis = crear_usuario(Rol.TECNICO, usuario="luis")
        respuesta = self._sesion_de(luis).get(ME)
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["usuario"]["rol"], "tecnico")


class SuperusuarioSinRolEnElPanelTests(APITestCase):
    def test_un_superusuario_sin_rol_sigue_entrando_al_panel(self):
        raiz = crear_usuario(None, usuario="raiz")
        Usuario.objects.filter(pk=raiz.pk).update(is_staff=True, is_superuser=True)
        peticion = RequestFactory().post("/django-admin/login/", REMOTE_ADDR=IP)
        formulario = FormularioDeAccesoAlPanel(
            peticion, data={"username": "raiz", "password": CONTRASENA_DE_PRUEBA}
        )
        self.assertTrue(formulario.is_valid(), formulario.errors)
        self.assertEqual(formulario.get_user().pk, raiz.pk)
        self.assertFalse(
            RegistroAuditoria.objects.filter(
                accion=AccionAuditoria.LOGIN_FALLIDO
            ).exists()
        )
        correcto = RegistroAuditoria.objects.get(accion=AccionAuditoria.LOGIN_CORRECTO)
        self.assertEqual(correcto.usuario_id, raiz.pk)

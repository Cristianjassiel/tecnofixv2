"""Cuentas sin exactamente un rol (decisión de Cristian, ``contratos.md`` 5.1).

No entran por la API; el panel sí acepta a un superusuario sin rol.
"""

from django.contrib.auth.models import Group

from apps.core.models import AccionAuditoria, RegistroAuditoria
from apps.cuentas.models import GRUPO_POR_ROL, Rol, Usuario

from .contrato import operaciones
from .utilidades import (
    CONTRASENA_DE_PRUEBA,
    PETICIONES,
    PruebaTransversal,
    enviar,
    iniciar_sesion,
    navegador,
)


class CuentasSinUnRolTests(PruebaTransversal):
    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        cls.sin_rol = Usuario.objects.create_user(
            "sin.rol", "sin.rol@example.com", CONTRASENA_DE_PRUEBA
        )
        cls.superusuario = Usuario.objects.create_superuser(
            "jefa", "jefa@example.com", CONTRASENA_DE_PRUEBA
        )
        cls.dos_roles = Usuario.objects.create_user(
            "dos.roles", "dos.roles@example.com", CONTRASENA_DE_PRUEBA
        )
        cls.dos_roles.groups.set(
            Group.objects.filter(
                name__in=(
                    GRUPO_POR_ROL[Rol.ADMINISTRADOR],
                    GRUPO_POR_ROL[Rol.RECEPCIONISTA],
                )
            )
        )
        cls.cuentas = (cls.sin_rol, cls.superusuario, cls.dos_roles)

    def entrar_al_panel(self, usuario):
        sesion = navegador()
        respuesta = sesion.post(
            "/django-admin/login/?next=/django-admin/",
            {"username": usuario.username, "password": CONTRASENA_DE_PRUEBA},
            format="multipart",
        )
        return sesion, respuesta

    def test_el_inicio_de_sesion_responde_como_una_contrasena_mala(self):
        for usuario in self.cuentas:
            with self.subTest(usuario=usuario.username):
                sesion = navegador()
                buena = iniciar_sesion(sesion, usuario.username)
                mala = iniciar_sesion(navegador(), usuario.username, "equivocada")
                self.assertError(buena, 401, "CREDENCIALES_INVALIDAS")
                self.assertEqual(buena.content, mala.content)
                self.assertNotIn("sessionid", sesion.cookies)
        self.assertEqual(
            set(RegistroAuditoria.objects.values_list("accion", flat=True)),
            {AccionAuditoria.LOGIN_FALLIDO},
        )

    def test_me_responde_sesion_expirada(self):
        for usuario in self.cuentas:
            with self.subTest(usuario=usuario.username):
                self.assertError(
                    navegador(usuario).get("/api/auth/me/"), 401, "SESION_EXPIRADA"
                )

    def test_el_resto_de_la_api_responde_403(self):
        """También a un superusuario: en la API solo cuenta el rol."""
        sesiones = [navegador(usuario) for usuario in self.cuentas]
        for (metodo, ruta), preparar in PETICIONES.items():
            if operaciones()[metodo, ruta]["x-permiso"] == "sesion":
                continue
            peticion = preparar(self)
            for usuario, sesion in zip(self.cuentas, sesiones, strict=True):
                with self.subTest(usuario=usuario.username, metodo=metodo, ruta=ruta):
                    self.assertError(
                        enviar(sesion, metodo, peticion), 403, "SIN_PERMISO"
                    )

    def test_salir_responde_204_y_cierra_la_sesion(self):
        for usuario in self.cuentas:
            with self.subTest(usuario=usuario.username):
                sesion = navegador(usuario)
                self.assertEqual(sesion.post("/api/auth/logout/").status_code, 204)
                self.assertError(sesion.get("/api/ordenes/"), 401, "SESION_EXPIRADA")

    def test_el_superusuario_sin_rol_si_entra_al_panel(self):
        sesion, respuesta = self.entrar_al_panel(self.superusuario)
        self.assertEqual(respuesta.status_code, 302)
        self.assertEqual(sesion.get("/django-admin/").status_code, 200)
        registro = RegistroAuditoria.objects.get()
        self.assertEqual(
            (registro.accion, registro.usuario, registro.detalle),
            (AccionAuditoria.LOGIN_CORRECTO, self.superusuario, {"origen": "panel"}),
        )
        # Esa sesión no abre la API.
        self.assertError(sesion.get("/api/auth/me/"), 401, "SESION_EXPIRADA")
        self.assertError(sesion.get("/api/usuarios/"), 403, "SIN_PERMISO")

    def test_sin_acceso_de_superusuario_no_entra_al_panel(self):
        for usuario in (self.sin_rol, self.dos_roles, self.administrador):
            with self.subTest(usuario=usuario.username):
                sesion, respuesta = self.entrar_al_panel(usuario)
                self.assertEqual(respuesta.status_code, 200)
                self.assertNotIn("sessionid", sesion.cookies)

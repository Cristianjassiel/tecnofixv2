"""Sesión, formularios trampa (CSRF) y recuperación de contraseña
(secciones 8.1, 8.2, 8.4, 12 y 15.7)."""

import re
from datetime import timedelta

from django.contrib.sessions.models import Session
from django.core import mail
from django.db import transaction
from django.utils import timezone

from apps.clientes.models import Cliente
from apps.core.models import RegistroAuditoria
from apps.cuentas.models import Usuario
from apps.cuentas.tests.fabricas import crear_recepcionista
from apps.ordenes.models import HistorialEstado, OrdenServicio

from .contrato import operaciones
from .utilidades import (
    CONTRASENA_DE_PRUEBA,
    CONTRASENA_NUEVA,
    PETICIONES,
    PruebaTransversal,
    con_token,
    enviar,
    iniciar_sesion,
    navegador,
)

PUBLICAS = {
    ("get", "/api/salud/"),
    ("get", "/api/auth/csrf/"),
    ("post", "/api/auth/login/"),
    ("post", "/api/auth/recuperar/"),
    ("post", "/api/auth/recuperar/confirmar/"),
}


class SinSesionTests(PruebaTransversal):
    def test_solo_son_publicas_las_cinco_del_documento(self):
        publicas = {
            clave
            for clave, definicion in operaciones().items()
            if definicion["x-permiso"] == "publico"
        }
        self.assertEqual(publicas, PUBLICAS)

    def test_anonimo_recibe_sesion_expirada_en_todo(self):
        for (metodo, ruta), preparar in PETICIONES.items():
            with self.subTest(metodo=metodo, ruta=ruta):
                respuesta = enviar(navegador(), metodo, preparar(self))
                self.assertError(respuesta, 401, "SESION_EXPIRADA")

    def test_anonimo_con_metodos_no_previstos_tampoco_entra(self):
        for ruta in ("/api/ordenes/", "/api/usuarios/", "/api/reportes/ingresos/"):
            for metodo in ("put", "patch", "delete", "options", "head"):
                with self.subTest(metodo=metodo, ruta=ruta):
                    respuesta = getattr(navegador(), metodo)(ruta)
                    self.assertEqual(respuesta.status_code, 401)

    def test_credenciales_en_la_cabecera_no_sirven(self):
        """Solo vale la cookie de sesión: ni Basic ni un token."""
        for cabecera in ("Basic YWRtaW46cHJ1ZWJhMTIzNA==", "Bearer x", "Token x"):
            with self.subTest(cabecera=cabecera):
                respuesta = navegador().get(
                    "/api/ordenes/", HTTP_AUTHORIZATION=cabecera
                )
                self.assertError(respuesta, 401, "SESION_EXPIRADA")

    def test_cookie_de_sesion_inventada(self):
        sesion = navegador()
        sesion.cookies["sessionid"] = "a" * 32
        self.assertError(sesion.get("/api/ordenes/"), 401, "SESION_EXPIRADA")

    def test_sesion_vencida(self):
        sesion = navegador(self.administrador)
        Session.objects.update(expire_date=timezone.now() - timedelta(seconds=1))
        self.assertError(sesion.get("/api/usuarios/"), 401, "SESION_EXPIRADA")

    def test_la_salud_es_publica_y_no_revela_nada(self):
        respuesta = navegador().get("/api/salud/")
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json(), {"estado": "ok", "baseDatos": "ok"})


class VidaDeLaSesionTests(PruebaTransversal):
    def entrar(self, usuario):
        sesion = navegador(enforce_csrf_checks=True)
        respuesta = iniciar_sesion(sesion, usuario.username, **con_token(sesion))
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        return sesion

    def test_la_cookie_de_sesion_no_la_lee_javascript(self):
        galleta = self.entrar(self.recepcionista).cookies["sessionid"]
        self.assertTrue(galleta["httponly"])
        self.assertEqual(galleta["samesite"], "Lax")

    def test_iniciar_sesion_cambia_la_llave_y_el_token(self):
        sesion = navegador(self.usuario_cliente, enforce_csrf_checks=True)
        antes = sesion.cookies["sessionid"].value
        token = con_token(sesion)
        iniciar_sesion(sesion, self.recepcionista.username, **token)
        self.assertNotEqual(sesion.cookies["sessionid"].value, antes)
        self.assertNotEqual(con_token(sesion), token)

    def test_al_salir_la_cookie_anterior_ya_no_sirve(self):
        sesion = self.entrar(self.recepcionista)
        llave = sesion.cookies["sessionid"].value
        salida = sesion.post("/api/auth/logout/", **con_token(sesion))
        self.assertEqual(salida.status_code, 204)
        robada = navegador()
        robada.cookies["sessionid"] = llave
        self.assertError(robada.get("/api/auth/me/"), 401, "SESION_EXPIRADA")

    def test_desactivar_la_cuenta_corta_la_sesion_abierta(self):
        sesion = navegador(self.recepcionista)
        self.assertEqual(sesion.get("/api/auth/me/").status_code, 200)
        navegador(self.administrador).post(
            f"/api/usuarios/{self.recepcionista.pk}/desactivar/"
        )
        self.assertError(sesion.get("/api/auth/me/"), 401, "SESION_EXPIRADA")

    def test_una_cuenta_desactivada_no_entra_y_no_se_revela(self):
        inactiva = crear_recepcionista(is_active=False)
        uno = iniciar_sesion(navegador(), inactiva.username)
        dos = iniciar_sesion(navegador(), "nadie.existe")
        self.assertError(uno, 401, "CREDENCIALES_INVALIDAS")
        self.assertEqual(uno.content, dos.content)

    def test_entra_con_correo_o_usuario_sin_importar_mayusculas(self):
        for texto in (
            self.tecnico.username.upper(),
            f"  {self.tecnico.username} ",
            self.tecnico.email.upper(),
        ):
            with self.subTest(texto=texto):
                respuesta = iniciar_sesion(navegador(), texto)
                self.assertEqual(respuesta.status_code, 200)

    def test_la_sesion_no_trae_la_contrasena(self):
        sesion = self.entrar(self.administrador)
        for ruta in ("/api/auth/me/", "/api/usuarios/", "/api/auditoria/"):
            texto = sesion.get(ruta).content.decode()
            with self.subTest(ruta=ruta):
                self.assertNotIn(CONTRASENA_DE_PRUEBA, texto)
                self.assertNotIn("md5$", texto)


class FormulariosTrampaTests(PruebaTransversal):
    """Toda escritura exige el token; su falta tiene código propio."""

    QUIEN = {  # noqa: RUF012
        "ordenes:aprobar": "usuario_cliente",
        "ordenes:calificar": "usuario_cliente",
        "ordenes:cotizar": "tecnico",
        "ordenes:terminar": "tecnico",
        "ordenes:diagnosticar": "tecnico",
    }

    def escrituras(self):
        for (metodo, ruta), preparar in PETICIONES.items():
            if metodo != "get":
                permiso = operaciones()[metodo, ruta]["x-permiso"]
                usuario = getattr(self, self.QUIEN.get(permiso, "administrador"))
                yield metodo, ruta, preparar, usuario

    def cuentas(self):
        return (
            OrdenServicio.objects.count(),
            HistorialEstado.objects.count(),
            Cliente.objects.count(),
            Usuario.objects.count(),
            RegistroAuditoria.objects.count(),
            Session.objects.count(),
        )

    def test_toda_escritura_sin_token_o_con_uno_falso_se_rechaza(self):
        revisadas = 0
        for metodo, ruta, preparar, usuario in self.escrituras():
            for extra in (
                {},
                {"HTTP_X_CSRFTOKEN": "a" * 64},
                {"HTTP_X_CSRFTOKEN": ""},
            ):
                with self.subTest(metodo=metodo, ruta=ruta, extra=extra):
                    sesion = navegador(usuario, enforce_csrf_checks=True)
                    con_token(sesion)  # La cookie sí está: falta la cabecera.
                    peticion = preparar(self)
                    antes = self.cuentas()
                    respuesta = enviar(sesion, metodo, peticion, **extra)
                    self.assertError(respuesta, 403, "TOKEN_SEGURIDAD_INVALIDO")
                    self.assertEqual(self.cuentas(), antes)
                revisadas += 1
        self.assertGreater(revisadas, 70)

    def test_toda_escritura_con_token_pasa(self):
        for metodo, ruta, preparar, usuario in self.escrituras():
            with self.subTest(metodo=metodo, ruta=ruta), transaction.atomic():
                sesion = navegador(usuario, enforce_csrf_checks=True)
                extra = con_token(sesion)
                respuesta = enviar(sesion, metodo, preparar(self), **extra)
                self.assertLess(respuesta.status_code, 300, respuesta.content[:200])
                transaction.set_rollback(True)

    def test_sin_permiso_con_token_es_otro_codigo(self):
        sesion = navegador(self.usuario_cliente, enforce_csrf_checks=True)
        respuesta = sesion.post("/api/clientes/", {}, **con_token(sesion))
        self.assertError(respuesta, 403, "SIN_PERMISO")

    def test_otro_sitio_no_puede_aunque_tenga_el_token(self):
        sesion = navegador(self.administrador, enforce_csrf_checks=True)
        respuesta = sesion.post(
            "/api/clientes/",
            {"nombreCompleto": "Rosa", "telefono": "4181234567"},
            format="json",
            HTTP_ORIGIN="https://sitio-trampa.example",
            **con_token(sesion),
        )
        self.assertError(respuesta, 403, "TOKEN_SEGURIDAD_INVALIDO")

    def test_el_inicio_de_sesion_exige_token(self):
        sesion = navegador(enforce_csrf_checks=True)
        self.assertError(
            iniciar_sesion(sesion, self.tecnico.username),
            403,
            "TOKEN_SEGURIDAD_INVALIDO",
        )
        self.assertNotIn("sessionid", sesion.cookies)

    def test_un_metodo_simulado_no_se_salta_el_token(self):
        sesion = navegador(self.administrador, enforce_csrf_checks=True)
        usuario = crear_recepcionista()
        sesion.get(
            f"/api/usuarios/{usuario.pk}/desactivar/",
            HTTP_X_HTTP_METHOD_OVERRIDE="POST",
        )
        sesion.get(f"/api/usuarios/{usuario.pk}/?_method=DELETE")
        usuario.refresh_from_db()
        self.assertTrue(usuario.is_active)


class RecuperacionTests(PruebaTransversal):
    def pedir(self, correo):
        return navegador().post(
            "/api/auth/recuperar/", {"correo": correo}, format="json"
        )

    def enlace(self, usuario):
        self.assertEqual(self.pedir(usuario.email).status_code, 204)
        return re.search(
            r"/recuperar/([^/\s]+)/([^/\s]+)", mail.outbox[-1].body
        ).groups()

    def confirmar(self, uid, token, contrasena=CONTRASENA_NUEVA, otra=None):
        return navegador().post(
            "/api/auth/recuperar/confirmar/",
            {
                "uid": uid,
                "token": token,
                "contrasena": contrasena,
                "confirmarContrasena": otra or contrasena,
            },
            format="json",
        )

    def test_siempre_204_y_correo_solo_a_cuentas_activas(self):
        inactiva = crear_recepcionista(is_active=False)
        respuestas = [
            self.pedir(correo)
            for correo in (inactiva.email, "nadie@example.com", self.tecnico.email)
        ]
        self.assertEqual({r.status_code for r in respuestas}, {204})
        self.assertEqual({r.content for r in respuestas}, {b""})
        self.assertEqual([m.to for m in mail.outbox], [[self.tecnico.email]])

    def test_el_enlace_sirve_una_vez_y_cierra_las_sesiones(self):
        abierta = navegador(self.tecnico)
        uid, token = self.enlace(self.tecnico)
        self.assertEqual(self.confirmar(uid, token).status_code, 204)
        self.assertError(abierta.get("/api/auth/me/"), 401, "SESION_EXPIRADA")
        self.assertError(
            self.confirmar(uid, token, "Otra.Clave.2026"), 400, "VALIDACION"
        )
        self.assertEqual(
            iniciar_sesion(
                navegador(), self.tecnico.username, CONTRASENA_NUEVA
            ).status_code,
            200,
        )

    def test_el_token_de_una_cuenta_no_sirve_para_otra(self):
        _uid, token = self.enlace(self.tecnico)
        uid_ajeno, _token = self.enlace(self.administrador)
        self.assertError(self.confirmar(uid_ajeno, token), 400, "VALIDACION")
        self.administrador.refresh_from_db()
        self.assertTrue(self.administrador.check_password(CONTRASENA_DE_PRUEBA))

    def test_las_contrasenas_debiles_no_pasan(self):
        uid, token = self.enlace(self.tecnico)
        for debil in ("corta1", "password", "12345678901", self.tecnico.username):
            with self.subTest(debil=debil):
                respuesta = self.confirmar(uid, token, debil)
                self.assertError(respuesta, 400, "VALIDACION")
                self.assertIn("contrasena", respuesta.json()["errores"])

    def test_desactivada_despues_de_pedir_el_enlace(self):
        uid, token = self.enlace(self.tecnico)
        Usuario.objects.filter(pk=self.tecnico.pk).update(is_active=False)
        self.assertError(self.confirmar(uid, token), 400, "VALIDACION")

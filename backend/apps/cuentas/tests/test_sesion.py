"""Sesión con CSRF (8.1 y 8.2) y bloqueo tras intentos fallidos (8.3)."""

from datetime import timedelta
from unittest import mock

from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase
from rest_framework.throttling import ScopedRateThrottle

from apps.core.models import AccionAuditoria, RegistroAuditoria
from apps.cuentas.tests.fabricas import (
    CONTRASENA_DE_PRUEBA,
    crear_administrador,
    crear_recepcionista,
    crear_tecnico,
)

LOGIN = "/api/auth/login/"
MENSAJE_CREDENCIALES = "Usuario o contraseña incorrectos."


def sin_limite_de_login():
    """Apaga solo el límite por minuto de la vista, para probar el bloqueo propio."""
    return mock.patch.object(ScopedRateThrottle, "allow_request", return_value=True)


class FlujoCsrfTests(APITestCase):
    def setUp(self):
        self.cliente = APIClient(enforce_csrf_checks=True)
        self.usuario = crear_tecnico(
            usuario="luis",
            first_name="Luis",
            last_name="Pérez",
            email="luis@tecnofix.mx",
        )

    def _csrf(self):
        respuesta = self.cliente.get("/api/auth/csrf/")
        self.assertEqual(respuesta.status_code, 204)
        return respuesta.cookies["csrftoken"].value

    def _login(self, token, usuario="luis"):
        return self.cliente.post(
            LOGIN,
            {"usuario": usuario, "contrasena": CONTRASENA_DE_PRUEBA},
            format="json",
            HTTP_X_CSRFTOKEN=token,
        )

    def test_csrf_deja_la_cookie_legible_por_el_front(self):
        respuesta = self.cliente.get("/api/auth/csrf/")
        self.assertEqual(respuesta.status_code, 204)
        cookie = respuesta.cookies["csrftoken"]
        self.assertTrue(cookie.value)
        self.assertFalse(cookie["httponly"])

    def test_flujo_completo_csrf_login_me_logout(self):
        token = self._csrf()
        respuesta = self._login(token)
        self.assertEqual(respuesta.status_code, 200)
        self.assertTrue(respuesta.cookies["sessionid"]["httponly"])
        nuevo_token = respuesta.cookies["csrftoken"].value
        self.assertNotEqual(
            nuevo_token, token, "Django rota el token al iniciar sesión"
        )

        sesion = self.cliente.get("/api/auth/me/")
        self.assertEqual(sesion.status_code, 200)
        self.assertEqual(sesion.json()["usuario"]["correo"], "luis@tecnofix.mx")

        sin_token = self.cliente.post("/api/auth/logout/")
        self.assertEqual(sin_token.status_code, 403)
        self.assertEqual(sin_token.json()["codigo"], "TOKEN_SEGURIDAD_INVALIDO")

        salida = self.cliente.post("/api/auth/logout/", HTTP_X_CSRFTOKEN=nuevo_token)
        self.assertEqual(salida.status_code, 204)
        self.assertEqual(self.cliente.get("/api/auth/me/").status_code, 401)

    def test_login_sin_token_csrf_responde_403(self):
        self._csrf()
        respuesta = self.cliente.post(
            LOGIN,
            {"usuario": "luis", "contrasena": CONTRASENA_DE_PRUEBA},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 403)
        self.assertEqual(
            respuesta.json(),
            {
                "mensaje": "Tu sesión de seguridad caducó. Recarga la página.",
                "codigo": "TOKEN_SEGURIDAD_INVALIDO",
            },
        )
        self.assertNotIn("sessionid", respuesta.cookies)

    def test_login_con_token_alterado_responde_403(self):
        self._csrf()
        respuesta = self._login("x" * 32)
        self.assertEqual(respuesta.status_code, 403)
        self.assertEqual(respuesta.json()["codigo"], "TOKEN_SEGURIDAD_INVALIDO")


class LoginTests(APITestCase):
    def setUp(self):
        self.usuario = crear_tecnico(
            usuario="luis",
            first_name="Luis",
            last_name="Pérez",
            email="Luis@TecnoFix.mx",
        )

    def _login(self, usuario="luis", contrasena=CONTRASENA_DE_PRUEBA, **extra):
        return self.client.post(
            LOGIN,
            {"usuario": usuario, "contrasena": contrasena},
            format="json",
            **extra,
        )

    def test_la_sesion_tiene_la_forma_de_8_2(self):
        respuesta = self._login()
        self.assertEqual(respuesta.status_code, 200)
        cuerpo = respuesta.json()
        self.assertEqual(set(cuerpo), {"usuario", "permisos", "expiraEn"})
        self.assertEqual(
            cuerpo["usuario"],
            {
                "id": self.usuario.pk,
                "nombre": "Luis Pérez",
                "correo": "Luis@TecnoFix.mx",
                "rol": "tecnico",
            },
        )
        self.assertIn("ordenes:diagnosticar", cuerpo["permisos"])
        self.assertNotIn("usuarios:ver", cuerpo["permisos"])
        expira = timezone.datetime.fromisoformat(cuerpo["expiraEn"])
        self.assertEqual(expira.utcoffset(), timedelta(hours=-6))
        restante = expira - timezone.now()
        self.assertGreater(restante, timedelta(hours=7, minutes=59))
        self.assertLessEqual(restante, timedelta(hours=8))

    def test_acepta_el_correo_y_normaliza_mayusculas_y_espacios(self):
        self.assertEqual(self._login("  luis@tecnofix.MX ").status_code, 200)
        self.client.logout()
        self.assertEqual(self._login(" LUIS ").status_code, 200)

    def test_mismo_mensaje_exista_o_no_el_usuario(self):
        existente = self._login(contrasena="incorrecta")
        inexistente = self._login(usuario="nadie", contrasena="incorrecta")
        for respuesta in (existente, inexistente):
            self.assertEqual(respuesta.status_code, 401)
            self.assertEqual(
                respuesta.json(),
                {"mensaje": MENSAJE_CREDENCIALES, "codigo": "CREDENCIALES_INVALIDAS"},
            )

    def test_una_cuenta_desactivada_no_puede_entrar(self):
        self.usuario.is_active = False
        self.usuario.save()
        respuesta = self._login()
        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(respuesta.json()["mensaje"], MENSAJE_CREDENCIALES)

    def test_campos_invalidos_responden_400(self):
        respuesta = self._login(usuario="ab", contrasena="")
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(set(respuesta.json()["errores"]), {"usuario", "contrasena"})

    def test_la_sesion_de_un_usuario_desactivado_deja_de_valer(self):
        self._login()
        self.usuario.is_active = False
        self.usuario.save()
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 401)

    def test_me_y_logout_sin_sesion_responden_401(self):
        for respuesta in (
            self.client.get("/api/auth/me/"),
            self.client.post("/api/auth/logout/"),
        ):
            self.assertEqual(respuesta.status_code, 401)
            self.assertEqual(respuesta.json()["codigo"], "SESION_EXPIRADA")

    def test_limite_de_10_logins_por_minuto(self):
        for _ in range(10):
            self._login(usuario=f"otro{_}", contrasena="incorrecta")
        respuesta = self._login()
        self.assertEqual(respuesta.status_code, 429)
        self.assertEqual(respuesta.json()["codigo"], "DEMASIADAS_SOLICITUDES")
        self.assertIn("Retry-After", respuesta.headers)


class BloqueoTests(APITestCase):
    def setUp(self):
        self.usuario = crear_recepcionista(usuario="ana", email="ana@tecnofix.mx")
        patron = sin_limite_de_login()
        patron.start()
        self.addCleanup(patron.stop)

    def _login(self, usuario="ana", contrasena="incorrecta", ip="10.0.0.1"):
        return self.client.post(
            LOGIN,
            {"usuario": usuario, "contrasena": contrasena},
            format="json",
            REMOTE_ADDR=ip,
        )

    def _fallar(self, veces, **opciones):
        return [self._login(**opciones) for _ in range(veces)]

    def test_al_quinto_fallo_bloquea_y_el_sexto_responde_429_aunque_sea_correcta(self):
        respuestas = self._fallar(5)
        for respuesta in respuestas[:4]:
            self.assertEqual(respuesta.status_code, 401)
        quinto = respuestas[4]
        self.assertEqual(quinto.status_code, 429)
        self.assertEqual(quinto.json()["reintentarEn"], 900)

        sexto = self._login(contrasena=CONTRASENA_DE_PRUEBA)
        self.assertEqual(sexto.status_code, 429)
        cuerpo = sexto.json()
        self.assertEqual(cuerpo["codigo"], "DEMASIADAS_SOLICITUDES")
        self.assertEqual(
            cuerpo["mensaje"],
            "Demasiados intentos. Espera un momento e intenta de nuevo.",
        )
        self.assertTrue(0 < cuerpo["reintentarEn"] <= 900)
        self.assertEqual(sexto.headers["Retry-After"], str(cuerpo["reintentarEn"]))
        self.assertNotIn("sessionid", sexto.cookies)

    def test_a_los_15_minutos_vuelve_a_dejar_entrar(self):
        self._fallar(5)
        ahora = timezone.now()
        with mock.patch(
            "django.utils.timezone.now", return_value=ahora + timedelta(minutes=14)
        ):
            self.assertEqual(
                self._login(contrasena=CONTRASENA_DE_PRUEBA).status_code, 429
            )
        with mock.patch(
            "django.utils.timezone.now",
            return_value=ahora + timedelta(minutes=15, seconds=1),
        ):
            self.assertEqual(
                self._login(contrasena=CONTRASENA_DE_PRUEBA).status_code, 200
            )

    def test_el_bloqueo_cuenta_igual_por_usuario_o_por_correo(self):
        self._fallar(3)
        self._fallar(2, usuario="ANA@tecnofix.mx")
        self.assertEqual(self._login(contrasena=CONTRASENA_DE_PRUEBA).status_code, 429)

    def test_un_usuario_inexistente_se_bloquea_igual(self):
        respuestas = self._fallar(5, usuario="fantasma")
        self.assertEqual([r.status_code for r in respuestas], [401] * 4 + [429])

    def test_un_login_correcto_reinicia_el_contador(self):
        self._fallar(4)
        self.assertEqual(self._login(contrasena=CONTRASENA_DE_PRUEBA).status_code, 200)
        self.client.logout()
        respuestas = self._fallar(4)
        self.assertEqual({r.status_code for r in respuestas}, {401})

    def test_el_bloqueo_de_un_usuario_no_bloquea_a_otro_de_la_misma_ip(self):
        crear_administrador(usuario="roberto")
        self._fallar(5)
        respuesta = self._login(usuario="roberto", contrasena=CONTRASENA_DE_PRUEBA)
        self.assertEqual(respuesta.status_code, 200)

    def test_la_ip_se_bloquea_a_los_20_fallos(self):
        crear_administrador(usuario="roberto")
        for numero in range(19):
            respuesta = self._login(usuario=f"persona{numero % 5}x{numero}")
            self.assertEqual(respuesta.status_code, 401)
        vigesimo = self._login(usuario="otra.persona")
        self.assertEqual(vigesimo.status_code, 429)
        bloqueada = self._login(usuario="roberto", contrasena=CONTRASENA_DE_PRUEBA)
        self.assertEqual(bloqueada.status_code, 429)
        desde_otra_ip = self._login(
            usuario="roberto", contrasena=CONTRASENA_DE_PRUEBA, ip="10.0.0.2"
        )
        self.assertEqual(desde_otra_ip.status_code, 200)

    def _entrar_bien(self, usuario="ana", ip="10.0.0.1"):
        # Cada acceso correcto con su propio navegador, como otra persona.
        return APIClient().post(
            LOGIN,
            {"usuario": usuario, "contrasena": CONTRASENA_DE_PRUEBA},
            format="json",
            REMOTE_ADDR=ip,
        )

    def test_qa20_un_acceso_correcto_no_reinicia_el_contador_de_la_ip(self):
        # El límite por minuto está apagado (setUp): el 429 solo puede ser el bloqueo.
        codigos = [self._login(usuario=f"nadie{n}").status_code for n in range(10)]
        self.assertEqual(self._entrar_bien().status_code, 200)
        codigos += [self._login(usuario=f"nadie{n}").status_code for n in range(10, 20)]
        self.assertEqual(codigos, [401] * 19 + [429])
        bloqueo = RegistroAuditoria.objects.get(accion=AccionAuditoria.CUENTA_BLOQUEADA)
        self.assertEqual(bloqueo.detalle["motivo"], "ip")
        self.assertEqual(self._entrar_bien().status_code, 429)
        self.assertEqual(self._entrar_bien(ip="10.0.0.2").status_code, 200)

    def test_qa20_los_accesos_correctos_no_ocupan_lugar_en_el_contador_de_la_ip(self):
        for _ in range(25):
            self.assertEqual(self._entrar_bien().status_code, 200)
        # Los 25 accesos no contaron: la IP todavía aguanta sus 19 fallos.
        codigos = [self._login(usuario=f"nadie{n}").status_code for n in range(20)]
        self.assertEqual(codigos, [401] * 19 + [429])

    def test_qa20_un_acceso_correcto_si_reinicia_el_contador_del_usuario(self):
        self._fallar(4)
        self.assertEqual(self._entrar_bien().status_code, 200)
        self.assertEqual({r.status_code for r in self._fallar(4)}, {401})
        self.assertEqual(self._login().status_code, 429)

    @override_settings(CONFIAR_EN_X_FORWARDED_FOR=True)
    def test_la_ip_sale_de_x_forwarded_for(self):
        for numero in range(20):
            self.client.post(
                LOGIN,
                {"usuario": f"nadie{numero}", "contrasena": "x"},
                format="json",
                REMOTE_ADDR="172.18.0.5",
                HTTP_X_FORWARDED_FOR="1.2.3.4, 192.168.1.50",
            )
        registro = RegistroAuditoria.objects.filter(
            accion=AccionAuditoria.CUENTA_BLOQUEADA
        ).get()
        self.assertEqual(registro.ip, "192.168.1.50")
        self.assertEqual(registro.detalle["motivo"], "ip")

    def test_cambiar_la_contrasena_reinicia_el_bloqueo(self):
        from apps.cuentas import services

        self._fallar(5)
        services.reiniciar_bloqueo("ana")
        self.assertEqual(self._login(contrasena=CONTRASENA_DE_PRUEBA).status_code, 200)

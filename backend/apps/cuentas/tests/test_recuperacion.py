"""Recuperar contraseña en cuatro pasos (8.4)."""

import re
from unittest import mock

from django.core import mail
from django.test import override_settings
from rest_framework.test import APITestCase
from rest_framework.throttling import ScopedRateThrottle

from apps.core.models import AccionAuditoria, RegistroAuditoria
from apps.cuentas.tests.fabricas import CONTRASENA_DE_PRUEBA, crear_recepcionista

RECUPERAR = "/api/auth/recuperar/"
CONFIRMAR = "/api/auth/recuperar/confirmar/"
ENLACE = re.compile(
    r"http://front\.prueba/recuperar/(?P<uid>[^/\s]+)/(?P<token>[^/\s]+)"
)
NUEVA = "Taller.Dolores-2026"


@override_settings(FRONTEND_URL="http://front.prueba")
class RecuperacionTests(APITestCase):
    def setUp(self):
        self.usuario = crear_recepcionista(usuario="ana", email="ana@tecnofix.mx")
        patron = mock.patch.object(
            ScopedRateThrottle, "allow_request", return_value=True
        )
        patron.start()
        self.addCleanup(patron.stop)

    def _pedir(self, correo="ana@tecnofix.mx"):
        return self.client.post(RECUPERAR, {"correo": correo}, format="json")

    def _enlace(self):
        self._pedir()
        coincidencia = ENLACE.search(mail.outbox[-1].body)
        self.assertIsNotNone(coincidencia)
        return coincidencia["uid"], coincidencia["token"]

    def _confirmar(self, uid, token, contrasena=NUEVA, confirmar=None):
        return self.client.post(
            CONFIRMAR,
            {
                "uid": uid,
                "token": token,
                "contrasena": contrasena,
                "confirmarContrasena": confirmar or contrasena,
            },
            format="json",
        )

    def _login(self, contrasena):
        return self.client.post(
            "/api/auth/login/",
            {"usuario": "ana", "contrasena": contrasena},
            format="json",
        )

    def test_responde_204_igual_con_correo_existente_e_inexistente(self):
        existente = self._pedir("ANA@tecnofix.mx")
        inexistente = self._pedir("nadie@example.com")
        for respuesta in (existente, inexistente):
            self.assertEqual(respuesta.status_code, 204)
            self.assertEqual(respuesta.content, b"")
        self.assertEqual(len(mail.outbox), 1)
        correo = mail.outbox[0]
        self.assertEqual(correo.to, ["ana@tecnofix.mx"])
        self.assertTrue(ENLACE.search(correo.body))

    def test_una_cuenta_inactiva_no_recibe_enlace(self):
        self.usuario.is_active = False
        self.usuario.save()
        self.assertEqual(self._pedir().status_code, 204)
        self.assertEqual(len(mail.outbox), 0)

    def test_si_falla_el_correo_responde_204_igual(self):
        with (
            mock.patch(
                "apps.cuentas.services.send_mail", side_effect=OSError("sin smtp")
            ),
            self.assertLogs("apps.cuentas", "ERROR") as registros,
        ):
            self.assertEqual(self._pedir().status_code, 204)
        self.assertNotIn("recuperar/", "\n".join(registros.output))

    def test_correo_con_formato_invalido_responde_400(self):
        respuesta = self._pedir("no-es-correo")
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("correo", respuesta.json()["errores"])

    def test_token_valido_cambia_la_contrasena(self):
        uid, token = self._enlace()
        self.assertEqual(self._confirmar(uid, token).status_code, 204)
        self.assertEqual(self._login(NUEVA).status_code, 200)
        self.client.logout()
        self.assertEqual(self._login(CONTRASENA_DE_PRUEBA).status_code, 401)

    def test_token_usado_responde_400(self):
        uid, token = self._enlace()
        self.assertEqual(self._confirmar(uid, token).status_code, 204)
        respuesta = self._confirmar(uid, token, contrasena="Otra.Clave-2026")
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(respuesta.json()["codigo"], "VALIDACION")
        self.assertIn("token", respuesta.json()["errores"])

    def test_token_alterado_responde_400(self):
        uid, token = self._enlace()
        alterado = token[:-1] + ("a" if token[-1] != "a" else "b")
        respuesta = self._confirmar(uid, alterado)
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("token", respuesta.json()["errores"])

    def test_uid_alterado_responde_400(self):
        _, token = self._enlace()
        for uid in ("zzzz", "MTIzNDU2Nzg5"):
            respuesta = self._confirmar(uid, token)
            self.assertEqual(respuesta.status_code, 400)
            self.assertIn("token", respuesta.json()["errores"])

    def test_contrasenas_distintas_responden_400(self):
        uid, token = self._enlace()
        respuesta = self._confirmar(uid, token, confirmar="Distinta.2026x")
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(
            respuesta.json()["errores"],
            {"confirmarContrasena": "Las contraseñas no coinciden."},
        )

    def test_contrasena_debil_responde_400_en_el_campo(self):
        uid, token = self._enlace()
        for debil in ("12345678901", "password123", "ana.tecnofix"):
            with self.subTest(debil=debil):
                respuesta = self._confirmar(uid, token, contrasena=debil)
                self.assertEqual(respuesta.status_code, 400)
                self.assertEqual(list(respuesta.json()["errores"]), ["contrasena"])
        self.assertEqual(self._confirmar(uid, token).status_code, 204)

    def test_al_cambiar_la_contrasena_se_reinicia_el_bloqueo(self):
        for _ in range(5):
            self._login("incorrecta")
        self.assertEqual(self._login(CONTRASENA_DE_PRUEBA).status_code, 429)
        uid, token = self._enlace()
        self.assertEqual(self._confirmar(uid, token).status_code, 204)
        self.assertEqual(self._login(NUEVA).status_code, 200)

    def test_el_correo_y_la_bitacora_no_guardan_la_contrasena_ni_el_token(self):
        uid, token = self._enlace()
        self._confirmar(uid, token)
        for registro in RegistroAuditoria.objects.all():
            texto = str(registro.detalle) + registro.usuario_texto
            self.assertNotIn(token, texto)
            self.assertNotIn(NUEVA, texto)
        self.assertTrue(
            RegistroAuditoria.objects.filter(
                accion=AccionAuditoria.CONTRASENA_CAMBIADA, usuario=self.usuario
            ).exists()
        )


class LimiteDeRecuperacionTests(APITestCase):
    def test_limite_de_5_solicitudes_por_hora(self):
        for _ in range(5):
            respuesta = self.client.post(
                RECUPERAR, {"correo": "nadie@example.com"}, format="json"
            )
            self.assertEqual(respuesta.status_code, 204)
        respuesta = self.client.post(
            RECUPERAR, {"correo": "nadie@example.com"}, format="json"
        )
        self.assertEqual(respuesta.status_code, 429)
        self.assertEqual(respuesta.json()["codigo"], "DEMASIADAS_SOLICITUDES")
        self.assertIn("reintentarEn", respuesta.json())

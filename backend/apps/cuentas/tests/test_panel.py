"""Acceso al panel con el bloqueo y la bitácora de la API (8.3, 8.6, QA-03).

Prueban las piezas de ``apps/cuentas/panel.py`` por sí solas. Que el panel
(``/django-admin/``) las use lo comprueban las pruebas ``qa03`` de QA.
"""

from django.http import Http404
from django.test import RequestFactory, TestCase
from rest_framework.test import APIClient

from apps.core.models import AccionAuditoria, RegistroAuditoria
from apps.cuentas.models import Usuario
from apps.cuentas.panel import FormularioDeAccesoAlPanel, cambio_de_contrasena_cerrado
from apps.cuentas.tests.fabricas import (
    CONTRASENA_DE_PRUEBA,
    crear_administrador,
    crear_recepcionista,
    crear_tecnico,
)

IP = "10.0.20.1"


class FormularioDeAccesoAlPanelTests(TestCase):
    def setUp(self):
        # Las fábricas nunca crean cuentas del panel: se le da acceso aquí.
        self.jefa = crear_administrador(usuario="jefa")
        Usuario.objects.filter(pk=self.jefa.pk).update(is_staff=True)

    def _formulario(self, contrasena="equivocada", usuario="jefa", ip=IP):
        peticion = RequestFactory().post("/django-admin/login/", REMOTE_ADDR=ip)
        return FormularioDeAccesoAlPanel(
            peticion, data={"username": usuario, "password": contrasena}
        )

    def _codigos(self, formulario):
        return [error.code for error in formulario.errors.as_data()["__all__"]]

    def _registros(self, accion):
        return RegistroAuditoria.objects.filter(accion=accion)

    def test_la_contrasena_correcta_entra_y_queda_en_la_bitacora(self):
        formulario = self._formulario(CONTRASENA_DE_PRUEBA)
        self.assertTrue(formulario.is_valid())
        self.assertEqual(formulario.get_user().pk, self.jefa.pk)
        registro = self._registros(AccionAuditoria.LOGIN_CORRECTO).get()
        self.assertEqual(registro.usuario_id, self.jefa.pk)
        self.assertEqual(registro.detalle, {"origen": "panel"})
        self.assertEqual(registro.ip, IP)

    def test_un_fallo_queda_en_la_bitacora_sin_la_contrasena(self):
        formulario = self._formulario()
        self.assertFalse(formulario.is_valid())
        self.assertEqual(self._codigos(formulario), ["invalid_login"])
        registro = self._registros(AccionAuditoria.LOGIN_FALLIDO).get()
        self.assertEqual(registro.usuario_texto, "jefa")
        self.assertEqual(
            registro.detalle, {"usuario_tecleado": "jefa", "origen": "panel"}
        )
        self.assertNotIn("equivocada", str(registro.detalle))

    def test_al_quinto_fallo_se_bloquea_aunque_llegue_la_correcta(self):
        codigos = [self._codigos(self._formulario()) for _ in range(5)]
        self.assertEqual(codigos, [["invalid_login"]] * 4 + [["bloqueada"]])
        correcta = self._formulario(CONTRASENA_DE_PRUEBA, ip="10.0.20.2")
        self.assertFalse(correcta.is_valid())
        self.assertEqual(self._codigos(correcta), ["bloqueada"])
        self.assertIn("15 minutos", correcta.errors["__all__"][0])
        bloqueo = self._registros(AccionAuditoria.CUENTA_BLOQUEADA).get()
        self.assertEqual(bloqueo.detalle["origen"], "panel")
        self.assertFalse(self._registros(AccionAuditoria.LOGIN_CORRECTO).exists())

    def test_los_fallos_del_panel_y_de_la_api_cuentan_juntos(self):
        for _ in range(3):
            self._formulario().is_valid()
        api = APIClient()
        for _ in range(2):
            ultima = api.post(
                "/api/auth/login/",
                {"usuario": "jefa", "contrasena": "equivocada"},
                format="json",
                REMOTE_ADDR=IP,
            )
        self.assertEqual(ultima.status_code, 429)

    def test_una_cuenta_bloqueada_en_la_api_no_entra_al_panel(self):
        api = APIClient()
        for _ in range(5):
            api.post(
                "/api/auth/login/",
                {"usuario": "jefa", "contrasena": "equivocada"},
                format="json",
                REMOTE_ADDR=IP,
            )
        formulario = self._formulario(CONTRASENA_DE_PRUEBA, ip="10.0.20.3")
        self.assertEqual(self._codigos(formulario), ["bloqueada"])

    def test_el_mensaje_no_revela_si_la_cuenta_existe(self):
        existe = self._formulario()
        no_existe = self._formulario(usuario="nadie.existe")
        self.assertFalse(existe.is_valid())
        self.assertFalse(no_existe.is_valid())
        self.assertEqual(self._codigos(existe), self._codigos(no_existe))

    def test_una_cuenta_sin_acceso_al_panel_no_entra(self):
        crear_recepcionista(usuario="rosa")
        formulario = self._formulario(CONTRASENA_DE_PRUEBA, usuario="rosa")
        self.assertFalse(formulario.is_valid())
        self.assertEqual(self._codigos(formulario), ["invalid_login"])
        self.assertFalse(self._registros(AccionAuditoria.LOGIN_CORRECTO).exists())

    def test_qa19_sin_acceso_al_panel_queda_un_login_fallido_del_panel(self):
        crear_tecnico(usuario="tomas")
        formulario = self._formulario(CONTRASENA_DE_PRUEBA, usuario="tomas")
        self.assertFalse(formulario.is_valid())
        self.assertEqual(self._codigos(formulario), ["invalid_login"])
        self.assertEqual(
            formulario.errors["__all__"], self._formulario().errors["__all__"]
        )
        registro = self._registros(AccionAuditoria.LOGIN_FALLIDO).get(
            usuario_texto="tomas"
        )
        self.assertEqual(
            registro.detalle, {"usuario_tecleado": "tomas", "origen": "panel"}
        )
        self.assertEqual(registro.ip, IP)
        self.assertNotIn(CONTRASENA_DE_PRUEBA, str(registro.detalle))
        self.assertFalse(self._registros(AccionAuditoria.LOGIN_CORRECTO).exists())

    def test_qa19_sin_acceso_al_panel_reinicia_el_contador_del_usuario(self):
        crear_tecnico(usuario="tomas")
        for _ in range(4):
            self._formulario(usuario="tomas").is_valid()
        self._formulario(CONTRASENA_DE_PRUEBA, usuario="tomas").is_valid()
        # Si el contador siguiera en 4, el siguiente fallo bloquearía.
        codigos = [self._codigos(self._formulario(usuario="tomas")) for _ in range(4)]
        self.assertEqual(codigos, [["invalid_login"]] * 4)
        self.assertFalse(self._registros(AccionAuditoria.CUENTA_BLOQUEADA).exists())


class CambioDeContrasenaDelPanelTests(TestCase):
    def test_esta_cerrado(self):
        peticion = RequestFactory().get("/django-admin/password_change/")
        with self.assertRaises(Http404):
            cambio_de_contrasena_cerrado(peticion)

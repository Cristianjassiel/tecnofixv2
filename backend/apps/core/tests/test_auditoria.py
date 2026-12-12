"""registrar_auditoria() y obtener_ip() (sección 8.6).

El modelo RegistroAuditoria lo crea el agente de base de datos en la fase B2.
Mientras no exista, estas pruebas revisan con un modelo simulado qué guarda la
función; la última prueba escribe en la base real en cuanto el modelo exista.
"""

import datetime
import unittest
from decimal import Decimal
from unittest import mock

from django.apps import apps
from django.contrib.auth import get_user_model
from django.contrib.auth.models import AnonymousUser
from django.test import RequestFactory, SimpleTestCase, TestCase, override_settings

from apps.core.auditoria import obtener_ip, preparar_detalle, registrar_auditoria


def _modelo_existe():
    try:
        apps.get_model("core", "RegistroAuditoria")
    except LookupError:
        return False
    return True


class ObtenerIpTests(SimpleTestCase):
    def setUp(self):
        self.fabrica = RequestFactory()

    def test_sin_peticion_no_hay_ip(self):
        self.assertIsNone(obtener_ip(None))

    def test_usa_remote_addr_sin_proxy(self):
        self.assertEqual(
            obtener_ip(self.fabrica.get("/", REMOTE_ADDR="192.168.1.20")),
            "192.168.1.20",
        )

    def test_no_cree_en_x_forwarded_for_por_defecto(self):
        peticion = self.fabrica.get(
            "/", REMOTE_ADDR="192.168.1.20", HTTP_X_FORWARDED_FOR="198.51.100.7"
        )
        self.assertEqual(obtener_ip(peticion), "192.168.1.20")

    @override_settings(CONFIAR_EN_X_FORWARDED_FOR=True)
    def test_detras_de_nginx_usa_la_ultima_ip_de_x_forwarded_for(self):
        peticion = self.fabrica.get(
            "/", REMOTE_ADDR="10.89.0.3", HTTP_X_FORWARDED_FOR="1.2.3.4, 172.16.0.9"
        )
        self.assertEqual(obtener_ip(peticion), "172.16.0.9")

    @override_settings(CONFIAR_EN_X_FORWARDED_FOR=True)
    def test_detras_de_nginx_sin_la_cabecera_usa_remote_addr(self):
        peticion = self.fabrica.get("/", REMOTE_ADDR="10.0.0.7")
        self.assertEqual(obtener_ip(peticion), "10.0.0.7")

    @override_settings(CONFIAR_EN_X_FORWARDED_FOR=True)
    def test_x_forwarded_for_invalido_cae_a_remote_addr(self):
        peticion = self.fabrica.get(
            "/", REMOTE_ADDR="10.0.0.7", HTTP_X_FORWARDED_FOR="no-es-ip"
        )
        self.assertEqual(obtener_ip(peticion), "10.0.0.7")


class PrepararDetalleTests(SimpleTestCase):
    def test_sin_detalle_es_un_diccionario_vacio(self):
        self.assertEqual(preparar_detalle(None), {})

    def test_nunca_guarda_contrasenas(self):
        detalle = preparar_detalle(
            {
                "usuario": "ana",
                "contrasena": "secreta",
                "confirmar_contrasena": "secreta",
                "antes": {"password": "x", "rol": "tecnico"},
            }
        )
        self.assertEqual(detalle, {"usuario": "ana", "antes": {"rol": "tecnico"}})

    def test_decimales_y_fechas_se_pueden_guardar_en_json(self):
        detalle = preparar_detalle(
            {"precio_antes": Decimal("850.00"), "hasta": datetime.date(2026, 12, 31)}
        )
        self.assertEqual(detalle, {"precio_antes": "850.00", "hasta": "2026-12-31"})


class RegistrarAuditoriaConModeloSimuladoTests(SimpleTestCase):
    def setUp(self):
        self.modelo = mock.Mock()
        parche = mock.patch(
            "apps.core.auditoria._modelo_de_registro", return_value=self.modelo
        )
        parche.start()
        self.addCleanup(parche.stop)
        self.peticion = RequestFactory().post(
            "/api/auth/login/", REMOTE_ADDR="127.0.0.1"
        )

    def guardado(self):
        self.modelo.objects.create.assert_called_once()
        return self.modelo.objects.create.call_args.kwargs

    def test_login_fallido_guarda_el_texto_tecleado_sin_usuario(self):
        registrar_auditoria(
            "login_fallido",
            "  Ana.Ramirez  ",
            detalle={"contrasena": "x"},
            request=self.peticion,
        )
        self.assertEqual(
            self.guardado(),
            {
                "accion": "login_fallido",
                "usuario": None,
                "usuario_texto": "Ana.Ramirez",
                "objeto_tipo": "",
                "objeto_id": "",
                "detalle": {},
                "ip": "127.0.0.1",
            },
        )

    def test_usuario_con_sesion_y_objeto(self):
        usuario = get_user_model()(pk=7, username="roberto")
        afectado = get_user_model()(pk=12, username="ana")
        registrar_auditoria(
            "usuario_editado",
            usuario,
            objeto=afectado,
            detalle={"antes": {"rol": "recepcionista"}, "despues": {"rol": "tecnico"}},
            request=self.peticion,
        )
        guardado = self.guardado()
        self.assertIs(guardado["usuario"], usuario)
        self.assertEqual(guardado["usuario_texto"], "roberto")
        self.assertEqual(guardado["objeto_tipo"], "cuentas.usuario")
        self.assertEqual(guardado["objeto_id"], "12")
        self.assertEqual(guardado["detalle"]["despues"], {"rol": "tecnico"})

    def test_usuario_anonimo_no_se_liga(self):
        registrar_auditoria("recuperacion_solicitada", AnonymousUser())
        guardado = self.guardado()
        self.assertIsNone(guardado["usuario"])
        self.assertEqual(guardado["usuario_texto"], "")
        self.assertIsNone(guardado["ip"])

    def test_texto_tecleado_se_recorta_a_150(self):
        registrar_auditoria("login_fallido", "x" * 400)
        self.assertEqual(len(self.guardado()["usuario_texto"]), 150)

    def test_devuelve_el_registro_creado(self):
        self.assertIs(
            registrar_auditoria("logout", None), self.modelo.objects.create.return_value
        )


@unittest.skipUnless(_modelo_existe(), "core.RegistroAuditoria llega en la fase B2")
class RegistrarAuditoriaEnLaBaseTests(TestCase):
    def test_escribe_el_registro_en_la_base(self):
        peticion = RequestFactory().post("/", REMOTE_ADDR="127.0.0.1")
        registro = registrar_auditoria(
            "login_fallido", "nadie", detalle={"motivo": "prueba"}, request=peticion
        )
        registro.refresh_from_db()
        self.assertEqual(registro.accion, "login_fallido")
        self.assertIsNone(registro.usuario)
        self.assertEqual(registro.usuario_texto, "nadie")
        self.assertEqual(registro.detalle, {"motivo": "prueba"})
        self.assertEqual(str(registro.ip), "127.0.0.1")
        self.assertIsNotNone(registro.fecha)

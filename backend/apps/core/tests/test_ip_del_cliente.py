"""La IP del cliente: la misma en la bitácora, el bloqueo y los límites (8.3 y 8.6)."""

import json
import os
import subprocess
import sys

from django.conf import settings
from django.core.cache import cache
from django.test import RequestFactory, SimpleTestCase, TestCase, override_settings
from rest_framework.test import APIClient
from rest_framework.throttling import AnonRateThrottle

from apps.core.auditoria import obtener_ip
from apps.core.models import RegistroAuditoria

DETRAS_DE_NGINX = {
    "CONFIAR_EN_X_FORWARDED_FOR": True,
    "REST_FRAMEWORK": {**settings.REST_FRAMEWORK, "NUM_PROXIES": 1},
}


def configuracion_con(valor):
    """CONFIAR_EN_X_FORWARDED_FOR y NUM_PROXIES en un proceso nuevo."""
    codigo = (
        "import json; from config.settings import base; print(json.dumps("
        "[base.CONFIAR_EN_X_FORWARDED_FOR, base.REST_FRAMEWORK['NUM_PROXIES']]))"
    )
    salida = subprocess.run(
        [sys.executable, "-c", codigo],
        cwd=settings.BASE_DIR,
        env={**os.environ, "CONFIAR_EN_X_FORWARDED_FOR": valor},
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    return json.loads(salida)


class VariableDeEntornoTests(SimpleTestCase):
    def test_apagada_por_defecto(self):
        self.assertIs(settings.CONFIAR_EN_X_FORWARDED_FOR, False)
        self.assertEqual(settings.REST_FRAMEWORK["NUM_PROXIES"], 0)

    def test_una_sola_variable_enciende_la_bitacora_y_los_limites(self):
        for valor, esperado in (
            ("1", [True, 1]),
            ("0", [False, 0]),
            ("", [False, 0]),
        ):
            with self.subTest(valor=valor):
                self.assertEqual(configuracion_con(valor), esperado)


class MismaIpTests(SimpleTestCase):
    def ips(self, reenviada):
        peticion = RequestFactory().get(
            "/", REMOTE_ADDR="10.89.0.3", HTTP_X_FORWARDED_FOR=reenviada
        )
        return obtener_ip(peticion), AnonRateThrottle().get_ident(peticion)

    def test_apagada_las_dos_usan_remote_addr(self):
        self.assertEqual(self.ips("198.51.100.7"), ("10.89.0.3", "10.89.0.3"))

    @override_settings(**DETRAS_DE_NGINX)
    def test_encendida_las_dos_usan_la_ultima_de_la_cabecera(self):
        self.assertEqual(
            self.ips("1.2.3.4, 198.51.100.7"), ("198.51.100.7", "198.51.100.7")
        )


class InicioDeSesionTests(TestCase):
    """De punta a punta, con el límite de 10 inicios de sesión por minuto."""

    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)

    def intentar(self, numero, reenviada):
        return APIClient(REMOTE_ADDR="10.89.0.3").post(
            "/api/auth/login/",
            {"usuario": f"nadie.{numero}", "contrasena": "equivocada"},
            format="json",
            HTTP_X_FORWARDED_FOR=reenviada,
        )

    def test_apagada_cambiar_la_cabecera_no_da_mas_intentos(self):
        codigos = [self.intentar(n, f"198.51.100.{n}").status_code for n in range(11)]
        self.assertEqual(codigos, [401] * 10 + [429])

    @override_settings(**DETRAS_DE_NGINX)
    def test_encendida_cada_cliente_tiene_su_limite_y_su_ip(self):
        codigos = [self.intentar(n, "198.51.100.7").status_code for n in range(11)]
        self.assertEqual(codigos, [401] * 10 + [429])
        self.assertEqual(self.intentar(12, "198.51.100.8").status_code, 401)
        self.assertEqual(
            set(RegistroAuditoria.objects.values_list("ip", flat=True)),
            {"198.51.100.7", "198.51.100.8"},
        )

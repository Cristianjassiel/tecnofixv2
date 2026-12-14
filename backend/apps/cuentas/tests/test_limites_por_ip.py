"""``login`` y ``recuperar`` cuentan siempre por IP, con o sin sesión (8.3, QA-25)."""

from django.conf import settings
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APIClient, APITestCase

from apps.cuentas.tests.fabricas import CONTRASENA_DE_PRUEBA, crear_recepcionista

LOGIN = "/api/auth/login/"
RECUPERAR = "/api/auth/recuperar/"
IP = "10.0.25.1"
OTRA_IP = "10.0.25.2"


class LimitesPorIpTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)

    def _pedir(self, ruta, *, con_sesion, ip=IP, **cabeceras):
        """Una petición válida. Con sesión, cada vez es la de una cuenta nueva."""
        cuenta = crear_recepcionista()
        navegador = APIClient()
        if con_sesion:
            navegador.force_login(cuenta)
        cuerpo = {
            LOGIN: {"usuario": cuenta.username, "contrasena": CONTRASENA_DE_PRUEBA},
            RECUPERAR: {"correo": "nadie@example.com"},
        }[ruta]
        respuesta = navegador.post(
            ruta, cuerpo, format="json", REMOTE_ADDR=ip, **cabeceras
        )
        return respuesta.status_code

    def _revisar_cambio_de_cuenta(self, ruta, correcto, limite):
        codigos = [self._pedir(ruta, con_sesion=True) for _ in range(limite + 2)]
        self.assertEqual(codigos, [correcto] * limite + [429] * 2)
        # Es la misma cuenta que sin sesión, y solo la de esa IP.
        self.assertEqual(self._pedir(ruta, con_sesion=False), 429)
        self.assertEqual(self._pedir(ruta, con_sesion=True, ip=OTRA_IP), correcto)

    def _revisar_ip_agotada_sin_sesion(self, ruta, correcto, limite):
        codigos = [self._pedir(ruta, con_sesion=False) for _ in range(limite)]
        self.assertEqual(codigos, [correcto] * limite)
        self.assertEqual(self._pedir(ruta, con_sesion=True), 429)
        self.assertEqual(self._pedir(ruta, con_sesion=True, ip=OTRA_IP), correcto)

    def test_login_cambiar_de_cuenta_no_da_un_contador_nuevo(self):
        self._revisar_cambio_de_cuenta(LOGIN, 200, 10)

    def test_recuperar_cambiar_de_cuenta_no_da_un_contador_nuevo(self):
        self._revisar_cambio_de_cuenta(RECUPERAR, 204, 5)

    def test_login_con_la_ip_agotada_tener_sesion_no_da_mas(self):
        self._revisar_ip_agotada_sin_sesion(LOGIN, 200, 10)

    def test_recuperar_con_la_ip_agotada_tener_sesion_no_da_mas(self):
        self._revisar_ip_agotada_sin_sesion(RECUPERAR, 204, 5)

    def test_login_y_recuperar_se_cuentan_aparte(self):
        for _ in range(6):
            self._pedir(RECUPERAR, con_sesion=True)
        self.assertEqual(self._pedir(RECUPERAR, con_sesion=True), 429)
        self.assertEqual(self._pedir(LOGIN, con_sesion=True), 200)

    def test_una_cabecera_inventada_no_da_un_contador_nuevo(self):
        # Sin proxy no se cree X-Forwarded-For; detrás de uno vale la última
        # dirección, la que escribió el proxy.
        for proxies, cabecera in ((0, "198.51.100.{}"), (1, "198.51.100.{}, " + IP)):
            cache.clear()
            opciones = {**settings.REST_FRAMEWORK, "NUM_PROXIES": proxies}
            with (
                self.subTest(proxies=proxies),
                override_settings(REST_FRAMEWORK=opciones),
            ):
                codigos = [
                    self._pedir(
                        RECUPERAR,
                        con_sesion=numero % 2 == 0,
                        HTTP_X_FORWARDED_FOR=cabecera.format(numero),
                    )
                    for numero in range(7)
                ]
                self.assertEqual(codigos, [204] * 5 + [429] * 2)

"""Los caracteres que no se pueden guardar se explican en español (5.4, QA-17).

Son dos: el carácter nulo y el medio carácter (``\\u0000`` y ``\\ud800`` en el
JSON). El cuerpo se manda ya escrito, como llega de fuera.
"""

from django.core.cache import cache
from django.test import SimpleTestCase, override_settings
from rest_framework.test import APIClient, APITestCase

from apps.clientes.models import Cliente
from apps.cuentas.tests.fabricas import crear_recepcionista

MENSAJE = "El texto tiene un carácter que no es válido. Revísalo y escríbelo de nuevo."
CARACTERES = ("\\ud800", "\\udfff", "\\u0000")


def error_en(campo):
    return {
        "mensaje": "Revisa los campos marcados.",
        "codigo": "VALIDACION",
        "errores": {campo: MENSAJE},
    }


@override_settings(ROOT_URLCONF="apps.core.tests.vistas_de_prueba")
class CaracterNoValidoEnCualquierCampoTests(SimpleTestCase):
    def test_un_campo_de_texto_de_cualquier_serializer(self):
        for caracter in CARACTERES:
            with self.subTest(caracter=caracter):
                respuesta = APIClient().post(
                    "/prueba/validacion/",
                    f'{{"numeroSerie": "ABCD{caracter}", "telefono": "4181234567", '
                    '"precio": 10}',
                    content_type="application/json",
                )
                self.assertEqual(respuesta.status_code, 400)
                self.assertEqual(respuesta.json(), error_en("numeroSerie"))


class CaracterNoValidoEnLaApiTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.client.force_authenticate(crear_recepcionista())

    def enviar(self, ruta, cuerpo):
        return self.client.post(ruta, cuerpo, content_type="application/json")

    def test_el_cuerpo_del_reporte_de_qa(self):
        for caracter in CARACTERES:
            with self.subTest(caracter=caracter):
                respuesta = self.enviar(
                    "/api/clientes/",
                    '{"nombreCompleto": "Ana Paz", "telefono": "4181234567", '
                    f'"direccion": "Calle {caracter}"}}',
                )
                self.assertEqual(respuesta.status_code, 400)
                self.assertEqual(respuesta.json(), error_en("direccion"))
        self.assertFalse(Cliente.objects.exists())

    def test_un_emoji_completo_si_se_acepta(self):
        """Dos medios caracteres seguidos forman uno válido."""
        respuesta = self.enviar(
            "/api/clientes/",
            '{"nombreCompleto": "Ana Paz", "telefono": "4181234567", '
            '"direccion": "Calle \\ud83d\\ude00"}',
        )
        self.assertEqual(respuesta.status_code, 201, respuesta.content)
        self.assertEqual(respuesta.json()["direccion"], "Calle \U0001f600")

    def test_un_campo_de_opciones_responde_400_y_no_500(self):
        """Su mensaje repite el valor, que no se puede escribir en la respuesta."""
        respuesta = self.enviar("/api/equipos/", '{"tipo": "\\ud800"}')
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(respuesta.json()["codigo"], "VALIDACION")
        self.assertEqual(respuesta.json()["errores"]["tipo"], MENSAJE)

    def test_el_caracter_nulo_en_un_parametro_de_la_direccion(self):
        respuesta = self.client.get("/api/clientes/?q=a%00b")
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(respuesta.json(), error_en("q"))

    def test_el_medio_caracter_en_un_parametro_no_es_un_error(self):
        """Django lo cambia por el signo de carácter desconocido al leer la dirección."""
        respuesta = self.client.get("/api/clientes/?q=%ED%A0%80")
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["items"], [])

    def test_los_demas_mensajes_no_cambian(self):
        respuesta = self.enviar(
            "/api/equipos/", '{"tipo": "reloj", "numeroSerie": "a b c d"}'
        )
        errores = respuesta.json()["errores"]
        self.assertEqual(errores["tipo"], '"reloj" no es una elección válida.')
        self.assertEqual(errores["numeroSerie"], "Usa solo letras, dígitos y guiones.")

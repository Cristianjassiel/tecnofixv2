"""Cada excepción de la tabla 5.4 produce exactamente su JSON y su código HTTP."""

from django.test import SimpleTestCase, override_settings
from rest_framework.test import APIClient

from apps.core.errores import Mensaje

RUTAS_DE_PRUEBA = "apps.core.tests.vistas_de_prueba"


@override_settings(ROOT_URLCONF=RUTAS_DE_PRUEBA)
class ManejadorDeErroresTests(SimpleTestCase):
    def setUp(self):
        self.cliente = APIClient()

    def obtener(self, tipo):
        return self.cliente.get(f"/prueba/error/{tipo}/")

    def assertError(self, respuesta, estado, cuerpo):
        self.assertEqual(respuesta.status_code, estado)
        self.assertEqual(respuesta["Content-Type"], "application/json")
        self.assertEqual(respuesta.json(), cuerpo)

    # ----- Excepciones de negocio -----

    def test_conflicto_responde_409_con_su_mensaje_por_defecto(self):
        self.assertError(
            self.obtener("conflicto"),
            409,
            {"mensaje": "La operación no se puede realizar.", "codigo": "CONFLICTO"},
        )

    def test_conflicto_con_mensaje_propio(self):
        self.assertError(
            self.obtener("conflicto-con-mensaje"),
            409,
            {"mensaje": "Elimina primero sus equipos.", "codigo": "CONFLICTO"},
        )

    def test_transicion_invalida_es_un_conflicto(self):
        self.assertError(
            self.obtener("transicion"),
            409,
            {
                "mensaje": "La orden no puede pasar a ese estado desde su estado actual.",
                "codigo": "CONFLICTO",
            },
        )

    def test_sin_permiso_de_negocio_responde_403(self):
        self.assertError(
            self.obtener("sin-permiso-de-negocio"),
            403,
            {"mensaje": Mensaje.SIN_PERMISO, "codigo": "SIN_PERMISO"},
        )

    # ----- Validación -----

    def test_validacion_de_drf_aplana_un_mensaje_por_campo_en_camel_case(self):
        respuesta = self.cliente.post(
            "/prueba/validacion/",
            {"numeroSerie": "AB", "telefono": "123", "precio": "no"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 400)
        cuerpo = respuesta.json()
        self.assertEqual(cuerpo["mensaje"], "Revisa los campos marcados.")
        self.assertEqual(cuerpo["codigo"], "VALIDACION")
        self.assertEqual(set(cuerpo["errores"]), {"numeroSerie", "telefono", "precio"})
        self.assertEqual(cuerpo["errores"]["telefono"], "Diez dígitos.")
        for mensaje in cuerpo["errores"].values():
            self.assertIsInstance(mensaje, str)

    def test_campo_obligatorio_faltante(self):
        respuesta = self.cliente.post("/prueba/validacion/", {}, format="json")
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(
            set(respuesta.json()["errores"]), {"numeroSerie", "telefono", "precio"}
        )

    def test_error_que_no_es_de_un_campo_va_en_general(self):
        respuesta = self.cliente.post(
            "/prueba/validacion/",
            {"numeroSerie": "REPETIDO", "telefono": "4181234567", "precio": "10.00"},
            format="json",
        )
        self.assertError(
            respuesta,
            400,
            {
                "mensaje": "Revisa los campos marcados.",
                "codigo": "VALIDACION",
                "errores": {"general": "El equipo ya existe."},
            },
        )

    def test_validacion_de_django_se_traduce_igual(self):
        self.assertError(
            self.obtener("validacion-django"),
            400,
            {
                "mensaje": "Revisa los campos marcados.",
                "codigo": "VALIDACION",
                "errores": {
                    "numeroSerie": "Ya existe un equipo con ese número de serie."
                },
            },
        )

    def test_validacion_de_django_sin_campo_va_en_general(self):
        self.assertError(
            self.obtener("validacion-django-general"),
            400,
            {
                "mensaje": "Revisa los campos marcados.",
                "codigo": "VALIDACION",
                "errores": {"general": "No se puede guardar."},
            },
        )

    def test_json_mal_formado_responde_400_de_validacion(self):
        respuesta = self.cliente.post(
            "/prueba/validacion/", "{no es json", content_type="application/json"
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(respuesta.json()["codigo"], "VALIDACION")
        self.assertIn("general", respuesta.json()["errores"])

    # ----- Sesión y permisos -----

    def test_no_autenticado_responde_401_y_no_403(self):
        self.assertError(
            self.obtener("no-autenticado"),
            401,
            {"mensaje": Mensaje.SESION_EXPIRADA, "codigo": "SESION_EXPIRADA"},
        )

    def test_vista_con_sesion_sin_usuario_responde_401(self):
        self.assertError(
            self.cliente.get("/prueba/sesion/"),
            401,
            {"mensaje": Mensaje.SESION_EXPIRADA, "codigo": "SESION_EXPIRADA"},
        )

    def test_autenticacion_fallida_responde_credenciales_invalidas(self):
        self.assertError(
            self.obtener("autenticacion-fallida"),
            401,
            {
                "mensaje": "Usuario o contraseña incorrectos.",
                "codigo": "CREDENCIALES_INVALIDAS",
            },
        )

    def test_permiso_denegado_responde_sin_permiso(self):
        cuerpo = {"mensaje": Mensaje.SIN_PERMISO, "codigo": "SIN_PERMISO"}
        self.assertError(self.obtener("permiso-denegado"), 403, cuerpo)
        self.assertError(self.obtener("permiso-denegado-django"), 403, cuerpo)

    # ----- CSRF: código propio, distinto de SIN_PERMISO -----

    def test_fallo_csrf_de_drf_responde_token_seguridad_invalido(self):
        cuerpo = {
            "mensaje": "Tu sesión de seguridad caducó. Recarga la página.",
            "codigo": "TOKEN_SEGURIDAD_INVALIDO",
        }
        self.assertError(self.obtener("csrf"), 403, cuerpo)
        cliente = APIClient(enforce_csrf_checks=True)
        self.assertError(
            cliente.post("/prueba/csrf-drf/", {}, format="json"), 403, cuerpo
        )

    def test_fallo_csrf_en_vista_protegida_a_mano_responde_igual(self):
        cliente = APIClient(enforce_csrf_checks=True)
        self.assertError(
            cliente.post("/prueba/csrf-manual/", {}, format="json"),
            403,
            {
                "mensaje": "Tu sesión de seguridad caducó. Recarga la página.",
                "codigo": "TOKEN_SEGURIDAD_INVALIDO",
            },
        )

    def test_con_token_csrf_valido_la_vista_protegida_responde(self):
        cliente = APIClient(enforce_csrf_checks=True)
        token = "a" * 32
        cliente.cookies["csrftoken"] = token
        respuesta = cliente.post(
            "/prueba/csrf-manual/", {}, format="json", HTTP_X_CSRFTOKEN=token
        )
        self.assertEqual(respuesta.status_code, 200)

    # ----- No encontrado, throttling y protocolo -----

    def test_no_encontrado(self):
        cuerpo = {"mensaje": Mensaje.NO_ENCONTRADO, "codigo": "NO_ENCONTRADO"}
        self.assertError(self.obtener("no-encontrado"), 404, cuerpo)
        self.assertError(self.obtener("http404"), 404, cuerpo)

    def test_ruta_inexistente_tambien_responde_con_el_formato_unico(self):
        self.assertError(
            self.cliente.get("/api/no-existe/"),
            404,
            {"mensaje": Mensaje.NO_ENCONTRADO, "codigo": "NO_ENCONTRADO"},
        )

    def test_demasiadas_solicitudes_lleva_reintentar_en(self):
        respuesta = self.obtener("demasiadas")
        self.assertError(
            respuesta,
            429,
            {
                "mensaje": Mensaje.DEMASIADAS_SOLICITUDES,
                "codigo": "DEMASIADAS_SOLICITUDES",
                "reintentarEn": 42,
            },
        )
        self.assertEqual(respuesta["Retry-After"], "42")

    def test_metodo_no_permitido_conserva_su_codigo_http(self):
        self.assertError(
            self.obtener("metodo"),
            405,
            {"mensaje": Mensaje.METODO_NO_PERMITIDO, "codigo": "DESCONOCIDO"},
        )

    # ----- Error inesperado -----

    def test_error_inesperado_responde_500_generico_y_queda_en_el_registro(self):
        with self.assertLogs("apps.core.errores", level="ERROR") as registro:
            respuesta = self.obtener("inesperado")
        self.assertError(
            respuesta,
            500,
            {"mensaje": Mensaje.DESCONOCIDO, "codigo": "DESCONOCIDO"},
        )
        self.assertNotIn("detalle interno", respuesta.content.decode())
        self.assertIn(
            "detalle interno que nunca debe salir", "\n".join(registro.output)
        )

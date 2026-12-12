"""Endpoints de clientes (documento técnico, sección 10; contratos 5.2)."""

from datetime import timedelta

from django.utils import timezone
from rest_framework.test import APITestCase

from apps.clientes.models import Cliente
from apps.clientes.services import (
    MENSAJE_CLIENTE_CON_CUENTA,
    MENSAJE_CLIENTE_CON_EQUIPOS,
)
from apps.clientes.tests.fabricas import crear_cliente, crear_equipo
from apps.cuentas.tests.fabricas import (
    crear_administrador,
    crear_cliente_usuario,
    crear_recepcionista,
    crear_tecnico,
)
from apps.ordenes.models import Estado
from apps.ordenes.tests.fabricas import crear_orden

URL = "/api/clientes/"


def url_de(cliente_o_id, sufijo=""):
    identificador = getattr(cliente_o_id, "pk", cliente_o_id)
    return f"{URL}{identificador}/{sufijo}"


DATOS_VALIDOS = {
    "nombreCompleto": "María López Hernández",
    "telefono": "4181234567",
    "correo": "maria@correo.com",
    "direccion": "Calle Hidalgo 12, Centro",
}


class BaseClientes(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.recepcionista = crear_recepcionista()
        cls.administrador = crear_administrador()
        cls.tecnico = crear_tecnico()
        cls.usuario_cliente = crear_cliente_usuario()

    def entrar(self, usuario):
        self.client.force_authenticate(usuario)


class ListadoClientesTests(BaseClientes):
    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        ahora = timezone.now()
        cls.beatriz = crear_cliente(
            nombre_completo="Beatriz Ramos",
            telefono="4180000002",
            correo="beatriz@correo.com",
            fecha_registro=ahora - timedelta(days=3),
        )
        cls.alberto = crear_cliente(
            nombre_completo="Alberto Díaz",
            telefono="4180000001",
            fecha_registro=ahora - timedelta(days=1),
            con_cuenta=True,
        )
        cls.carla = crear_cliente(
            nombre_completo="Carla Núñez",
            telefono="5550000003",
            fecha_registro=ahora - timedelta(days=2),
        )
        crear_equipo(cls.beatriz)
        crear_equipo(cls.beatriz)

    def setUp(self):
        self.entrar(self.recepcionista)

    def nombres(self, respuesta):
        return [item["nombreCompleto"] for item in respuesta.json()["items"]]

    def test_lista_paginada_con_orden_por_nombre_por_defecto(self):
        respuesta = self.client.get(URL)
        self.assertEqual(respuesta.status_code, 200)
        cuerpo = respuesta.json()
        self.assertEqual(set(cuerpo), {"items", "total", "pagina", "porPagina"})
        self.assertEqual(cuerpo["total"], 3)
        self.assertEqual(cuerpo["pagina"], 1)
        self.assertEqual(cuerpo["porPagina"], 20)
        self.assertEqual(
            self.nombres(respuesta), ["Alberto Díaz", "Beatriz Ramos", "Carla Núñez"]
        )

    def test_forma_de_cada_cliente_con_campos_calculados(self):
        respuesta = self.client.get(URL, {"q": "Beatriz"})
        cliente = respuesta.json()["items"][0]
        self.assertEqual(
            set(cliente),
            {
                "id",
                "nombreCompleto",
                "telefono",
                "correo",
                "direccion",
                "fechaRegistro",
                "numeroEquipos",
                "tieneCuenta",
            },
        )
        self.assertEqual(cliente["numeroEquipos"], 2)
        self.assertFalse(cliente["tieneCuenta"])
        alberto = self.client.get(URL, {"q": "Alberto"}).json()["items"][0]
        self.assertTrue(alberto["tieneCuenta"])
        self.assertEqual(alberto["numeroEquipos"], 0)

    def test_sin_correo_sale_null(self):
        carla = self.client.get(URL, {"q": "Carla"}).json()["items"][0]
        self.assertIsNone(carla["correo"])
        self.assertEqual(carla["direccion"], "")

    def test_busqueda_en_nombre_telefono_y_correo(self):
        self.assertEqual(
            self.nombres(self.client.get(URL, {"q": "núñez"})), ["Carla Núñez"]
        )
        self.assertEqual(
            self.nombres(self.client.get(URL, {"q": "555000"})), ["Carla Núñez"]
        )
        self.assertEqual(
            self.nombres(self.client.get(URL, {"q": "BEATRIZ@CORREO"})),
            ["Beatriz Ramos"],
        )
        self.assertEqual(self.client.get(URL, {"q": "nadie"}).json()["total"], 0)

    def test_busqueda_de_mas_de_100_caracteres_es_400(self):
        respuesta = self.client.get(URL, {"q": "a" * 101})
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("q", respuesta.json()["errores"])

    def test_orden_por_fecha_de_registro_y_descendente(self):
        self.assertEqual(
            self.nombres(self.client.get(URL, {"orden": "fechaRegistro"})),
            ["Beatriz Ramos", "Carla Núñez", "Alberto Díaz"],
        )
        self.assertEqual(
            self.nombres(self.client.get(URL, {"orden": "-fechaRegistro"})),
            ["Alberto Díaz", "Carla Núñez", "Beatriz Ramos"],
        )
        self.assertEqual(
            self.nombres(self.client.get(URL, {"orden": "-nombreCompleto"})),
            ["Carla Núñez", "Beatriz Ramos", "Alberto Díaz"],
        )

    def test_orden_desconocido_es_400(self):
        respuesta = self.client.get(URL, {"orden": "telefono"})
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(respuesta.json()["codigo"], "VALIDACION")
        self.assertIn("orden", respuesta.json()["errores"])

    def test_paginacion(self):
        respuesta = self.client.get(URL, {"porPagina": 2, "pagina": 2})
        cuerpo = respuesta.json()
        self.assertEqual(cuerpo["total"], 3)
        self.assertEqual(cuerpo["pagina"], 2)
        self.assertEqual(cuerpo["porPagina"], 2)
        self.assertEqual(self.nombres(respuesta), ["Carla Núñez"])

    def test_pagina_inexistente_es_404(self):
        respuesta = self.client.get(URL, {"pagina": 9})
        self.assertEqual(respuesta.status_code, 404)
        self.assertEqual(respuesta.json()["codigo"], "NO_ENCONTRADO")

    def test_nunca_mas_de_100_por_pagina(self):
        Cliente.objects.bulk_create(
            Cliente(nombre_completo=f"Masivo {numero}", telefono="4189999999")
            for numero in range(105)
        )
        cuerpo = self.client.get(URL, {"porPagina": 500}).json()
        self.assertEqual(cuerpo["porPagina"], 100)
        self.assertEqual(len(cuerpo["items"]), 100)

    def test_listado_sin_una_consulta_por_fila(self):
        for _ in range(5):
            crear_equipo(crear_cliente(con_cuenta=True))
        # Grupos del usuario, conteo y página: no crece con las filas.
        with self.assertNumQueries(3):
            self.client.get(URL)


class DetalleClienteTests(BaseClientes):
    def test_detalle(self):
        self.entrar(self.administrador)
        cliente = crear_cliente(nombre_completo="Dora Ruiz")
        respuesta = self.client.get(url_de(cliente))
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["nombreCompleto"], "Dora Ruiz")
        self.assertEqual(respuesta.json()["numeroEquipos"], 0)

    def test_inexistente_es_404(self):
        self.entrar(self.recepcionista)
        respuesta = self.client.get(url_de(999999))
        self.assertEqual(respuesta.status_code, 404)
        self.assertEqual(respuesta.json()["codigo"], "NO_ENCONTRADO")


class AltaClienteTests(BaseClientes):
    def setUp(self):
        self.entrar(self.recepcionista)

    def test_crea_cliente(self):
        respuesta = self.client.post(URL, DATOS_VALIDOS, format="json")
        self.assertEqual(respuesta.status_code, 201)
        cuerpo = respuesta.json()
        self.assertEqual(cuerpo["nombreCompleto"], "María López Hernández")
        self.assertEqual(cuerpo["numeroEquipos"], 0)
        self.assertFalse(cuerpo["tieneCuenta"])
        self.assertTrue(Cliente.objects.filter(pk=cuerpo["id"]).exists())

    def test_correo_es_opcional_y_vacio_queda_null(self):
        for correo in (None, ""):
            datos = {**DATOS_VALIDOS, "correo": correo}
            respuesta = self.client.post(URL, datos, format="json")
            self.assertEqual(respuesta.status_code, 201, respuesta.json())
            self.assertIsNone(respuesta.json()["correo"])
        datos = {k: v for k, v in DATOS_VALIDOS.items() if k != "correo"}
        respuesta = self.client.post(URL, datos, format="json")
        self.assertEqual(respuesta.status_code, 201)
        self.assertIsNone(Cliente.objects.get(pk=respuesta.json()["id"]).correo)

    def test_correo_se_guarda_en_minusculas(self):
        datos = {**DATOS_VALIDOS, "correo": "Maria@Correo.COM"}
        respuesta = self.client.post(URL, datos, format="json")
        self.assertEqual(respuesta.json()["correo"], "maria@correo.com")

    def test_correo_repetido_es_400_sin_distinguir_mayusculas(self):
        crear_cliente(correo="maria@correo.com")
        datos = {**DATOS_VALIDOS, "correo": "MARIA@correo.com"}
        respuesta = self.client.post(URL, datos, format="json")
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(
            respuesta.json()["errores"],
            {"correo": "Ya existe un cliente con ese correo."},
        )

    def test_errores_por_campo_con_clave_en_camel_case(self):
        casos = [
            ({"nombreCompleto": "Al"}, "nombreCompleto"),
            ({"nombreCompleto": "A" * 121}, "nombreCompleto"),
            ({"nombreCompleto": "María 2"}, "nombreCompleto"),
            ({"telefono": "418123456"}, "telefono"),
            ({"telefono": "41812345678"}, "telefono"),
            ({"telefono": "418-123-45"}, "telefono"),
            ({"telefono": ""}, "telefono"),
            ({"correo": "no-es-correo"}, "correo"),
            ({"direccion": "x" * 251}, "direccion"),
        ]
        for cambio, campo in casos:
            with self.subTest(cambio=cambio):
                respuesta = self.client.post(
                    URL, {**DATOS_VALIDOS, **cambio}, format="json"
                )
                self.assertEqual(respuesta.status_code, 400)
                cuerpo = respuesta.json()
                self.assertEqual(cuerpo["codigo"], "VALIDACION")
                self.assertEqual(list(cuerpo["errores"]), [campo])
                self.assertIsInstance(cuerpo["errores"][campo], str)

    def test_mensaje_del_telefono(self):
        respuesta = self.client.post(
            URL, {**DATOS_VALIDOS, "telefono": "12345"}, format="json"
        )
        self.assertEqual(
            respuesta.json()["errores"]["telefono"], "Teléfono debe tener 10 dígitos."
        )

    def test_telefono_solo_acepta_digitos_ascii(self):
        # QA-11: ``\d`` aceptaba dígitos de otros alfabetos.
        for telefono in ("٤١٨١٢٣٤٥٦٧", "４１８１２３４５６７", "४१८१२३४५६७"):
            with self.subTest(telefono=telefono):
                respuesta = self.client.post(
                    URL, {**DATOS_VALIDOS, "telefono": telefono}, format="json"
                )
                self.assertEqual(respuesta.status_code, 400)
                self.assertEqual(
                    respuesta.json()["errores"],
                    {"telefono": "Teléfono debe tener 10 dígitos."},
                )
        self.assertFalse(Cliente.objects.exists())

    def test_obligatorios(self):
        respuesta = self.client.post(URL, {}, format="json")
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(
            set(respuesta.json()["errores"]), {"nombreCompleto", "telefono"}
        )

    def test_campos_de_solo_lectura_se_ignoran(self):
        datos = {
            **DATOS_VALIDOS,
            "id": 777,
            "fechaRegistro": "2020-01-01T00:00:00-06:00",
            "numeroEquipos": 9,
            "tieneCuenta": True,
            "usuario": self.usuario_cliente.pk,
        }
        respuesta = self.client.post(URL, datos, format="json")
        self.assertEqual(respuesta.status_code, 201)
        cliente = Cliente.objects.get(pk=respuesta.json()["id"])
        self.assertNotEqual(cliente.pk, 777)
        self.assertIsNone(cliente.usuario)
        self.assertEqual(cliente.fecha_registro.year, timezone.now().year)


class EdicionClienteTests(BaseClientes):
    def setUp(self):
        self.entrar(self.recepcionista)
        self.cliente = crear_cliente(
            nombre_completo="Elena Soto", correo="elena@correo.com"
        )

    def test_patch_cambia_solo_lo_enviado(self):
        respuesta = self.client.patch(
            url_de(self.cliente), {"telefono": "4187654321"}, format="json"
        )
        self.assertEqual(respuesta.status_code, 200)
        self.cliente.refresh_from_db()
        self.assertEqual(self.cliente.telefono, "4187654321")
        self.assertEqual(self.cliente.nombre_completo, "Elena Soto")

    def test_put_reemplaza(self):
        respuesta = self.client.put(url_de(self.cliente), DATOS_VALIDOS, format="json")
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["nombreCompleto"], "María López Hernández")

    def test_put_incompleto_es_400(self):
        respuesta = self.client.put(
            url_de(self.cliente), {"telefono": "4187654321"}, format="json"
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("nombreCompleto", respuesta.json()["errores"])

    def test_conserva_su_propio_correo(self):
        respuesta = self.client.patch(
            url_de(self.cliente), {"correo": "ELENA@correo.com"}, format="json"
        )
        self.assertEqual(respuesta.status_code, 200)

    def test_correo_de_otro_cliente_es_400(self):
        crear_cliente(correo="otro@correo.com")
        respuesta = self.client.patch(
            url_de(self.cliente), {"correo": "otro@correo.com"}, format="json"
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("correo", respuesta.json()["errores"])

    def test_quitar_correo(self):
        respuesta = self.client.patch(
            url_de(self.cliente), {"correo": None}, format="json"
        )
        self.assertEqual(respuesta.status_code, 200)
        self.cliente.refresh_from_db()
        self.assertIsNone(self.cliente.correo)

    def test_editar_inexistente_es_404(self):
        respuesta = self.client.patch(
            url_de(999999), {"telefono": "4180000000"}, format="json"
        )
        self.assertEqual(respuesta.status_code, 404)


class BorradoClienteTests(BaseClientes):
    def setUp(self):
        self.entrar(self.administrador)

    def test_sin_equipos_se_elimina(self):
        cliente = crear_cliente()
        respuesta = self.client.delete(url_de(cliente))
        self.assertEqual(respuesta.status_code, 204)
        self.assertEqual(respuesta.content, b"")
        self.assertFalse(Cliente.objects.filter(pk=cliente.pk).exists())

    def test_con_equipos_sin_ordenes_es_409(self):
        cliente = crear_cliente()
        crear_equipo(cliente)
        respuesta = self.client.delete(url_de(cliente))
        self.assertEqual(respuesta.status_code, 409)
        self.assertEqual(
            respuesta.json(),
            {"mensaje": MENSAJE_CLIENTE_CON_EQUIPOS, "codigo": "CONFLICTO"},
        )
        self.assertIn("Elimina primero sus equipos", respuesta.json()["mensaje"])
        self.assertTrue(Cliente.objects.filter(pk=cliente.pk).exists())

    def test_con_ordenes_es_409(self):
        orden = crear_orden()
        cliente = orden.equipo.cliente
        respuesta = self.client.delete(url_de(cliente))
        self.assertEqual(respuesta.status_code, 409)
        self.assertTrue(Cliente.objects.filter(pk=cliente.pk).exists())

    def test_con_cuenta_activa_del_portal_es_409(self):
        cliente = crear_cliente(con_cuenta=True)
        respuesta = self.client.delete(url_de(cliente))
        self.assertEqual(respuesta.status_code, 409)
        self.assertEqual(
            respuesta.json(),
            {"mensaje": MENSAJE_CLIENTE_CON_CUENTA, "codigo": "CONFLICTO"},
        )
        self.assertIn("Desactiva primero su cuenta", respuesta.json()["mensaje"])
        self.assertTrue(Cliente.objects.filter(pk=cliente.pk).exists())
        cliente.usuario.refresh_from_db()
        self.assertTrue(cliente.usuario.is_active)

    def test_con_cuenta_desactivada_se_elimina_y_la_cuenta_se_conserva(self):
        usuario = crear_cliente_usuario(is_active=False)
        cliente = crear_cliente(usuario=usuario)
        respuesta = self.client.delete(url_de(cliente))
        self.assertEqual(respuesta.status_code, 204)
        self.assertFalse(Cliente.objects.filter(pk=cliente.pk).exists())
        # Los usuarios no se borran (sección 6.3).
        self.assertTrue(type(usuario).objects.filter(pk=usuario.pk).exists())

    def test_con_equipos_y_cuenta_activa_pide_primero_los_equipos(self):
        cliente = crear_cliente(con_cuenta=True)
        crear_equipo(cliente)
        respuesta = self.client.delete(url_de(cliente))
        self.assertEqual(respuesta.status_code, 409)
        self.assertEqual(respuesta.json()["mensaje"], MENSAJE_CLIENTE_CON_EQUIPOS)

    def test_inexistente_es_404(self):
        self.assertEqual(self.client.delete(url_de(999999)).status_code, 404)


class PermisosClientesTests(BaseClientes):
    """Cada acción con un rol sin permiso responde 403; sin sesión, 401."""

    def setUp(self):
        self.cliente = crear_cliente()

    def peticiones(self):
        return {
            "list": lambda: self.client.get(URL),
            "retrieve": lambda: self.client.get(url_de(self.cliente)),
            "create": lambda: self.client.post(URL, DATOS_VALIDOS, format="json"),
            "update": lambda: self.client.put(
                url_de(self.cliente), DATOS_VALIDOS, format="json"
            ),
            "partial_update": lambda: self.client.patch(
                url_de(self.cliente), {"telefono": "4180000000"}, format="json"
            ),
            "destroy": lambda: self.client.delete(url_de(self.cliente)),
            "ordenes": lambda: self.client.get(url_de(self.cliente, "ordenes/")),
        }

    def test_tecnico_y_cliente_no_tienen_ningun_permiso(self):
        for usuario in (self.tecnico, self.usuario_cliente):
            self.entrar(usuario)
            for accion, peticion in self.peticiones().items():
                with self.subTest(rol=usuario.username, accion=accion):
                    respuesta = peticion()
                    self.assertEqual(respuesta.status_code, 403)
                    self.assertEqual(respuesta.json()["codigo"], "SIN_PERMISO")
        self.assertTrue(Cliente.objects.filter(pk=self.cliente.pk).exists())

    def test_recepcionista_no_elimina(self):
        self.entrar(self.recepcionista)
        respuesta = self.client.delete(url_de(self.cliente))
        self.assertEqual(respuesta.status_code, 403)
        self.assertEqual(respuesta.json()["codigo"], "SIN_PERMISO")
        self.assertTrue(Cliente.objects.filter(pk=self.cliente.pk).exists())

    def test_sin_sesion_es_401(self):
        for accion, peticion in self.peticiones().items():
            with self.subTest(accion=accion):
                respuesta = peticion()
                self.assertEqual(respuesta.status_code, 401)
                self.assertEqual(respuesta.json()["codigo"], "SESION_EXPIRADA")

    def test_usuario_inactivo_es_403(self):
        inactivo = crear_recepcionista(is_active=False)
        self.entrar(inactivo)
        self.assertEqual(self.client.get(URL).status_code, 403)


class HistorialClienteTests(BaseClientes):
    def test_ordenes_del_cliente_paginadas_mas_reciente_primero(self):
        self.entrar(self.recepcionista)
        cliente = crear_cliente()
        equipo_a = crear_equipo(cliente)
        equipo_b = crear_equipo(cliente)
        ahora = timezone.now()
        vieja = crear_orden(equipo=equipo_a, fecha_recepcion=ahora - timedelta(days=9))
        nueva = crear_orden(
            Estado.DIAGNOSTICO,
            equipo=equipo_b,
            fecha_recepcion=ahora - timedelta(days=2),
        )
        crear_orden()  # de otro cliente
        respuesta = self.client.get(url_de(cliente, "ordenes/"))
        self.assertEqual(respuesta.status_code, 200)
        cuerpo = respuesta.json()
        self.assertEqual(cuerpo["total"], 2)
        self.assertEqual(
            [o["folio"] for o in cuerpo["items"]], [nueva.folio, vieja.folio]
        )
        self.assertEqual(
            set(cuerpo["items"][0]),
            {
                "folio",
                "estado",
                "estadoEtiqueta",
                "prioridad",
                "cliente",
                "equipo",
                "tecnico",
                "fechaRecepcion",
                "fechaEntregaEstimada",
            },
        )
        self.assertEqual(cuerpo["items"][0]["cliente"]["id"], cliente.pk)

    def test_cliente_sin_ordenes(self):
        self.entrar(self.administrador)
        cuerpo = self.client.get(url_de(crear_cliente(), "ordenes/")).json()
        self.assertEqual(cuerpo["items"], [])
        self.assertEqual(cuerpo["total"], 0)

    def test_cliente_inexistente_es_404(self):
        self.entrar(self.recepcionista)
        respuesta = self.client.get(url_de(999999, "ordenes/"))
        self.assertEqual(respuesta.status_code, 404)

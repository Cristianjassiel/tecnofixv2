"""Endpoints de equipos (documento técnico, sección 10; contratos 5.2)."""

from datetime import timedelta

from django.utils import timezone
from rest_framework.test import APITestCase

from apps.clientes.models import Equipo
from apps.clientes.services import (
    MENSAJE_EQUIPO_CON_ORDENES,
    MENSAJE_EQUIPO_CON_ORDENES_CAMBIA_CLIENTE,
    MENSAJE_SERIE_REPETIDA,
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

URL = "/api/equipos/"


def url_de(equipo_o_id, sufijo=""):
    identificador = getattr(equipo_o_id, "pk", equipo_o_id)
    return f"{URL}{identificador}/{sufijo}"


class BaseEquipos(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.recepcionista = crear_recepcionista()
        cls.administrador = crear_administrador()
        cls.tecnico = crear_tecnico()
        cls.usuario_cliente = crear_cliente_usuario()
        cls.dueno = crear_cliente(nombre_completo="Fernanda Gil")

    def entrar(self, usuario):
        self.client.force_authenticate(usuario)

    def datos_validos(self, **cambios):
        return {
            "cliente": self.dueno.pk,
            "tipo": "celular",
            "marca": "Samsung",
            "modelo": "Galaxy A54",
            "numeroSerie": "r58t90-abcde",
            "color": "Negro",
            **cambios,
        }


class ListadoEquiposTests(BaseEquipos):
    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        cls.otro = crear_cliente(nombre_completo="Gustavo Mena")
        cls.samsung = crear_equipo(
            cls.dueno, marca="Samsung", modelo="Galaxy S21", numero_serie="SAM-0001"
        )
        cls.apple = crear_equipo(
            cls.otro,
            tipo="tablet",
            marca="Apple",
            modelo="iPad Air",
            numero_serie="APL-0002",
        )
        cls.lenovo = crear_equipo(
            cls.dueno,
            tipo="laptop",
            marca="Lenovo",
            modelo="ThinkPad",
            numero_serie="LNV-0003",
        )
        crear_orden(equipo=cls.samsung)
        crear_orden(Estado.DIAGNOSTICO, equipo=cls.samsung)

    def setUp(self):
        self.entrar(self.recepcionista)

    def marcas(self, respuesta):
        return [item["marca"] for item in respuesta.json()["items"]]

    def test_lista_paginada_por_marca_por_defecto(self):
        respuesta = self.client.get(URL)
        self.assertEqual(respuesta.status_code, 200)
        cuerpo = respuesta.json()
        self.assertEqual(set(cuerpo), {"items", "total", "pagina", "porPagina"})
        self.assertEqual(cuerpo["total"], 3)
        self.assertEqual(self.marcas(respuesta), ["Apple", "Lenovo", "Samsung"])

    def test_orden_descendente(self):
        respuesta = self.client.get(URL, {"orden": "-marca"})
        self.assertEqual(self.marcas(respuesta), ["Samsung", "Lenovo", "Apple"])

    def test_orden_desconocido_es_400(self):
        respuesta = self.client.get(URL, {"orden": "modelo"})
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("orden", respuesta.json()["errores"])

    def test_forma_de_cada_equipo(self):
        equipo = self.client.get(URL, {"q": "SAM-0001"}).json()["items"][0]
        self.assertEqual(
            set(equipo),
            {
                "id",
                "cliente",
                "tipo",
                "marca",
                "modelo",
                "numeroSerie",
                "color",
                "numeroOrdenes",
            },
        )
        self.assertEqual(
            equipo["cliente"], {"id": self.dueno.pk, "nombreCompleto": "Fernanda Gil"}
        )
        self.assertEqual(equipo["numeroOrdenes"], 2)

    def test_busqueda_en_marca_modelo_y_serie(self):
        self.assertEqual(self.marcas(self.client.get(URL, {"q": "lenovo"})), ["Lenovo"])
        self.assertEqual(self.marcas(self.client.get(URL, {"q": "ipad"})), ["Apple"])
        self.assertEqual(self.marcas(self.client.get(URL, {"q": "lnv-00"})), ["Lenovo"])

    def test_filtros_cliente_y_tipo(self):
        self.assertEqual(
            self.marcas(self.client.get(URL, {"cliente": self.dueno.pk})),
            ["Lenovo", "Samsung"],
        )
        self.assertEqual(
            self.marcas(self.client.get(URL, {"tipo": "tablet"})), ["Apple"]
        )
        self.assertEqual(
            self.marcas(
                self.client.get(URL, {"cliente": self.dueno.pk, "tipo": "laptop"})
            ),
            ["Lenovo"],
        )

    def test_filtro_invalido_es_400(self):
        respuesta = self.client.get(URL, {"tipo": "consola"})
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("tipo", respuesta.json()["errores"])

    def test_paginacion(self):
        cuerpo = self.client.get(URL, {"porPagina": 1, "pagina": 3}).json()
        self.assertEqual(cuerpo["pagina"], 3)
        self.assertEqual([item["marca"] for item in cuerpo["items"]], ["Samsung"])
        self.assertEqual(
            self.client.get(URL, {"pagina": 4, "porPagina": 1}).status_code, 404
        )

    def test_tecnico_puede_ver_equipos(self):
        self.entrar(self.tecnico)
        self.assertEqual(self.client.get(URL).status_code, 200)
        self.assertEqual(self.client.get(url_de(self.apple)).status_code, 200)

    def test_listado_sin_una_consulta_por_fila(self):
        for _ in range(5):
            crear_equipo()
        with self.assertNumQueries(3):
            self.client.get(URL)


class AltaEquipoTests(BaseEquipos):
    def setUp(self):
        self.entrar(self.recepcionista)

    def test_crea_equipo_con_serie_en_mayusculas(self):
        respuesta = self.client.post(URL, self.datos_validos(), format="json")
        self.assertEqual(respuesta.status_code, 201)
        cuerpo = respuesta.json()
        self.assertEqual(cuerpo["numeroSerie"], "R58T90-ABCDE")
        self.assertEqual(cuerpo["cliente"]["id"], self.dueno.pk)
        self.assertEqual(cuerpo["numeroOrdenes"], 0)
        self.assertEqual(
            Equipo.objects.get(pk=cuerpo["id"]).numero_serie, "R58T90-ABCDE"
        )

    def test_color_opcional(self):
        datos = self.datos_validos()
        del datos["color"]
        respuesta = self.client.post(URL, datos, format="json")
        self.assertEqual(respuesta.status_code, 201)
        self.assertEqual(respuesta.json()["color"], "")

    def test_serie_repetida_en_el_mismo_cliente_es_400_con_mensaje_claro(self):
        crear_equipo(self.dueno, numero_serie="R58T90-ABCDE")
        respuesta = self.client.post(URL, self.datos_validos(), format="json")
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(
            respuesta.json(),
            {
                "mensaje": "Revisa los campos marcados.",
                "codigo": "VALIDACION",
                "errores": {"numeroSerie": MENSAJE_SERIE_REPETIDA},
            },
        )

    def test_errores_por_campo_con_clave_en_camel_case(self):
        casos = [
            ({"cliente": 999999}, "cliente"),
            ({"cliente": "abc"}, "cliente"),
            ({"tipo": "consola"}, "tipo"),
            ({"marca": "S"}, "marca"),
            ({"marca": "S" * 51}, "marca"),
            ({"modelo": ""}, "modelo"),
            ({"modelo": "M" * 81}, "modelo"),
            ({"numeroSerie": "AB1"}, "numeroSerie"),
            ({"numeroSerie": "A" * 61}, "numeroSerie"),
            ({"numeroSerie": "R58 T90"}, "numeroSerie"),
            ({"numeroSerie": "R58_T90"}, "numeroSerie"),
            ({"color": "C" * 31}, "color"),
        ]
        for cambio, campo in casos:
            with self.subTest(cambio=cambio):
                respuesta = self.client.post(
                    URL, self.datos_validos(**cambio), format="json"
                )
                self.assertEqual(respuesta.status_code, 400)
                cuerpo = respuesta.json()
                self.assertEqual(cuerpo["codigo"], "VALIDACION")
                self.assertEqual(list(cuerpo["errores"]), [campo])

    def test_mensajes_de_cliente_y_serie(self):
        respuesta = self.client.post(
            URL, self.datos_validos(cliente=999999), format="json"
        )
        self.assertEqual(
            respuesta.json()["errores"]["cliente"], "Selecciona un cliente registrado."
        )
        respuesta = self.client.post(
            URL, self.datos_validos(numeroSerie="R58 T90"), format="json"
        )
        self.assertEqual(
            respuesta.json()["errores"]["numeroSerie"],
            "Usa solo letras, dígitos y guiones.",
        )

    def test_obligatorios(self):
        respuesta = self.client.post(URL, {}, format="json")
        self.assertEqual(
            set(respuesta.json()["errores"]),
            {"cliente", "tipo", "marca", "modelo", "numeroSerie"},
        )

    def test_campos_de_solo_lectura_se_ignoran(self):
        datos = self.datos_validos(id=777, numeroOrdenes=5)
        respuesta = self.client.post(URL, datos, format="json")
        self.assertEqual(respuesta.status_code, 201)
        self.assertNotEqual(respuesta.json()["id"], 777)
        self.assertEqual(respuesta.json()["numeroOrdenes"], 0)


class EdicionEquipoTests(BaseEquipos):
    def setUp(self):
        self.entrar(self.recepcionista)
        self.equipo = crear_equipo(self.dueno, numero_serie="EDI-0001")

    def test_patch(self):
        respuesta = self.client.patch(
            url_de(self.equipo),
            {"color": "Azul", "numeroSerie": "edi-0002"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["numeroSerie"], "EDI-0002")
        self.equipo.refresh_from_db()
        self.assertEqual(self.equipo.color, "Azul")

    def test_put_puede_cambiar_de_cliente(self):
        otro = crear_cliente()
        respuesta = self.client.put(
            url_de(self.equipo), self.datos_validos(cliente=otro.pk), format="json"
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["cliente"]["id"], otro.pk)

    def test_conserva_su_propia_serie(self):
        respuesta = self.client.patch(
            url_de(self.equipo), {"numeroSerie": "edi-0001"}, format="json"
        )
        self.assertEqual(respuesta.status_code, 200)

    def test_serie_de_otro_equipo_del_mismo_cliente_es_400(self):
        crear_equipo(self.dueno, numero_serie="OTRO-0001")
        respuesta = self.client.patch(
            url_de(self.equipo), {"numeroSerie": "otro-0001"}, format="json"
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(
            respuesta.json()["errores"], {"numeroSerie": MENSAJE_SERIE_REPETIDA}
        )

    def test_cambiar_a_un_cliente_que_ya_tiene_esa_serie_es_400(self):
        # Sin órdenes sí cambia de cliente, pero la serie se revisa contra el nuevo.
        otro = crear_cliente()
        crear_equipo(otro, numero_serie="NUEVA-0001")
        peticiones = {
            "patch": lambda: self.client.patch(
                url_de(self.equipo),
                {"cliente": otro.pk, "numeroSerie": "nueva-0001"},
                format="json",
            ),
            "put": lambda: self.client.put(
                url_de(self.equipo),
                self.datos_validos(cliente=otro.pk, numeroSerie="nueva-0001"),
                format="json",
            ),
        }
        for metodo, peticion in peticiones.items():
            with self.subTest(metodo=metodo):
                respuesta = peticion()
                self.assertEqual(respuesta.status_code, 400)
                self.assertEqual(
                    respuesta.json()["errores"],
                    {"numeroSerie": MENSAJE_SERIE_REPETIDA},
                )
                self.equipo.refresh_from_db()
                self.assertEqual(self.equipo.cliente_id, self.dueno.pk)
                self.assertEqual(self.equipo.numero_serie, "EDI-0001")

    def test_con_ordenes_no_cambia_de_cliente_es_409_y_nada_cambia(self):
        # QA-14: el cliente nuevo vería las órdenes y fotos del anterior.
        crear_orden(Estado.ENTREGADO, equipo=self.equipo)
        otro = crear_cliente()
        peticiones = {
            "put": lambda: self.client.put(
                url_de(self.equipo),
                self.datos_validos(
                    cliente=otro.pk, numeroSerie="EDI-0009", color="Rojo"
                ),
                format="json",
            ),
            "patch": lambda: self.client.patch(
                url_de(self.equipo),
                {"cliente": otro.pk, "color": "Rojo"},
                format="json",
            ),
        }
        for metodo, peticion in peticiones.items():
            with self.subTest(metodo=metodo):
                respuesta = peticion()
                self.assertEqual(respuesta.status_code, 409)
                self.assertEqual(
                    respuesta.json(),
                    {
                        "mensaje": MENSAJE_EQUIPO_CON_ORDENES_CAMBIA_CLIENTE,
                        "codigo": "CONFLICTO",
                    },
                )
                self.equipo.refresh_from_db()
                self.assertEqual(self.equipo.cliente_id, self.dueno.pk)
                self.assertEqual(self.equipo.numero_serie, "EDI-0001")
                self.assertNotEqual(self.equipo.color, "Rojo")

    def test_con_ordenes_y_el_mismo_cliente_se_permite(self):
        crear_orden(equipo=self.equipo)
        respuesta = self.client.put(
            url_de(self.equipo),
            self.datos_validos(cliente=self.dueno.pk, color="Verde"),
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["cliente"]["id"], self.dueno.pk)
        respuesta = self.client.patch(
            url_de(self.equipo),
            {"cliente": self.dueno.pk, "color": "Azul"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200)
        self.equipo.refresh_from_db()
        self.assertEqual(self.equipo.color, "Azul")

    def test_con_ordenes_se_editan_los_demas_campos(self):
        crear_orden(equipo=self.equipo)
        respuesta = self.client.patch(
            url_de(self.equipo), {"modelo": "Galaxy S23"}, format="json"
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["modelo"], "Galaxy S23")

    def test_sin_ordenes_patch_puede_cambiar_de_cliente(self):
        otro = crear_cliente()
        respuesta = self.client.patch(
            url_de(self.equipo), {"cliente": otro.pk}, format="json"
        )
        self.assertEqual(respuesta.status_code, 200)
        self.equipo.refresh_from_db()
        self.assertEqual(self.equipo.cliente_id, otro.pk)

    def test_put_incompleto_es_400(self):
        respuesta = self.client.put(
            url_de(self.equipo), {"color": "Rojo"}, format="json"
        )
        self.assertEqual(respuesta.status_code, 400)

    def test_inexistente_es_404(self):
        respuesta = self.client.patch(url_de(999999), {"color": "Rojo"}, format="json")
        self.assertEqual(respuesta.status_code, 404)


class BorradoEquipoTests(BaseEquipos):
    def setUp(self):
        self.entrar(self.administrador)

    def test_sin_ordenes_se_elimina(self):
        equipo = crear_equipo()
        respuesta = self.client.delete(url_de(equipo))
        self.assertEqual(respuesta.status_code, 204)
        self.assertFalse(Equipo.objects.filter(pk=equipo.pk).exists())

    def test_con_ordenes_es_409(self):
        orden = crear_orden(Estado.ENTREGADO)
        respuesta = self.client.delete(url_de(orden.equipo))
        self.assertEqual(respuesta.status_code, 409)
        self.assertEqual(
            respuesta.json(),
            {"mensaje": MENSAJE_EQUIPO_CON_ORDENES, "codigo": "CONFLICTO"},
        )
        self.assertTrue(Equipo.objects.filter(pk=orden.equipo.pk).exists())

    def test_borrar_los_equipos_libera_al_cliente(self):
        cliente = crear_cliente()
        equipo = crear_equipo(cliente)
        self.assertEqual(
            self.client.delete(f"/api/clientes/{cliente.pk}/").status_code, 409
        )
        self.assertEqual(self.client.delete(url_de(equipo)).status_code, 204)
        self.assertEqual(
            self.client.delete(f"/api/clientes/{cliente.pk}/").status_code, 204
        )

    def test_inexistente_es_404(self):
        self.assertEqual(self.client.delete(url_de(999999)).status_code, 404)


class PermisosEquiposTests(BaseEquipos):
    def setUp(self):
        self.equipo = crear_equipo(self.dueno)

    def peticiones(self):
        return {
            "list": lambda: self.client.get(URL),
            "retrieve": lambda: self.client.get(url_de(self.equipo)),
            "create": lambda: self.client.post(
                URL, self.datos_validos(numeroSerie="NUEVO-001"), format="json"
            ),
            "update": lambda: self.client.put(
                url_de(self.equipo), self.datos_validos(), format="json"
            ),
            "partial_update": lambda: self.client.patch(
                url_de(self.equipo), {"color": "Rojo"}, format="json"
            ),
            "destroy": lambda: self.client.delete(url_de(self.equipo)),
            "ordenes": lambda: self.client.get(url_de(self.equipo, "ordenes/")),
        }

    def afirmar_403(self, respuesta):
        self.assertEqual(respuesta.status_code, 403)
        self.assertEqual(respuesta.json()["codigo"], "SIN_PERMISO")

    def test_cliente_no_tiene_ningun_permiso(self):
        self.entrar(self.usuario_cliente)
        for accion, peticion in self.peticiones().items():
            with self.subTest(accion=accion):
                self.afirmar_403(peticion())

    def test_tecnico_solo_ve(self):
        self.entrar(self.tecnico)
        for accion in ("create", "update", "partial_update", "destroy"):
            with self.subTest(accion=accion):
                self.afirmar_403(self.peticiones()[accion]())
        self.assertTrue(Equipo.objects.filter(pk=self.equipo.pk).exists())

    def test_recepcionista_no_elimina(self):
        self.entrar(self.recepcionista)
        self.afirmar_403(self.client.delete(url_de(self.equipo)))

    def test_sin_sesion_es_401(self):
        for accion, peticion in self.peticiones().items():
            with self.subTest(accion=accion):
                self.assertEqual(peticion().status_code, 401)


class HistorialEquipoTests(BaseEquipos):
    def setUp(self):
        self.equipo = crear_equipo(self.dueno)
        ahora = timezone.now()
        self.tecnico_otro = crear_tecnico()
        self.vieja = crear_orden(
            Estado.ENTREGADO,
            equipo=self.equipo,
            tecnico=self.tecnico,
            fecha_recepcion=ahora - timedelta(days=40),
        )
        self.nueva = crear_orden(
            Estado.DIAGNOSTICO,
            equipo=self.equipo,
            tecnico=self.tecnico_otro,
            fecha_recepcion=ahora - timedelta(days=2),
        )
        crear_orden()  # de otro equipo

    def folios(self, respuesta):
        return [orden["folio"] for orden in respuesta.json()["items"]]

    def test_recepcion_ve_todas_mas_reciente_primero(self):
        self.entrar(self.recepcionista)
        respuesta = self.client.get(url_de(self.equipo, "ordenes/"))
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["total"], 2)
        self.assertEqual(self.folios(respuesta), [self.nueva.folio, self.vieja.folio])
        self.assertEqual(respuesta.json()["items"][0]["equipo"]["id"], self.equipo.pk)

    def test_tecnico_solo_ve_las_asignadas(self):
        # El historial parte de ordenes_visibles(): el técnico solo ve las suyas.
        self.entrar(self.tecnico)
        respuesta = self.client.get(url_de(self.equipo, "ordenes/"))
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(self.folios(respuesta), [self.vieja.folio])

    def test_equipo_inexistente_es_404(self):
        self.entrar(self.administrador)
        self.assertEqual(self.client.get(url_de(999999, "ordenes/")).status_code, 404)

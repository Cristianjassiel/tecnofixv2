"""Forma única de los errores (sección 5.4) ante peticiones normales y abusivas."""

import json
from unittest import mock

from django.db import DatabaseError

from apps.catalogo.tests.fabricas import crear_servicio
from apps.cuentas.tests.fabricas import crear_recepcionista
from apps.ordenes.models import Estado

from .contrato import fallas_de_forma
from .utilidades import PETICIONES, PruebaTransversal, archivo_de_imagen, navegador


class FormaDeLosErroresTests(PruebaTransversal):
    def revisar(self, respuesta, estado):
        self.assertEqual(respuesta.status_code, estado, respuesta.content[:200])
        self.assertEqual(fallas_de_forma(respuesta), [])

    def test_de_cada_codigo(self):
        admin = navegador(self.administrador)
        cerrada = self.orden(Estado.ENTREGADO)
        casos = (
            (admin.post("/api/clientes/", {}, format="json"), 400),
            (navegador().get("/api/ordenes/"), 401),
            (navegador(self.tecnico).get("/api/usuarios/"), 403),
            (admin.get("/api/ordenes/999999/"), 404),
            (admin.get("/api/nada/"), 404),
            (admin.delete("/api/ordenes/"), 405),
            (admin.get("/api/ordenes/", HTTP_ACCEPT="text/html"), 406),
            (
                admin.patch(f"/api/ordenes/{cerrada.folio}/", {}, format="json"),
                409,
            ),
            (
                admin.generic(
                    "POST", "/api/clientes/", "<a/>", content_type="text/xml"
                ),
                415,
            ),
        )
        for respuesta, estado in casos:
            with self.subTest(estado=estado):
                self.revisar(respuesta, estado)

    def test_un_error_inesperado_no_cuenta_detalles(self):
        with mock.patch(
            "apps.ordenes.selectors.ordenes_visibles",
            side_effect=DatabaseError("tabla secreta en 10.0.0.5"),
        ):
            respuesta = navegador(self.administrador).get("/api/ordenes/")
        self.revisar(respuesta, 500)
        self.assertNotIn(b"secreta", respuesta.content)
        self.assertNotIn(b"Traceback", respuesta.content)

    def test_todas_las_escrituras_con_cuerpos_absurdos(self):
        cuerpos = (
            "[]",
            "null",
            "5",
            '"x"',
            "{",
            "",
            '{"a":' * 3,
            '{"id":1e999}',
            "NaN",
        )
        for (metodo, ruta), preparar in PETICIONES.items():
            if metodo not in ("post", "put", "patch") or ruta.endswith(
                ("logout/", "/activar/", "/desactivar/", "/aprobar/")
            ):
                continue
            usuario = self.tecnico if "ordenes/{folio}" in ruta else self.administrador
            for cuerpo in cuerpos:
                with self.subTest(ruta=ruta, metodo=metodo, cuerpo=cuerpo):
                    respuesta = navegador(usuario, comparar=False).generic(
                        metodo.upper(),
                        preparar(self)[0],
                        cuerpo,
                        content_type="application/json",
                    )
                    self.assertLess(respuesta.status_code, 500)
                    if respuesta.status_code >= 400:
                        self.assertEqual(fallas_de_forma(respuesta), [])

    def test_los_filtros_con_valores_absurdos(self):
        listas = (
            "ordenes",
            "clientes",
            "equipos",
            "servicios",
            "usuarios",
            "auditoria",
            "bitacora",
            "tecnicos",
            "dashboard/resumen",
        )
        parametros = [
            "q",
            "folio",
            "cliente",
            "serie",
            "estado",
            "tecnico",
            "prioridad",
            "desde",
            "hasta",
            "vencidas",
            "orden",
            "pagina",
            "porPagina",
            "usuario",
            "accion",
            "rol",
            "activo",
            "tipo",
            "tipoEquipo",
            "periodo",
        ]
        valores = (
            "%00",
            "9" * 400,
            "-1",
            "1e60",
            "NaN",
            "9999-12-31",
            "'%22;--",
            "%25",
        )
        sesion = navegador(self.administrador, comparar=False)
        for lista in listas:
            for parametro in parametros:
                for valor in valores:
                    with self.subTest(lista=lista, parametro=parametro, valor=valor):
                        respuesta = sesion.get(f"/api/{lista}/?{parametro}={valor}")
                        self.assertIn(respuesta.status_code, (200, 400, 404))
                        if respuesta.status_code != 200:
                            self.assertEqual(fallas_de_forma(respuesta), [])

    def test_un_metodo_que_la_ruta_no_atiende(self):
        """405 con sesión, sin importar el rol; 401 sin ella; 403 si la acción
        existe y falta el permiso (5.4 y 20)."""
        ruta = f"/api/usuarios/{self.tecnico.pk}/"
        for usuario in self.por_rol.values():
            with self.subTest(usuario=usuario.username):
                self.assertError(navegador(usuario).delete(ruta), 405, "DESCONOCIDO")
        self.assertError(navegador().delete(ruta), 401, "SESION_EXPIRADA")
        self.assertError(navegador(self.tecnico).get(ruta), 403, "SIN_PERMISO")
        self.assertError(navegador().get("/api/auth/login/"), 405, "DESCONOCIDO")

    def test_textos_que_rompen_la_base(self):
        sesion = navegador(self.administrador)
        for texto in ("Ana\x00", "'; DROP TABLE x;--", "A" * 100_000):
            respuesta = sesion.post(
                "/api/clientes/",
                {"nombreCompleto": texto, "telefono": "4181234567"},
                format="json",
            )
            with self.subTest(texto=texto[:20]):
                self.revisar(respuesta, 400)

    def test_los_montos_no_aceptan_valores_raros(self):
        for valor in (-1, 100001, "NaN", "Infinity", "1e400", 0.001, True, [], "mil"):
            with self.subTest(valor=valor):
                respuesta = navegador(self.administrador).post(
                    "/api/servicios/",
                    {
                        "nombre": "Servicio",
                        "tipoEquipo": "celular",
                        "precioRefaccion": valor,
                        "precioManoObra": 1,
                    },
                    format="json",
                )
                self.revisar(respuesta, 400)


class DefectosDeFormaTests(PruebaTransversal):
    """Peticiones mal armadas: error del cliente (4xx), nunca 500 (5.2 y 5.4)."""

    def menor_de_500(self, respuesta):
        self.assertLess(respuesta.status_code, 500, respuesta.content[:200])

    def test_qa06_reportes_con_la_ultima_fecha_posible(self):
        sesion = navegador(self.administrador, comparar=False)
        for reporte in (
            "ingresos",
            "ordenes-por-tecnico",
            "tiempo-promedio",
            "fallas-frecuentes",
        ):
            for consulta, estado in (
                ("desde=9999-12-31&hasta=9999-12-31", 400),
                ("hasta=9999-12-31", 400),
                ("desde=9999-12-31", 400),
                ("desde=9999-12-31&hasta=9999-12-31&formato=pdf", 400),
                ("desde=9999-12-30&hasta=9999-12-30", 200),
                ("desde=0001-01-01&hasta=0001-01-01", 200),
            ):
                with self.subTest(reporte=reporte, consulta=consulta):
                    respuesta = sesion.get(f"/api/reportes/{reporte}/?{consulta}")
                    self.assertEqual(respuesta.status_code, estado)

    def test_qa07_json_muy_anidado(self):
        self.menor_de_500(
            navegador(comparar=False).generic(
                "POST",
                "/api/auth/login/",
                "[" * 100_000,
                content_type="application/json",
            )
        )

    def test_qa07_codificacion_desconocida(self):
        self.menor_de_500(
            navegador(comparar=False).generic(
                "POST",
                "/api/auth/login/",
                json.dumps({"usuario": "abc", "contrasena": "x"}),
                content_type="application/json; charset=hex",
            )
        )

    def test_qa07_formulario_con_demasiados_campos(self):
        self.menor_de_500(self.subir({f"campo{n}": "1" for n in range(1500)}))

    def test_qa07_formulario_con_un_campo_enorme(self):
        self.menor_de_500(
            self.subir({"momento": "x" * 3_000_000, "imagen": archivo_de_imagen()})
        )

    def test_qa07_formulario_con_demasiados_archivos(self):
        self.menor_de_500(
            self.subir({f"archivo{n}": archivo_de_imagen() for n in range(150)})
        )

    def subir(self, datos):
        folio = self.orden().folio
        return navegador(self.tecnico, comparar=False).post(
            f"/api/ordenes/{folio}/evidencias/", datos, format="multipart"
        )

    def test_qa11_el_telefono_son_diez_digitos(self):
        """QA-11: «10 dígitos» no incluye dígitos de otros alfabetos."""
        sesion = navegador(self.administrador)
        for metodo, ruta in (
            ("post", "/api/clientes/"),
            ("post", "/api/usuarios/"),
            ("patch", f"/api/clientes/{self.cliente.pk}/"),
            ("patch", f"/api/usuarios/{self.tecnico.pk}/"),
        ):
            for telefono in (
                "٤١٨١٢٣٤٥٦٧",
                "４１８１２３４５６７",
                "418123456",
                "418 1234567",
            ):
                with self.subTest(metodo=metodo, ruta=ruta, telefono=telefono):
                    respuesta = getattr(sesion, metodo)(
                        ruta, {"telefono": telefono}, format="json"
                    )
                    self.assertError(respuesta, 400, "VALIDACION")
                    self.assertIn("telefono", respuesta.json()["errores"])

    def test_qa12_los_errores_estan_en_espanol(self):
        respuesta = navegador(self.recepcionista).generic(
            "POST", "/api/clientes/", "null", content_type="application/json"
        )
        self.assertError(respuesta, 400, "VALIDACION")
        self.assertNotIn("No data provided", respuesta.content.decode())

    def test_qa17_un_caracter_invalido_se_explica_en_espanol(self):
        """QA-17: los mensajes están en español (5.4)."""
        respuesta = navegador(self.recepcionista).generic(
            "POST",
            "/api/clientes/",
            '{"nombreCompleto": "Ana Paz", "telefono": "4181234567", '
            '"direccion": "Calle \\ud800"}',
            content_type="application/json",
        )
        self.assertError(respuesta, 400, "VALIDACION")
        self.assertEqual(list(respuesta.json()["errores"]), ["direccion"])
        self.assertNotIn("Surrogate characters", respuesta.content.decode())

    def revisar_el_filtro_activo(self, ruta):
        """Filtra con true, 1, false y 0; cualquier otro valor da 400."""
        sesion = navegador(self.administrador)
        for valor, activo in (
            ("true", True),
            ("1", True),
            ("false", False),
            ("0", False),
        ):
            with self.subTest(ruta=ruta, activo=valor):
                respuesta = sesion.get(ruta, {"activo": valor})
                self.assertEqual(respuesta.status_code, 200)
                self.assertEqual(
                    {fila["activo"] for fila in respuesta.json()["items"]}, {activo}
                )
        for valor in ("x", "True", "FALSE", "2", "null", "si"):
            with self.subTest(ruta=ruta, activo=valor):
                respuesta = sesion.get(ruta, {"activo": valor})
                self.assertError(respuesta, 400, "VALIDACION")
                self.assertEqual(list(respuesta.json()["errores"]), ["activo"])

    def test_qa15_activo_no_valido_en_servicios(self):
        """QA-15: un filtro no válido responde 400 (contratos.md, 5.3)."""
        crear_servicio()
        crear_servicio(activo=False)
        self.revisar_el_filtro_activo("/api/servicios/")

    def test_qa15_activo_no_valido_en_usuarios(self):
        """QA-15: un filtro no válido responde 400 (contratos.md, 5.1)."""
        crear_recepcionista(is_active=False)
        self.revisar_el_filtro_activo("/api/usuarios/")

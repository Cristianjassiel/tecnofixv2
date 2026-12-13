"""El contrato publicado dice lo que el backend hace (secciones 5.3, 11.2 y 15.7).

Además de estas pruebas, **toda** la suite compara cada respuesta con
``openapi.yaml`` mediante ``ClienteDeContrato``.
"""

import io
import re
import tempfile
from datetime import timedelta
from pathlib import Path

from django.core.management import call_command
from django.db import connection
from django.test import SimpleTestCase
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from openpyxl import load_workbook

from apps.catalogo.tests.fabricas import crear_accesorio, crear_servicio
from apps.core.tests.fabricas import crear_registro_auditoria
from apps.cuentas.tests.fabricas import crear_tecnico
from apps.ordenes.models import Estado
from apps.ordenes.tests.fabricas import (
    crear_calificacion,
    crear_evidencia,
    crear_orden_de_garantia,
)

from .contrato import RUTA_DEL_CONTRATO, operaciones
from .utilidades import PruebaTransversal, navegador

REPORTES = ("ingresos", "ordenes-por-tecnico", "tiempo-promedio", "fallas-frecuentes")
EXCEL = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


class ContratoPublicadoTests(SimpleTestCase):
    def test_regenerarlo_da_el_mismo_archivo(self):
        with tempfile.TemporaryDirectory() as carpeta:
            nuevo = Path(carpeta) / "openapi.yaml"
            call_command(
                "spectacular", file=str(nuevo), validate=True, fail_on_warn=True
            )
            self.assertEqual(
                nuevo.read_text(encoding="utf-8"),
                RUTA_DEL_CONTRATO.read_text(encoding="utf-8"),
            )

    def test_qa10_los_listados_declaran_el_404(self):
        """QA-10: pedir una página que no existe responde 404 (contratos.md, 1)."""
        faltan = [
            ruta
            for (metodo, ruta), definicion in operaciones().items()
            if metodo == "get"
            and "pagina" in {p["name"] for p in definicion.get("parameters", ())}
            and "404" not in definicion["responses"]
        ]
        self.assertEqual(faltan, [])


class RespuestasRealesTests(PruebaTransversal):
    """Con datos de todos los estados, lo que sale cumple el contrato."""

    def setUp(self):
        super().setUp()
        servicio = crear_servicio()
        self.ordenes = [
            self.orden(
                estado,
                servicio=servicio,
                accesorios=[crear_accesorio()],
                otros_accesorios="Funda",
            )
            for estado in Estado
        ]
        entregada = next(o for o in self.ordenes if o.estado == Estado.ENTREGADO)
        crear_calificacion(entregada, comentario="Muy bien")
        crear_evidencia(entregada)
        self.ordenes.append(crear_orden_de_garantia(entregada, tecnico=self.tecnico))
        self.ordenes.append(self.orden(Estado.DEVUELTO, sin_reparacion=True))
        self.ordenes.append(self.orden(Estado.RECIBIDO, prioridad="urgente"))
        crear_registro_auditoria()

    def test_lecturas_de_cada_rol(self):
        for usuario in self.por_rol.values():
            sesion = navegador(usuario)
            rutas = [
                "/api/ordenes/",
                "/api/ordenes/?porPagina=3&pagina=2&orden=-folio",
                "/api/clientes/",
                "/api/equipos/",
                "/api/servicios/",
                "/api/accesorios/",
                "/api/tecnicos/",
                "/api/usuarios/",
                "/api/auditoria/",
                "/api/bitacora/",
                "/api/auth/me/",
                f"/api/clientes/{self.cliente.pk}/",
                f"/api/clientes/{self.cliente.pk}/ordenes/",
                f"/api/usuarios/{usuario.pk}/",
                *(
                    f"/api/dashboard/resumen/?periodo={p}"
                    for p in ("7d", "30d", "mes", "anio")
                ),
                *(f"/api/reportes/{reporte}/" for reporte in REPORTES),
            ]
            for orden in self.ordenes:
                base = f"/api/ordenes/{orden.folio}/"
                rutas += [base, f"{base}historial/", f"{base}evidencias/"]
                rutas += [
                    f"/api/equipos/{orden.equipo_id}/",
                    f"/api/equipos/{orden.equipo_id}/ordenes/",
                ]
            for ruta in rutas:
                with self.subTest(rol=usuario.username, ruta=ruta):
                    self.assertIn(sesion.get(ruta).status_code, (200, 400, 403, 404))

    def test_descargas(self):
        sesion = navegador(self.administrador)
        for reporte in REPORTES:
            for formato, tipo, firma in (
                ("xlsx", EXCEL, b"PK"),
                ("pdf", "application/pdf", b"%PDF"),
            ):
                with self.subTest(reporte=reporte, formato=formato):
                    respuesta = sesion.get(
                        f"/api/reportes/{reporte}/?formato={formato}"
                    )
                    self.assertEqual(respuesta.status_code, 200)
                    self.assertEqual(respuesta.headers["Content-Type"], tipo)
                    self.assertTrue(respuesta.content.startswith(firma))
                    self.assertRegex(
                        respuesta.headers["Content-Disposition"],
                        rf'^attachment; filename="tecnofix-{reporte}-[\d-]+\.{formato}"$',
                    )

    def test_qa09_pedir_el_archivo_con_su_tipo(self):
        """QA-09: el contrato ofrece pdf y xlsx; pedirlos con ``Accept`` funciona."""
        sesion = navegador(self.administrador, comparar=False)
        for formato, tipo in (("pdf", "application/pdf"), ("xlsx", EXCEL)):
            with self.subTest(formato=formato):
                respuesta = sesion.get(
                    f"/api/reportes/ingresos/?formato={formato}", HTTP_ACCEPT=tipo
                )
                self.assertEqual(respuesta.status_code, 200, respuesta.content[:200])

    def test_qa16_el_accept_no_cambia_un_reporte_en_json(self):
        """QA-16: el formato lo decide solo ``formato`` (11.2 y 20)."""
        sesion = navegador(self.administrador)
        for reporte in REPORTES:
            ruta = f"/api/reportes/{reporte}/"
            esperado = sesion.get(ruta).json()
            for consulta in ("", "?formato=json"):
                for accept in ("application/pdf", EXCEL, "text/html"):
                    with self.subTest(ruta=ruta + consulta, accept=accept):
                        respuesta = sesion.get(ruta + consulta, HTTP_ACCEPT=accept)
                        self.assertEqual(respuesta.status_code, 200)
                        self.assertEqual(
                            respuesta.headers["Content-Type"], "application/json"
                        )
                        self.assertEqual(respuesta.json(), esperado)

    def test_las_exportaciones_no_ejecutan_formulas_ni_etiquetas(self):
        for nombre in ("=1+1", "+1", "-1", "@SUM(1)", "<b>&</para>"):
            tecnico = crear_tecnico(first_name=nombre, last_name="")
            self.orden(Estado.ARREGLANDO, tecnico=tecnico)
        sesion = navegador(self.administrador)
        pdf = sesion.get("/api/reportes/ordenes-por-tecnico/?formato=pdf")
        self.assertEqual(pdf.status_code, 200)
        xlsx = sesion.get("/api/reportes/ordenes-por-tecnico/?formato=xlsx")
        celdas = [
            celda
            for hoja in load_workbook(io.BytesIO(xlsx.content))
            for fila in hoja.iter_rows()
            for celda in fila
        ]
        self.assertFalse([c.value for c in celdas if c.data_type == "f"])
        textos = [c.value for c in celdas if isinstance(c.value, str)]
        self.assertFalse([t for t in textos if t.startswith(("=", "+", "-", "@"))])
        self.assertIn("'=1+1", textos)


class ResumenTests(PruebaTransversal):
    """Indicadores por rol (11.1) y los que nunca llevan ``variacion``."""

    INDICADORES = {  # noqa: RUF012
        "administrador": {
            "ordenesAbiertas",
            "ingresos",
            "tiempoPromedio",
            "calificacionPromedio",
            "cotizacionesPendientes",
        },
        "recepcionista": {
            "listasParaEntregar",
            "cotizacionesPendientes",
            "fechaVencida",
            "recibidasHoy",
            "cobradoHoy",
        },
        "tecnico": {
            "misAbiertas",
            "misUrgentes",
            "porDiagnosticar",
            "enReparacion",
            "terminadasEnPeriodo",
        },
    }
    EXISTENCIAS = {  # noqa: RUF012
        "ordenesAbiertas",
        "cotizacionesPendientes",
        "listasParaEntregar",
        "fechaVencida",
        "misAbiertas",
        "misUrgentes",
        "porDiagnosticar",
        "enReparacion",
    }

    def indicadores(self, rol, periodo):
        datos = (
            navegador(self.por_rol[rol])
            .get(f"/api/dashboard/resumen/?periodo={periodo}")
            .json()
        )
        return {i["id"]: i for i in datos["indicadores"]}

    def test_los_que_cuentan_existencias_no_llevan_variacion(self):
        for dias in (0, 10, 40, 400):
            for estado in Estado:
                self.orden(
                    estado,
                    prioridad="urgente",
                    fecha_recepcion=timezone.now() - timedelta(days=dias),
                )
        con_variacion = set()
        for rol, esperados in self.INDICADORES.items():
            for periodo in ("7d", "30d", "mes", "anio"):
                with self.subTest(rol=rol, periodo=periodo):
                    datos = self.indicadores(rol, periodo)
                    self.assertEqual(set(datos), esperados)
                    for nombre in esperados & self.EXISTENCIAS:
                        self.assertGreater(datos[nombre]["valor"], 0, nombre)
                        self.assertIsNone(datos[nombre]["variacion"], nombre)
                    con_variacion |= {
                        n for n, i in datos.items() if i["variacion"] is not None
                    }
        # Control: los datos sí dan para calcular variaciones.
        self.assertIn("ingresos", con_variacion)

    def test_un_promedio_sin_datos_es_nulo_y_no_cero(self):
        datos = self.indicadores("administrador", "mes")
        self.assertIsNone(datos["tiempoPromedio"]["valor"])
        self.assertIsNone(datos["calificacionPromedio"]["valor"])
        self.assertEqual(datos["ingresos"]["valor"], 0)


class PaginacionTests(PruebaTransversal):
    def recorrer(self, ruta, por_pagina=5):
        sesion, vistos, pagina = navegador(self.administrador), [], 1
        while True:
            signo = "&" if "?" in ruta else "?"
            datos = sesion.get(
                f"{ruta}{signo}porPagina={por_pagina}&pagina={pagina}"
            ).json()
            vistos += [item.get("folio", item.get("id")) for item in datos["items"]]
            if pagina * por_pagina >= datos["total"]:
                return vistos
            pagina += 1

    def revisar(self, ruta):
        vistos = self.recorrer(ruta)
        self.assertEqual(
            len(set(vistos)),
            len(vistos),
            f"{ruta}: {len(vistos)} renglones, {len(set(vistos))} distintos",
        )

    def test_recorrer_las_paginas_muestra_todo_una_vez(self):
        equipo = self.orden().equipo
        for numero in range(30):
            self.orden(
                equipo=equipo, prioridad="urgente" if numero % 3 == 0 else "normal"
            )
            crear_servicio(nombre="Igual", precio_mano_obra=1)
            crear_tecnico(first_name="Igual", last_name="Igual")
        for ruta in (
            "/api/ordenes/",
            "/api/ordenes/?orden=folio",
            "/api/servicios/",
            "/api/servicios/?orden=nombre",
            "/api/usuarios/?orden=nombre",
            "/api/usuarios/?orden=rol",
            "/api/tecnicos/",
            "/api/bitacora/",
        ):
            with self.subTest(ruta=ruta):
                self.revisar(ruta)

    def test_qa08_el_orden_por_prioridad_o_fecha_no_repite_ni_salta(self):
        equipo = self.orden().equipo
        for numero in range(56):
            self.orden(
                equipo=equipo, prioridad="urgente" if numero % 3 == 0 else "normal"
            )
        for orden in ("prioridad", "-prioridad", "fechaEntregaEstimada"):
            with self.subTest(orden=orden):
                self.revisar(f"/api/ordenes/?orden={orden}")

    def test_todo_listado_desempata_por_una_llave_unica(self):
        """5.3: sin desempate, PostgreSQL puede repetir o saltar filas. Se lee el
        SQL de cada listado con cada ``orden`` que ofrece el contrato."""
        orden = self.orden(Estado.ENTREGADO)
        crear_evidencia(orden)
        crear_servicio()
        crear_registro_auditoria()
        valores = {
            "/api/clientes/{id}/ordenes/": self.cliente.pk,
            "/api/equipos/{id}/ordenes/": orden.equipo_id,
        }
        sesion, revisados = navegador(self.administrador), 0
        for (metodo, ruta), definicion in operaciones().items():
            parametros = {p["name"]: p for p in definicion.get("parameters", ())}
            if metodo != "get" or "pagina" not in parametros:
                continue
            opciones = [""]
            if "orden" in parametros:
                esquema = parametros["orden"]["schema"]
                opciones += esquema.get("items", esquema).get("enum", [])
                self.assertGreater(len(opciones), 1, ruta)
            url = ruta.format(id=valores.get(ruta), folio=orden.folio)
            for opcion in opciones:
                with self.subTest(ruta=ruta, orden=opcion):
                    with CaptureQueriesContext(connection) as consultas:
                        respuesta = sesion.get(url, {"orden": opcion} if opcion else {})
                    self.assertEqual(respuesta.status_code, 200, respuesta.content)
                    paginadas = [
                        c["sql"]
                        for c in consultas
                        if re.search(r" ORDER BY .* LIMIT \d+$", c["sql"])
                    ]
                    self.assertEqual(len(paginadas), 1, paginadas)
                    ultimo = paginadas[0].rsplit(" ORDER BY ", 1)[1]
                    ultimo = ultimo.split(" LIMIT ")[0].split(", ")[-1]
                    self.assertRegex(ultimo, r'("id"|"folio") (ASC|DESC)$')
                    revisados += 1
        self.assertGreater(revisados, 20)

    def test_el_maximo_por_pagina_es_cien(self):
        datos = navegador(self.administrador).get("/api/ordenes/?porPagina=5000").json()
        self.assertEqual(datos["porPagina"], 100)

"""Exportación a Excel y PDF (sección 11.2): descarga, escape de textos
peligrosos y evento ``reporte_exportado``."""

import base64
import io
import re
import zlib
from datetime import date, timedelta

from django.utils import timezone
from openpyxl import load_workbook
from rest_framework.test import APITestCase

from apps.core.models import AccionAuditoria, RegistroAuditoria
from apps.cuentas.tests.fabricas import crear_administrador, crear_tecnico
from apps.ordenes.models import Estado
from apps.ordenes.tests.fabricas import crear_orden
from apps.reportes import exportar, services

REPORTES = ("ordenes-por-tecnico", "tiempo-promedio", "ingresos", "fallas-frecuentes")
TIPOS = {
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "pdf": "application/pdf",
}
ACCEPTS = (
    TIPOS["pdf"],
    TIPOS["xlsx"],
    "text/html",
    "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
)
FORMULA = '=HYPERLINK("http://example.com","clic")'
ETIQUETA = "<b>Luis</b>"


def textos_de_pdf(contenido):
    """El texto que pinta el PDF: une los textos de cada operador ``Tj`` de sus
    flujos (ASCII85 y Flate, como los escribe ReportLab). ReportLab parte una
    línea en varios ``Tj``; unidos, ``<b>Luis</b>`` se lee tal cual si salió
    como texto y no como negritas."""
    completo = contenido.startswith(b"%PDF-") and contenido.rstrip().endswith(b"%%EOF")
    assert completo, "No es un PDF completo."
    flujos = re.findall(
        rb"/Filter \[ /ASCII85Decode /FlateDecode \].*?stream\r?\n(.*?)endstream",
        contenido,
        re.DOTALL,
    )
    assert flujos, "El PDF no tiene flujos de contenido."
    contenido_de_paginas = b"\n".join(
        zlib.decompress(base64.a85decode(flujo.strip().removesuffix(b"~>")))
        for flujo in flujos
    )
    return b"".join(re.findall(rb"\(((?:\\.|[^\\)])*)\) Tj", contenido_de_paginas))


def celdas_de_texto(libro):
    return [
        celda
        for hoja in libro.worksheets
        for fila in hoja.iter_rows()
        for celda in fila
        if isinstance(celda.value, str)
    ]


class ExportacionTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.administrador = crear_administrador()
        cls.formula = crear_tecnico(first_name=FORMULA, last_name="Prueba")
        cls.etiqueta = crear_tecnico(first_name=ETIQUETA, last_name="Prueba")
        crear_orden(Estado.ENTREGADO, tecnico=cls.formula, intervalo=timedelta(hours=2))
        crear_orden(
            Estado.ENTREGADO, tecnico=cls.etiqueta, intervalo=timedelta(hours=2)
        )
        crear_orden(Estado.DEVUELTO, tecnico=cls.etiqueta, intervalo=timedelta(hours=2))
        crear_orden(Estado.DIAGNOSTICO, tecnico=cls.etiqueta)

    def setUp(self):
        self.client.force_authenticate(self.administrador)

    def descargar(self, reporte, formato, **parametros):
        return self.client.get(
            f"/api/reportes/{reporte}/", {"formato": formato, **parametros}
        )

    def test_cada_reporte_se_descarga_en_excel_y_pdf_y_abre_sin_errores(self):
        hoy = timezone.localdate()
        for reporte in REPORTES:
            for formato in ("xlsx", "pdf"):
                with self.subTest(reporte=reporte, formato=formato):
                    respuesta = self.descargar(reporte, formato)
                    self.assertEqual(respuesta.status_code, 200)
                    self.assertEqual(respuesta["Content-Type"], TIPOS[formato])
                    self.assertEqual(
                        respuesta["Content-Disposition"],
                        f'attachment; filename="tecnofix-{reporte}-{hoy:%Y-%m}.{formato}"',
                    )
                    if formato == "xlsx":
                        libro = load_workbook(io.BytesIO(respuesta.content))
                        self.assertEqual(libro.sheetnames, ["Reporte"])
                        self.assertIn(
                            services.TITULOS[reporte], libro.active["A1"].value
                        )
                    else:
                        textos = textos_de_pdf(respuesta.content)
                        self.assertIn(b"TecnoFix Dolores", textos)

    def test_cada_exportacion_deja_un_evento_reporte_exportado(self):
        desde = date(2026, 11, 3)
        hasta = date(2026, 12, 2)
        for reporte in REPORTES:
            for formato in ("xlsx", "pdf"):
                with self.subTest(reporte=reporte, formato=formato):
                    antes = RegistroAuditoria.objects.count()
                    respuesta = self.descargar(
                        reporte,
                        formato,
                        desde=desde.isoformat(),
                        hasta=hasta.isoformat(),
                    )
                    self.assertEqual(respuesta.status_code, 200)
                    self.assertEqual(RegistroAuditoria.objects.count(), antes + 1)
                    evento = RegistroAuditoria.objects.latest("id")
                    self.assertEqual(evento.accion, AccionAuditoria.REPORTE_EXPORTADO)
                    self.assertEqual(evento.usuario, self.administrador)
                    self.assertEqual(
                        evento.detalle,
                        {
                            "reporte": reporte,
                            "formato": formato,
                            "desde": "2026-11-03",
                            "hasta": "2026-12-02",
                        },
                    )
                    self.assertEqual(
                        respuesta["Content-Disposition"],
                        f'attachment; filename="tecnofix-{reporte}-2026-11-03_2026-12-02.{formato}"',
                    )

    def test_pedir_el_archivo_con_su_tipo_en_accept_responde_el_archivo(self):
        """QA-09: ``Accept`` con el tipo del archivo no responde 406."""
        for reporte in REPORTES:
            for formato, tipo in TIPOS.items():
                with self.subTest(reporte=reporte, formato=formato):
                    respuesta = self.client.get(
                        f"/api/reportes/{reporte}/",
                        {"formato": formato},
                        HTTP_ACCEPT=tipo,
                    )
                    self.assertEqual(respuesta.status_code, 200)
                    self.assertEqual(respuesta["Content-Type"], tipo)
                    self.assertIn("attachment;", respuesta["Content-Disposition"])

    def test_con_accept_de_archivo_los_errores_salen_en_json(self):
        respuesta = self.client.get(
            "/api/reportes/ingresos/",
            {"formato": "pdf", "desde": "2026-12-02", "hasta": "2026-12-01"},
            HTTP_ACCEPT=TIPOS["pdf"],
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(respuesta["Content-Type"], "application/json")
        self.assertEqual(respuesta.json()["codigo"], "VALIDACION")
        self.client.force_authenticate(None)
        respuesta = self.client.get(
            "/api/reportes/ingresos/", {"formato": "xlsx"}, HTTP_ACCEPT=TIPOS["xlsx"]
        )
        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(respuesta["Content-Type"], "application/json")

    def test_el_accept_no_cambia_el_json(self):
        """QA-16: el JSON sale en JSON pida lo que pida ``Accept``, con y sin
        ``?formato=json``, en los cuatro reportes."""
        for reporte in REPORTES:
            esperado = self.client.get(f"/api/reportes/{reporte}/").json()
            for accept in ACCEPTS:
                for parametros in ({}, {"formato": "json"}):
                    with self.subTest(
                        reporte=reporte, accept=accept, parametros=parametros
                    ):
                        respuesta = self.client.get(
                            f"/api/reportes/{reporte}/", parametros, HTTP_ACCEPT=accept
                        )
                        self.assertEqual(respuesta.status_code, 200)
                        self.assertEqual(respuesta["Content-Type"], "application/json")
                        self.assertNotIn("Content-Disposition", respuesta)
                        self.assertEqual(respuesta.json(), esperado)

    def test_con_cualquier_accept_los_errores_del_json_salen_en_json(self):
        for reporte in REPORTES:
            for accept in ACCEPTS:
                for parametros in ({}, {"formato": "json"}):
                    with self.subTest(
                        reporte=reporte, accept=accept, parametros=parametros
                    ):
                        respuesta = self.client.get(
                            f"/api/reportes/{reporte}/",
                            {**parametros, "desde": "2026-13-45"},
                            HTTP_ACCEPT=accept,
                        )
                        self.assertEqual(respuesta.status_code, 400)
                        self.assertEqual(respuesta["Content-Type"], "application/json")
                        cuerpo = respuesta.json()
                        self.assertEqual(cuerpo["codigo"], "VALIDACION")
                        self.assertIn("mensaje", cuerpo)
                        self.assertIn("desde", cuerpo["errores"])

    def test_el_accept_no_cambia_el_archivo(self):
        """Pedir el Excel con ``Accept`` de PDF o de HTML (y al revés) responde
        el archivo que pide ``formato``."""
        for reporte in REPORTES:
            for formato, tipo in TIPOS.items():
                for accept in ACCEPTS:
                    with self.subTest(reporte=reporte, formato=formato, accept=accept):
                        respuesta = self.client.get(
                            f"/api/reportes/{reporte}/",
                            {"formato": formato},
                            HTTP_ACCEPT=accept,
                        )
                        self.assertEqual(respuesta.status_code, 200)
                        self.assertEqual(respuesta["Content-Type"], tipo)

    def test_json_y_errores_no_dejan_evento(self):
        antes = RegistroAuditoria.objects.count()
        self.client.get("/api/reportes/ingresos/")
        self.descargar("ingresos", "xlsx", desde="2026-12-02", hasta="2026-12-01")
        self.assertEqual(RegistroAuditoria.objects.count(), antes)

    def test_un_nombre_que_empieza_con_igual_sale_como_texto_en_excel(self):
        for reporte in ("ordenes-por-tecnico", "tiempo-promedio"):
            with self.subTest(reporte=reporte):
                libro = load_workbook(
                    io.BytesIO(self.descargar(reporte, "xlsx").content)
                )
                celdas = [
                    celda
                    for celda in celdas_de_texto(libro)
                    if "HYPERLINK" in celda.value
                ]
                self.assertTrue(celdas)
                for celda in celdas:
                    self.assertEqual(celda.data_type, "s")
                    self.assertEqual(celda.value, f"'{FORMULA} Prueba")
                for celda in celdas_de_texto(libro):
                    self.assertFalse(
                        celda.value.startswith(exportar.INICIOS_PELIGROSOS)
                    )

    def test_un_nombre_con_etiquetas_sale_literal_en_el_pdf(self):
        for reporte in ("ordenes-por-tecnico", "tiempo-promedio"):
            with self.subTest(reporte=reporte):
                textos = textos_de_pdf(self.descargar(reporte, "pdf").content)
                self.assertIn(b"<b>Luis</b>", textos)


class EscapeTests(APITestCase):
    def test_excel_antepone_un_apostrofo_a_lo_que_parece_formula(self):
        for texto in (FORMULA, "+52 418", "-1", "@SUMA(A1)", "\tx", "\rx"):
            with self.subTest(texto=texto):
                self.assertEqual(exportar.texto_seguro_para_excel(texto), f"'{texto}")
        self.assertEqual(exportar.texto_seguro_para_excel("María López"), "María López")

    def test_un_cliente_llamado_como_formula_queda_como_texto_en_la_hoja(self):
        documento = exportar.Documento(
            "Prueba",
            "Del 01/12/2026 al 09/12/2026",
            [exportar.Tabla("Clientes", ("Cliente",), ("texto",), [(FORMULA,)])],
        )
        libro = load_workbook(io.BytesIO(exportar.a_excel(documento)))
        celda = libro.active["A6"]
        self.assertEqual(celda.value, f"'{FORMULA}")
        self.assertEqual(celda.data_type, "s")

    def test_pdf_escapa_las_etiquetas(self):
        self.assertEqual(
            exportar.texto_seguro_para_pdf("<b>Ana</b> & <font>"),
            "&lt;b&gt;Ana&lt;/b&gt; &amp; &lt;font&gt;",
        )
        documento = exportar.Documento(
            "<i>Título</i>",
            "Del 01/12/2026 al 09/12/2026",
            [exportar.Tabla("Clientes", ("Cliente",), ("texto",), [(ETIQUETA,)])],
        )
        textos = textos_de_pdf(exportar.a_pdf(documento))
        self.assertIn(b"<b>Luis</b>", textos)
        self.assertIn(b"<i>T", textos)

    def test_tabla_vacia_y_valores_nulos_no_rompen_el_pdf_ni_el_excel(self):
        documento = exportar.Documento(
            "Vacío",
            "Sin datos",
            [
                exportar.Tabla("Sin filas", ("A", "B"), ("texto", "dinero"), []),
                exportar.Tabla(
                    "Con nulos", ("A", "B"), ("texto", "dias"), [("x", None)]
                ),
            ],
        )
        self.assertIn(
            b"Sin datos en el periodo.", textos_de_pdf(exportar.a_pdf(documento))
        )
        load_workbook(io.BytesIO(exportar.a_excel(documento)))


class NombreDeArchivoTests(APITestCase):
    def test_nombre_de_archivo_segun_el_rango(self):
        hoy = timezone.localdate()
        casos = (
            (services.Rango(date(2026, 11, 1), date(2026, 11, 30)), "2026-11"),
            (services.Rango(hoy.replace(day=1), hoy), f"{hoy:%Y-%m}"),
            (
                services.Rango(date(2025, 11, 1), date(2025, 11, 15)),
                "2025-11-01_2025-11-15",
            ),
            (
                services.Rango(date(2025, 1, 1), date(2025, 12, 31)),
                "2025-01-01_2025-12-31",
            ),
        )
        for rango, periodo in casos:
            with self.subTest(periodo=periodo):
                self.assertEqual(
                    services.nombre_de_archivo("ingresos", rango, "pdf"),
                    f"tecnofix-ingresos-{periodo}.pdf",
                )

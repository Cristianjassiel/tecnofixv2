"""Exportación de reportes a Excel (openpyxl) y PDF (ReportLab) (sección 11.2).

Recibe un ``Documento`` ya calculado (título, subtítulo y tablas) y lo escribe;
aquí no se hace ninguna cuenta. Dos reglas de seguridad (sección 12):

- **Excel:** todo texto que empiece con ``=``, ``+``, ``-`` o ``@`` (o con un
  tabulador o un retorno de carro, que Excel también puede interpretar) se
  escribe con un apóstrofo delante, para que nunca se tome como fórmula.
- **PDF:** todo texto se escapa antes de meterlo en un ``Paragraph``, porque
  ReportLab interpreta etiquetas tipo XML: ``<b>`` sale tal cual, no en negritas.
"""

import io
from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal
from xml.sax.saxutils import escape

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from reportlab.lib import colors
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

TIPO_EXCEL = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
TIPO_PDF = "application/pdf"

# Inicios de texto que una hoja de cálculo puede tomar como fórmula.
INICIOS_PELIGROSOS = ("=", "+", "-", "@", "\t", "\r")

FORMATO_EXCEL = {
    "entero": "0",
    "dias": "0.0",
    "dinero": '"$"#,##0.00',
    "fecha": "yyyy-mm-dd",
}
TIPOS_NUMERICOS = ("entero", "dias", "dinero")


@dataclass(frozen=True)
class Tabla:
    """Una tabla del reporte. ``tipos``: ``texto``, ``entero``, ``dias``,
    ``dinero`` o ``fecha``, uno por columna."""

    titulo: str
    encabezados: tuple
    tipos: tuple
    filas: list = field(default_factory=list)


@dataclass(frozen=True)
class Documento:
    titulo: str
    subtitulo: str
    tablas: list


# ---------------------------------------------------------------------------
# Excel
# ---------------------------------------------------------------------------


def texto_seguro_para_excel(texto):
    """El texto, con un apóstrofo delante si empieza como una fórmula."""
    texto = str(texto)
    return f"'{texto}" if texto.startswith(INICIOS_PELIGROSOS) else texto


def _valor_para_excel(valor):
    if valor is None:
        return None
    if isinstance(valor, Decimal):
        return float(valor)
    if isinstance(valor, (int, float, date)):
        return valor
    return texto_seguro_para_excel(valor)


def _escribir_texto(hoja, fila, columna, texto, **estilo):
    celda = hoja.cell(row=fila, column=columna, value=texto_seguro_para_excel(texto))
    celda.data_type = "s"
    for nombre, valor in estilo.items():
        setattr(celda, nombre, valor)
    return celda


def a_excel(documento):
    """Bytes de un ``.xlsx`` con el documento en una sola hoja."""
    libro = Workbook()
    hoja = libro.active
    hoja.title = "Reporte"
    _escribir_texto(hoja, 1, 1, documento.titulo, font=Font(bold=True, size=14))
    _escribir_texto(hoja, 2, 1, documento.subtitulo)
    fila = 4
    anchos = {}
    relleno = PatternFill("solid", fgColor="DDE7F0")
    for tabla in documento.tablas:
        _escribir_texto(hoja, fila, 1, tabla.titulo, font=Font(bold=True, size=12))
        fila += 1
        for columna, encabezado in enumerate(tabla.encabezados, start=1):
            _escribir_texto(
                hoja, fila, columna, encabezado, font=Font(bold=True), fill=relleno
            )
            anchos[columna] = max(anchos.get(columna, 0), len(encabezado))
        fila += 1
        for valores in tabla.filas:
            for columna, (valor, tipo) in enumerate(
                zip(valores, tabla.tipos, strict=True), start=1
            ):
                celda = hoja.cell(row=fila, column=columna)
                celda.value = _valor_para_excel(valor)
                if isinstance(celda.value, str):
                    celda.data_type = "s"
                elif tipo in FORMATO_EXCEL:
                    celda.number_format = FORMATO_EXCEL[tipo]
                if tipo in TIPOS_NUMERICOS:
                    celda.alignment = Alignment(horizontal="right")
                anchos[columna] = max(anchos.get(columna, 0), len(str(valor or "")))
            fila += 1
        fila += 1
    for columna, ancho in anchos.items():
        hoja.column_dimensions[get_column_letter(columna)].width = min(ancho + 4, 60)
    salida = io.BytesIO()
    libro.save(salida)
    return salida.getvalue()


# ---------------------------------------------------------------------------
# PDF
# ---------------------------------------------------------------------------


def texto_seguro_para_pdf(texto):
    """El texto con ``&``, ``<`` y ``>`` escapados para un ``Paragraph``."""
    return escape(str(texto))


def _texto_de_celda(valor, tipo):
    if valor is None:
        return "—"
    if tipo == "dinero":
        return f"${Decimal(valor):,.2f}"
    if tipo == "dias":
        return f"{float(valor):.1f}"
    if tipo == "fecha":
        return f"{valor:%d/%m/%Y}"
    return str(valor)


def a_pdf(documento):
    """Bytes de un PDF (tamaño A4) con el documento."""
    estilos = getSampleStyleSheet()
    normal = estilos["BodyText"]
    numero = ParagraphStyle("Numero", parent=normal, alignment=TA_RIGHT)
    encabezado = ParagraphStyle("Encabezado", parent=normal, fontName="Helvetica-Bold")
    encabezado_numero = ParagraphStyle(
        "EncabezadoNumero", parent=encabezado, alignment=TA_RIGHT
    )

    salida = io.BytesIO()
    pdf = SimpleDocTemplate(
        salida,
        pagesize=A4,
        title=documento.titulo,
        author="TecnoFix Dolores",
        leftMargin=2 * cm,
        rightMargin=2 * cm,
        topMargin=2 * cm,
        bottomMargin=2 * cm,
    )
    contenido = [
        Paragraph(texto_seguro_para_pdf(documento.titulo), estilos["Title"]),
        Paragraph(texto_seguro_para_pdf(documento.subtitulo), normal),
        Spacer(1, 0.5 * cm),
    ]
    for tabla in documento.tablas:
        contenido.append(
            Paragraph(texto_seguro_para_pdf(tabla.titulo), estilos["Heading2"])
        )
        celdas = [
            [
                Paragraph(
                    texto_seguro_para_pdf(texto),
                    encabezado_numero if tipo in TIPOS_NUMERICOS else encabezado,
                )
                for texto, tipo in zip(tabla.encabezados, tabla.tipos, strict=True)
            ]
        ]
        for valores in tabla.filas:
            celdas.append(
                [
                    Paragraph(
                        texto_seguro_para_pdf(_texto_de_celda(valor, tipo)),
                        numero if tipo in TIPOS_NUMERICOS else normal,
                    )
                    for valor, tipo in zip(valores, tabla.tipos, strict=True)
                ]
            )
        if not tabla.filas:
            celdas.append(
                [Paragraph("Sin datos en el periodo.", normal)]
                + [""] * (len(tabla.encabezados) - 1)
            )
        reglas = [
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#DDE7F0")),
            ("GRID", (0, 0), (-1, -1), 0.25, colors.grey),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ]
        if not tabla.filas:
            reglas.append(("SPAN", (0, 1), (-1, 1)))
        tabla_pdf = Table(celdas, repeatRows=1, hAlign="LEFT")
        tabla_pdf.setStyle(TableStyle(reglas))
        contenido.extend([tabla_pdf, Spacer(1, 0.5 * cm)])
    pdf.build(contenido)
    return salida.getvalue()

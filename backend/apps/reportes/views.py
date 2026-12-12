"""Resumen del dashboard y los cuatro reportes (sección 11).

Vistas delgadas: validan los parámetros, llaman al servicio y responden.
Permiso por rol con ``TienePermiso``; por objeto, los servicios parten de
``ordenes_visibles``.
"""

from typing import ClassVar

from django.http import HttpResponse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework.negotiation import DefaultContentNegotiation
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.esquema import descripcion_con_permiso, errores_con_sesion
from apps.cuentas.permisos import TienePermiso

from . import serializers as s
from . import services
from .exportar import TIPO_EXCEL, TIPO_PDF

PARAMETROS_DE_REPORTE = [
    OpenApiParameter(
        "desde",
        OpenApiTypes.DATE,
        OpenApiParameter.QUERY,
        description="Por defecto, el primer día del mes actual.",
    ),
    OpenApiParameter(
        "hasta",
        OpenApiTypes.DATE,
        OpenApiParameter.QUERY,
        description="Por defecto, hoy. No anterior a `desde`; rango máximo de 366 días.",
    ),
    OpenApiParameter(
        "formato",
        OpenApiTypes.STR,
        OpenApiParameter.QUERY,
        description="`json` (por defecto), `xlsx` o `pdf`.",
        enum=s.OPCIONES_FORMATO,
    ),
]


def _reporte(resumen, texto, serializador):
    return extend_schema(
        tags=["reportes"],
        summary=resumen,
        description=descripcion_con_permiso(
            "reportes:ver",
            f"{texto} Con `formato=xlsx` o `formato=pdf` responde el archivo con "
            '`Content-Disposition: attachment; filename="tecnofix-<reporte>-<periodo>.<ext>"` '
            "y deja `reporte_exportado` en la auditoría.",
        ),
        parameters=PARAMETROS_DE_REPORTE,
        responses={
            (200, "application/json"): serializador,
            (200, TIPO_EXCEL): OpenApiResponse(
                OpenApiTypes.BINARY, description="Excel."
            ),
            (200, TIPO_PDF): OpenApiResponse(OpenApiTypes.BINARY, description="PDF."),
            **errores_con_sesion(
                400,
                e400=(
                    "Si una fecha no es válida o pasa del 30/12/9999, si `hasta` es "
                    "anterior a `desde` o si el rango pasa de 366 días."
                ),
            ),
        },
        extensions={"x-permiso": "reportes:ver"},
    )


class VistaResumen(APIView):
    permission_classes: ClassVar[list] = [TienePermiso]
    permisos: ClassVar[dict] = {"get": "dashboard:ver"}

    @extend_schema(
        tags=["dashboard"],
        summary="Resumen del dashboard",
        description=descripcion_con_permiso(
            "dashboard:ver",
            "Misma forma para todos; cada rol recibe solo sus indicadores, series y "
            "actividad (tabla 11.1). El cliente no tiene dashboard.",
        ),
        parameters=[
            OpenApiParameter(
                "periodo",
                OpenApiTypes.STR,
                OpenApiParameter.QUERY,
                description=(
                    "Por defecto, `mes`. `mes` y `anio` son el mes y el año calendario en curso."
                ),
                enum=s.OPCIONES_PERIODO,
                default="mes",
            )
        ],
        responses={200: s.ResumenSerializer, **errores_con_sesion(400)},
        extensions={"x-permiso": "dashboard:ver"},
    )
    def get(self, request):
        parametros = s.ParametrosResumenSerializer(data=request.query_params)
        parametros.is_valid(raise_exception=True)
        resumen = services.resumen_del_dashboard(
            request.user, parametros.validated_data["periodo"]
        )
        return Response(s.ResumenSerializer(resumen).data)


class NegociacionDeReporte(DefaultContentNegotiation):
    """Con ``formato`` distinto de ``json`` no se negocia con ``Accept``.

    El archivo sale como ``HttpResponse`` sin pasar por un renderer, así que un
    ``Accept: application/pdf`` o el de Excel es válido aunque los renderers
    solo hablen JSON (QA-09). Lo que sí pasa por un renderer son los errores
    (400, 401, 403), que siempre salen en JSON con el formato único.
    """

    def select_renderer(self, request, renderers, format_suffix=None):
        if request.query_params.get("formato", "json") != "json":
            renderer = renderers[0]
            return renderer, renderer.media_type
        return super().select_renderer(request, renderers, format_suffix)


class VistaReporte(APIView):
    """Base de los cuatro reportes: JSON, o el archivo con ``formato=xlsx|pdf``."""

    content_negotiation_class = NegociacionDeReporte
    permission_classes: ClassVar[list] = [TienePermiso]
    permisos: ClassVar[dict] = {"get": "reportes:ver"}
    reporte = None
    serializador = None

    def responder(self, request):
        parametros = s.ParametrosReporteSerializer(data=request.query_params)
        parametros.is_valid(raise_exception=True)
        rango = parametros.validated_data["rango"]
        formato = parametros.validated_data["formato"]
        datos = services.generar_reporte(self.reporte, request.user, rango)
        if formato == "json":
            return Response(self.serializador(datos).data)
        archivo = services.exportar_reporte(
            self.reporte, datos, formato, request.user, rango, peticion=request
        )
        return HttpResponse(
            archivo.contenido,
            content_type=archivo.tipo,
            headers={"Content-Disposition": f'attachment; filename="{archivo.nombre}"'},
        )


class VistaOrdenesPorTecnico(VistaReporte):
    reporte = "ordenes-por-tecnico"
    serializador = s.ReporteOrdenesPorTecnicoSerializer

    @_reporte(
        "Órdenes por técnico",
        "Por técnico: órdenes recibidas, terminadas, entregadas y abiertas.",
        s.ReporteOrdenesPorTecnicoSerializer,
    )
    def get(self, request):
        return self.responder(request)


class VistaTiempoPromedio(VistaReporte):
    reporte = "tiempo-promedio"
    serializador = s.ReporteTiempoPromedioSerializer

    @_reporte(
        "Tiempo promedio de reparación",
        "Días promedio de recepción a entrega de órdenes entregadas, por tipo de equipo y "
        "por técnico.",
        s.ReporteTiempoPromedioSerializer,
    )
    def get(self, request):
        return self.responder(request)


class VistaIngresos(VistaReporte):
    reporte = "ingresos"
    serializador = s.ReporteIngresosSerializer

    @_reporte(
        "Ingresos",
        "Suma de `costoFinal` de órdenes entregadas y devueltas: por día, por método de pago "
        "y separando reparaciones (entregadas) de diagnósticos (devueltas).",
        s.ReporteIngresosSerializer,
    )
    def get(self, request):
        return self.responder(request)


class VistaFallasFrecuentes(VistaReporte):
    reporte = "fallas-frecuentes"
    serializador = s.ReporteFallasFrecuentesSerializer

    @_reporte(
        "Fallas frecuentes",
        "Conteo por categoría de falla y tipo de equipo.",
        s.ReporteFallasFrecuentesSerializer,
    )
    def get(self, request):
        return self.responder(request)

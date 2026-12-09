"""MARCADOR PROVISIONAL del arquitecto (fase B1).

El resumen del dashboard y los cuatro reportes (sección 11) responden 501.
Pasa al agente de reportes en la fase B3.
"""

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework.views import APIView

from apps.core.errores import NoImplementado
from apps.core.esquema import descripcion_con_permiso, errores_con_sesion

from . import serializers as s

TIPO_EXCEL = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
TIPO_PDF = "application/pdf"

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
                e400="Si `hasta` es anterior a `desde` o el rango pasa de 366 días.",
            ),
        },
        extensions={"x-permiso": "reportes:ver"},
    )


class VistaResumen(APIView):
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
        raise NoImplementado()


class VistaOrdenesPorTecnico(APIView):
    @_reporte(
        "Órdenes por técnico",
        "Por técnico: órdenes recibidas, terminadas, entregadas y abiertas.",
        s.ReporteOrdenesPorTecnicoSerializer,
    )
    def get(self, request):
        raise NoImplementado()


class VistaTiempoPromedio(APIView):
    @_reporte(
        "Tiempo promedio de reparación",
        "Días promedio de recepción a entrega de órdenes entregadas, por tipo de equipo y "
        "por técnico.",
        s.ReporteTiempoPromedioSerializer,
    )
    def get(self, request):
        raise NoImplementado()


class VistaIngresos(APIView):
    @_reporte(
        "Ingresos",
        "Suma de `costoFinal` de órdenes entregadas y devueltas: por día, por método de pago "
        "y separando reparaciones (entregadas) de diagnósticos (devueltas).",
        s.ReporteIngresosSerializer,
    )
    def get(self, request):
        raise NoImplementado()


class VistaFallasFrecuentes(APIView):
    @_reporte(
        "Fallas frecuentes",
        "Conteo por categoría de falla y tipo de equipo.",
        s.ReporteFallasFrecuentesSerializer,
    )
    def get(self, request):
        raise NoImplementado()

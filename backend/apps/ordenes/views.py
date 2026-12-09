"""MARCADOR PROVISIONAL del arquitecto (fase B1).

Cada endpoint de la sección 9.3 responde 501. Pasa al agente de flujo de
órdenes en la fase B3.
"""

from djangorestframework_camel_case.parser import CamelCaseMultiPartParser
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import viewsets
from rest_framework.decorators import action

from apps.core.errores import NoImplementado
from apps.core.esquema import descripcion_con_permiso, errores_con_sesion

from . import serializers as s

PARAMETRO_FOLIO = OpenApiParameter(
    "folio", OpenApiTypes.INT, OpenApiParameter.PATH, description="Folio de la orden."
)
NO_VISIBLE = "404 si la orden no existe o el usuario no puede verla."


def _parametro(nombre, tipo, descripcion, **opciones):
    return OpenApiParameter(
        nombre, tipo, OpenApiParameter.QUERY, description=descripcion, **opciones
    )


def _transicion(
    resumen, permiso, texto, solicitud, codigos=(400, 404, 409), **descripciones
):
    """Acción de negocio que cambia el estado: responde la orden completa ya actualizada."""
    return extend_schema(
        summary=resumen,
        description=descripcion_con_permiso(permiso, f"{texto} {NO_VISIBLE}"),
        parameters=[PARAMETRO_FOLIO],
        request=solicitud,
        responses={
            200: s.OrdenDetalleSerializer,
            **errores_con_sesion(*codigos, **descripciones),
        },
        extensions={"x-permiso": permiso},
    )


SE_REQUIERE_ESTADO = (
    "Si la orden no está en el estado de origen de la transición (tabla 9.1)."
)


@extend_schema_view(
    list=extend_schema(
        summary="Listar órdenes",
        description=descripcion_con_permiso(
            "ordenes:ver",
            "El cliente solo recibe las suyas y el técnico solo las asignadas. Orden por "
            "defecto: más reciente primero.",
        ),
        parameters=[
            _parametro(
                "q", OpenApiTypes.STR, "Busca en folio, cliente y número de serie."
            ),
            _parametro("folio", OpenApiTypes.INT, "Folio exacto."),
            _parametro("cliente", OpenApiTypes.INT, "`id` del cliente."),
            _parametro("serie", OpenApiTypes.STR, "Número de serie del equipo."),
            _parametro(
                "estado",
                {"type": "array", "items": {"type": "string"}},
                "Uno o varios estados: `estado=recibido&estado=diagnostico`.",
                enum=[valor for valor, _ in s.OPCIONES_ESTADO],
                explode=True,
            ),
            _parametro("tecnico", OpenApiTypes.INT, "`id` del técnico."),
            _parametro(
                "prioridad",
                OpenApiTypes.STR,
                "Prioridad.",
                enum=[valor for valor, _ in s.OPCIONES_PRIORIDAD],
            ),
            _parametro(
                "desde", OpenApiTypes.DATE, "Recibidas desde esta fecha (incluida)."
            ),
            _parametro(
                "hasta", OpenApiTypes.DATE, "Recibidas hasta esta fecha (incluida)."
            ),
            _parametro(
                "vencidas",
                OpenApiTypes.INT,
                "`1`: solo abiertas con fecha estimada anterior a hoy.",
                enum=[1],
            ),
            _parametro(
                "orden",
                OpenApiTypes.STR,
                "Campo de orden; con `-` delante es descendente. Por defecto, `-fechaRecepcion`.",
                enum=[
                    "fechaRecepcion",
                    "-fechaRecepcion",
                    "folio",
                    "-folio",
                    "prioridad",
                    "-prioridad",
                    "fechaEntregaEstimada",
                    "-fechaEntregaEstimada",
                ],
            ),
        ],
        responses={200: s.OrdenCortaSerializer(many=True), **errores_con_sesion(400)},
        extensions={"x-permiso": "ordenes:ver"},
    ),
    create=extend_schema(
        summary="Registrar una orden",
        description=descripcion_con_permiso(
            "ordenes:crear",
            "El folio lo asigna el sistema. La orden nace en `recibido`.",
        ),
        request=s.OrdenCrearSerializer,
        responses={201: s.OrdenDetalleSerializer, **errores_con_sesion(400)},
        extensions={"x-permiso": "ordenes:crear"},
    ),
    retrieve=extend_schema(
        summary="Ver una orden",
        description=descripcion_con_permiso("ordenes:ver", NO_VISIBLE),
        parameters=[PARAMETRO_FOLIO],
        responses={200: s.OrdenDetalleSerializer, **errores_con_sesion(404)},
        extensions={"x-permiso": "ordenes:ver"},
    ),
    partial_update=extend_schema(
        summary="Editar técnico, prioridad o fecha estimada",
        description=descripcion_con_permiso("ordenes:editar", NO_VISIBLE),
        parameters=[PARAMETRO_FOLIO],
        request=s.OrdenEditarSerializer,
        responses={
            200: s.OrdenDetalleSerializer,
            **errores_con_sesion(400, 404, 409, e409="Si la orden está cerrada."),
        },
        extensions={"x-permiso": "ordenes:editar"},
    ),
    iniciar_diagnostico=_transicion(
        "Iniciar diagnóstico",
        "ordenes:diagnosticar",
        "De `recibido` a `diagnostico`. Solo el técnico asignado o el administrador.",
        s.ComentarioOpcionalSerializer,
        e409=SE_REQUIERE_ESTADO,
    ),
    cotizar=_transicion(
        "Enviar cotización",
        "ordenes:cotizar",
        "De `diagnostico` a `revision`; crea la cotización. Solo el técnico asignado.",
        s.CotizarSerializer,
        e409=SE_REQUIERE_ESTADO,
    ),
    aprobar=_transicion(
        "Aprobar la cotización",
        "ordenes:aprobar",
        "De `revision` a `arreglando`. Solo el cliente dueño de la orden.",
        None,
        codigos=(404, 409),
        e409=SE_REQUIERE_ESTADO,
    ),
    rechazar=_transicion(
        "Rechazar la cotización",
        "ordenes:aprobar",
        "De `revision` a `rechazado`. Solo el cliente dueño de la orden.",
        s.ComentarioOpcionalSerializer,
        e409=SE_REQUIERE_ESTADO,
    ),
    terminar=_transicion(
        "Terminar la reparación",
        "ordenes:terminar",
        "De `arreglando` a `terminado`. Solo el técnico asignado.",
        s.TerminarSerializer,
        e409=SE_REQUIERE_ESTADO,
    ),
    entregar=_transicion(
        "Entregar y cobrar",
        "ordenes:entregar",
        "De `terminado` a `entregado`; fija la fecha de entrega.",
        s.CobroSerializer,
        e409=SE_REQUIERE_ESTADO,
    ),
    marcar_sin_reparacion=_transicion(
        "Marcar sin reparación",
        "ordenes:diagnosticar",
        "De `diagnostico` a `rechazado`. Solo el técnico asignado; el motivo es obligatorio.",
        s.SinReparacionSerializer,
        e409=SE_REQUIERE_ESTADO,
    ),
    devolver=_transicion(
        "Devolver sin reparar y cobrar el diagnóstico",
        "ordenes:devolver",
        "De `rechazado` a `devuelto`. `costoFinal` queda igual al cargo de diagnóstico de "
        "la cotización, o 0 si no hubo cotización.",
        s.CobroSerializer,
        e409=SE_REQUIERE_ESTADO,
    ),
    calificar=_transicion(
        "Calificar el servicio",
        "ordenes:calificar",
        "Solo el cliente dueño, con la orden `entregado` o `devuelto`.",
        s.CalificarSerializer,
        e409="Si la orden no está entregada ni devuelta, o si ya tiene calificación.",
    ),
)
class OrdenViewSet(viewsets.GenericViewSet):
    filter_backends = ()
    lookup_field = "folio"
    lookup_value_converter = "int"

    def list(self, request):
        raise NoImplementado()

    def create(self, request):
        raise NoImplementado()

    def retrieve(self, request, folio=None):
        raise NoImplementado()

    def partial_update(self, request, folio=None):
        raise NoImplementado()

    @action(detail=True, methods=["post"], url_path="iniciar-diagnostico")
    def iniciar_diagnostico(self, request, folio=None):
        raise NoImplementado()

    @action(detail=True, methods=["post"])
    def cotizar(self, request, folio=None):
        raise NoImplementado()

    @action(detail=True, methods=["post"])
    def aprobar(self, request, folio=None):
        raise NoImplementado()

    @action(detail=True, methods=["post"])
    def rechazar(self, request, folio=None):
        raise NoImplementado()

    @action(detail=True, methods=["post"])
    def terminar(self, request, folio=None):
        raise NoImplementado()

    @action(detail=True, methods=["post"])
    def entregar(self, request, folio=None):
        raise NoImplementado()

    @action(detail=True, methods=["post"], url_path="marcar-sin-reparacion")
    def marcar_sin_reparacion(self, request, folio=None):
        raise NoImplementado()

    @action(detail=True, methods=["post"])
    def devolver(self, request, folio=None):
        raise NoImplementado()

    @action(detail=True, methods=["post"])
    def calificar(self, request, folio=None):
        raise NoImplementado()

    @extend_schema(
        summary="Registrar una orden de garantía",
        description=descripcion_con_permiso(
            "ordenes:garantia",
            "Solo si la orden está `entregado` y `enGarantia`. Crea una orden nueva ligada "
            "con `ordenOriginal`; si después se cotiza, su `cargoDiagnostico` es 0. "
            + NO_VISIBLE,
        ),
        parameters=[PARAMETRO_FOLIO],
        request=s.GarantiaSerializer,
        responses={
            201: s.OrdenDetalleSerializer,
            **errores_con_sesion(
                400,
                404,
                409,
                e409="Si la orden no está entregada o ya venció su garantía.",
            ),
        },
        extensions={"x-permiso": "ordenes:garantia"},
    )
    @action(detail=True, methods=["post"])
    def garantia(self, request, folio=None):
        raise NoImplementado()

    @extend_schema(
        summary="Historial de estados de la orden",
        description=descripcion_con_permiso("ordenes:ver", NO_VISIBLE),
        parameters=[PARAMETRO_FOLIO],
        responses={
            200: s.EventoHistorialSerializer(many=True),
            **errores_con_sesion(404),
        },
        extensions={"x-permiso": "ordenes:ver"},
    )
    @action(detail=True, methods=["get"])
    def historial(self, request, folio=None):
        raise NoImplementado()

    @extend_schema(
        methods=["GET"],
        summary="Fotos de evidencia de la orden",
        description=descripcion_con_permiso("ordenes:ver", NO_VISIBLE),
        parameters=[PARAMETRO_FOLIO],
        request=None,
        responses={200: s.EvidenciaSerializer(many=True), **errores_con_sesion(404)},
        extensions={"x-permiso": "ordenes:ver"},
    )
    @extend_schema(
        methods=["POST"],
        summary="Subir una foto de evidencia",
        description=descripcion_con_permiso(
            "evidencias:subir",
            "`multipart/form-data`. Solo JPG o PNG de máximo 5 MB; el servidor guarda el "
            "archivo con un nombre aleatorio. " + NO_VISIBLE,
        ),
        parameters=[PARAMETRO_FOLIO],
        request={"multipart/form-data": s.EvidenciaSubirSerializer},
        responses={201: s.EvidenciaSerializer, **errores_con_sesion(400, 404)},
        extensions={"x-permiso": "evidencias:subir"},
    )
    @action(
        detail=True, methods=["get", "post"], parser_classes=[CamelCaseMultiPartParser]
    )
    def evidencias(self, request, folio=None):
        raise NoImplementado()


@extend_schema_view(
    list=extend_schema(
        summary="Bitácora global de estados",
        description=descripcion_con_permiso(
            "bitacora:ver", "Solo lectura. Orden: más reciente primero."
        ),
        parameters=[
            _parametro("folio", OpenApiTypes.INT, "Folio de la orden."),
            _parametro(
                "usuario", OpenApiTypes.INT, "`id` del usuario que hizo el cambio."
            ),
            _parametro(
                "estado",
                OpenApiTypes.STR,
                "Estado nuevo.",
                enum=[valor for valor, _ in s.OPCIONES_ESTADO],
            ),
            _parametro("desde", OpenApiTypes.DATE, "Desde esta fecha (incluida)."),
            _parametro("hasta", OpenApiTypes.DATE, "Hasta esta fecha (incluida)."),
        ],
        responses={
            200: s.EventoBitacoraSerializer(many=True),
            **errores_con_sesion(400),
        },
        extensions={"x-permiso": "bitacora:ver"},
    ),
)
class BitacoraViewSet(viewsets.GenericViewSet):
    filter_backends = ()

    def list(self, request):
        raise NoImplementado()

"""MARCADOR PROVISIONAL del arquitecto (fase B1).

Cada endpoint de servicios y accesorios (sección 10) responde 501. Pasa al
agente CRUD de catálogo en la fase B3.
"""

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import viewsets
from rest_framework.decorators import action

from apps.core.errores import NoImplementado
from apps.core.esquema import descripcion_con_permiso, errores_con_sesion

from . import serializers as s

PARAMETRO_ID = OpenApiParameter("id", OpenApiTypes.INT, OpenApiParameter.PATH)


def _parametro(nombre, tipo, descripcion, **opciones):
    return OpenApiParameter(
        nombre, tipo, OpenApiParameter.QUERY, description=descripcion, **opciones
    )


@extend_schema_view(
    list=extend_schema(
        summary="Listar servicios del catálogo",
        description=descripcion_con_permiso(
            "catalogo:ver", "Los técnicos solo reciben los servicios activos."
        ),
        parameters=[
            _parametro("q", OpenApiTypes.STR, "Busca en el nombre."),
            _parametro(
                "tipoEquipo",
                OpenApiTypes.STR,
                "Tipo de equipo.",
                enum=[valor for valor, _ in s.OPCIONES_TIPO_EQUIPO],
            ),
            _parametro("activo", OpenApiTypes.BOOL, "Solo activos o inactivos."),
            _parametro(
                "orden",
                OpenApiTypes.STR,
                "Campo de orden; con `-` delante es descendente. Por defecto, `nombre`.",
                enum=[
                    "nombre",
                    "-nombre",
                    "tipoEquipo",
                    "-tipoEquipo",
                    "precioRefaccion",
                    "-precioRefaccion",
                    "precioManoObra",
                    "-precioManoObra",
                ],
            ),
        ],
        responses={200: s.ServicioSerializer(many=True), **errores_con_sesion()},
        extensions={"x-permiso": "catalogo:ver"},
    ),
    create=extend_schema(
        summary="Crear un servicio",
        description=descripcion_con_permiso("catalogo:crear"),
        request=s.ServicioSerializer,
        responses={201: s.ServicioSerializer, **errores_con_sesion(400)},
        extensions={"x-permiso": "catalogo:crear"},
    ),
    retrieve=extend_schema(
        summary="Ver un servicio",
        description=descripcion_con_permiso("catalogo:ver"),
        parameters=[PARAMETRO_ID],
        responses={200: s.ServicioSerializer, **errores_con_sesion(404)},
        extensions={"x-permiso": "catalogo:ver"},
    ),
    update=extend_schema(
        summary="Reemplazar un servicio",
        description=descripcion_con_permiso(
            "catalogo:editar",
            "Un cambio de precio deja `precio_cambiado` en la auditoría.",
        ),
        parameters=[PARAMETRO_ID],
        request=s.ServicioSerializer,
        responses={200: s.ServicioSerializer, **errores_con_sesion(400, 404)},
        extensions={"x-permiso": "catalogo:editar"},
    ),
    partial_update=extend_schema(
        summary="Editar un servicio",
        description=descripcion_con_permiso(
            "catalogo:editar",
            "Un cambio de precio deja `precio_cambiado` en la auditoría.",
        ),
        parameters=[PARAMETRO_ID],
        request=s.ServicioSerializer,
        responses={200: s.ServicioSerializer, **errores_con_sesion(400, 404)},
        extensions={"x-permiso": "catalogo:editar"},
    ),
    activar=extend_schema(
        summary="Activar un servicio",
        description=descripcion_con_permiso(
            "catalogo:editar", "Deja `servicio_activado` en la auditoría."
        ),
        parameters=[PARAMETRO_ID],
        request=None,
        responses={200: s.ServicioSerializer, **errores_con_sesion(404)},
        extensions={"x-permiso": "catalogo:editar"},
    ),
    desactivar=extend_schema(
        summary="Desactivar un servicio",
        description=descripcion_con_permiso(
            "catalogo:editar",
            "Los servicios no se borran: se desactivan. Deja `servicio_desactivado` en la "
            "auditoría.",
        ),
        parameters=[PARAMETRO_ID],
        request=None,
        responses={200: s.ServicioSerializer, **errores_con_sesion(404)},
        extensions={"x-permiso": "catalogo:editar"},
    ),
)
class ServicioViewSet(viewsets.GenericViewSet):
    filter_backends = ()
    lookup_value_converter = "int"

    def list(self, request):
        raise NoImplementado()

    def create(self, request):
        raise NoImplementado()

    def retrieve(self, request, pk=None):
        raise NoImplementado()

    def update(self, request, pk=None):
        raise NoImplementado()

    def partial_update(self, request, pk=None):
        raise NoImplementado()

    @action(detail=True, methods=["post"])
    def activar(self, request, pk=None):
        raise NoImplementado()

    @action(detail=True, methods=["post"])
    def desactivar(self, request, pk=None):
        raise NoImplementado()


@extend_schema_view(
    list=extend_schema(
        summary="Listar accesorios",
        description=descripcion_con_permiso(
            "catalogo:ver", "Solo lectura. Lista corta **sin paginación**."
        ),
        responses={200: s.AccesorioSerializer(many=True), **errores_con_sesion()},
        extensions={"x-permiso": "catalogo:ver"},
    ),
)
class AccesorioViewSet(viewsets.GenericViewSet):
    filter_backends = ()
    pagination_class = None

    def list(self, request):
        raise NoImplementado()

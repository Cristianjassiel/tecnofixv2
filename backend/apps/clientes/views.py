"""MARCADOR PROVISIONAL del arquitecto (fase B1).

Cada endpoint de clientes y equipos (sección 10) responde 501. Pasa al agente
CRUD de clientes en la fase B3.
"""

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import viewsets
from rest_framework.decorators import action

from apps.core.errores import NoImplementado
from apps.core.esquema import descripcion_con_permiso, errores_con_sesion
from apps.ordenes.serializers import OrdenCortaSerializer

from . import serializers as s

PARAMETRO_ID = OpenApiParameter("id", OpenApiTypes.INT, OpenApiParameter.PATH)


def _parametro(nombre, tipo, descripcion, **opciones):
    return OpenApiParameter(
        nombre, tipo, OpenApiParameter.QUERY, description=descripcion, **opciones
    )


def _orden(*campos):
    return _parametro(
        "orden",
        OpenApiTypes.STR,
        f"Campo de orden; con `-` delante es descendente. Por defecto, `{campos[0]}`.",
        enum=[variante for campo in campos for variante in (campo, f"-{campo}")],
    )


@extend_schema_view(
    list=extend_schema(
        summary="Listar clientes",
        description=descripcion_con_permiso("clientes:ver"),
        parameters=[
            _parametro("q", OpenApiTypes.STR, "Busca en nombre, teléfono y correo."),
            _orden("nombreCompleto", "fechaRegistro"),
        ],
        responses={200: s.ClienteSerializer(many=True), **errores_con_sesion()},
        extensions={"x-permiso": "clientes:ver"},
    ),
    create=extend_schema(
        summary="Registrar un cliente",
        description=descripcion_con_permiso("clientes:crear"),
        request=s.ClienteSerializer,
        responses={201: s.ClienteSerializer, **errores_con_sesion(400)},
        extensions={"x-permiso": "clientes:crear"},
    ),
    retrieve=extend_schema(
        summary="Ver un cliente",
        description=descripcion_con_permiso("clientes:ver"),
        parameters=[PARAMETRO_ID],
        responses={200: s.ClienteSerializer, **errores_con_sesion(404)},
        extensions={"x-permiso": "clientes:ver"},
    ),
    update=extend_schema(
        summary="Reemplazar un cliente",
        description=descripcion_con_permiso("clientes:editar"),
        parameters=[PARAMETRO_ID],
        request=s.ClienteSerializer,
        responses={200: s.ClienteSerializer, **errores_con_sesion(400, 404)},
        extensions={"x-permiso": "clientes:editar"},
    ),
    partial_update=extend_schema(
        summary="Editar un cliente",
        description=descripcion_con_permiso("clientes:editar"),
        parameters=[PARAMETRO_ID],
        request=s.ClienteSerializer,
        responses={200: s.ClienteSerializer, **errores_con_sesion(400, 404)},
        extensions={"x-permiso": "clientes:editar"},
    ),
    destroy=extend_schema(
        summary="Eliminar un cliente",
        description=descripcion_con_permiso(
            "clientes:eliminar",
            "409 si el cliente tiene equipos registrados, aunque no tengan órdenes; el "
            "mensaje pide eliminar primero sus equipos.",
        ),
        parameters=[PARAMETRO_ID],
        responses={
            204: None,
            **errores_con_sesion(
                404, 409, e409="Si el cliente tiene equipos registrados."
            ),
        },
        extensions={"x-permiso": "clientes:eliminar"},
    ),
    ordenes=extend_schema(
        summary="Historial de órdenes del cliente",
        description=descripcion_con_permiso("clientes:ver"),
        parameters=[PARAMETRO_ID],
        responses={200: OrdenCortaSerializer(many=True), **errores_con_sesion(404)},
        extensions={"x-permiso": "clientes:ver"},
    ),
)
class ClienteViewSet(viewsets.GenericViewSet):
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

    def destroy(self, request, pk=None):
        raise NoImplementado()

    @action(detail=True, methods=["get"])
    def ordenes(self, request, pk=None):
        raise NoImplementado()


@extend_schema_view(
    list=extend_schema(
        summary="Listar equipos",
        description=descripcion_con_permiso("equipos:ver"),
        parameters=[
            _parametro(
                "q", OpenApiTypes.STR, "Busca en marca, modelo y número de serie."
            ),
            _parametro("cliente", OpenApiTypes.INT, "`id` del cliente."),
            _parametro(
                "tipo",
                OpenApiTypes.STR,
                "Tipo de equipo.",
                enum=[valor for valor, _ in s.OPCIONES_TIPO_EQUIPO],
            ),
            _orden("marca"),
        ],
        responses={200: s.EquipoSerializer(many=True), **errores_con_sesion()},
        extensions={"x-permiso": "equipos:ver"},
    ),
    create=extend_schema(
        summary="Registrar un equipo",
        description=descripcion_con_permiso(
            "equipos:crear", "400 con mensaje claro si el número de serie ya existe."
        ),
        request=s.EquipoEscrituraSerializer,
        responses={201: s.EquipoSerializer, **errores_con_sesion(400)},
        extensions={"x-permiso": "equipos:crear"},
    ),
    retrieve=extend_schema(
        summary="Ver un equipo",
        description=descripcion_con_permiso("equipos:ver"),
        parameters=[PARAMETRO_ID],
        responses={200: s.EquipoSerializer, **errores_con_sesion(404)},
        extensions={"x-permiso": "equipos:ver"},
    ),
    update=extend_schema(
        summary="Reemplazar un equipo",
        description=descripcion_con_permiso("equipos:editar"),
        parameters=[PARAMETRO_ID],
        request=s.EquipoEscrituraSerializer,
        responses={200: s.EquipoSerializer, **errores_con_sesion(400, 404)},
        extensions={"x-permiso": "equipos:editar"},
    ),
    partial_update=extend_schema(
        summary="Editar un equipo",
        description=descripcion_con_permiso("equipos:editar"),
        parameters=[PARAMETRO_ID],
        request=s.EquipoEscrituraSerializer,
        responses={200: s.EquipoSerializer, **errores_con_sesion(400, 404)},
        extensions={"x-permiso": "equipos:editar"},
    ),
    destroy=extend_schema(
        summary="Eliminar un equipo",
        description=descripcion_con_permiso(
            "equipos:eliminar", "409 si el equipo tiene órdenes."
        ),
        parameters=[PARAMETRO_ID],
        responses={
            204: None,
            **errores_con_sesion(404, 409, e409="Si el equipo tiene órdenes."),
        },
        extensions={"x-permiso": "equipos:eliminar"},
    ),
    ordenes=extend_schema(
        summary="Historial de órdenes del equipo",
        description=descripcion_con_permiso("equipos:ver"),
        parameters=[PARAMETRO_ID],
        responses={200: OrdenCortaSerializer(many=True), **errores_con_sesion(404)},
        extensions={"x-permiso": "equipos:ver"},
    ),
)
class EquipoViewSet(viewsets.GenericViewSet):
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

    def destroy(self, request, pk=None):
        raise NoImplementado()

    @action(detail=True, methods=["get"])
    def ordenes(self, request, pk=None):
        raise NoImplementado()

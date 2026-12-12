"""Endpoints de clientes y equipos (documento técnico, sección 10).

Las vistas reciben, llaman al servicio o al selector y responden. El permiso
por rol lo revisa ``TienePermiso`` con el diccionario ``permisos`` de cada
viewset; el historial de órdenes parte de ``ordenes_visibles()``.
"""

from typing import ClassVar

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.catalogo.models import TipoEquipo
from apps.core.esquema import descripcion_con_permiso, errores_con_sesion
from apps.cuentas.permisos import TienePermiso
from apps.ordenes.serializers import OrdenCortaSerializer

from . import selectors, services
from . import serializers as s
from .filtros import FiltroClientes, FiltroEquipos

PARAMETRO_ID = OpenApiParameter("id", OpenApiTypes.INT, OpenApiParameter.PATH)
AVISO_CAMBIO_DE_CLIENTE = (
    "409 si el equipo tiene órdenes y la edición cambia su cliente; el mensaje "
    "pide dar de alta un equipo nuevo para el otro cliente. Mandar el mismo "
    "cliente no cuenta como cambio. Sin órdenes, el cambio de cliente revisa el "
    "número de serie contra el cliente nuevo: 400 en `numeroSerie` si ya tiene "
    "un equipo con esa serie."
)
E409_CAMBIO_DE_CLIENTE = "Si el equipo tiene órdenes y la edición cambia su cliente."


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
        responses={
            200: s.ClienteSerializer(many=True),
            **errores_con_sesion(
                400, e400="Si la búsqueda, un filtro o el orden no son válidos."
            ),
        },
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
            "mensaje pide eliminar primero sus equipos. 409 también si tiene una "
            "cuenta activa del portal; el mensaje pide desactivarla primero.",
        ),
        parameters=[PARAMETRO_ID],
        responses={
            204: None,
            **errores_con_sesion(
                404,
                409,
                e409="Si el cliente tiene equipos registrados o una cuenta activa "
                "del portal.",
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
    permission_classes = (TienePermiso,)
    permisos: ClassVar[dict[str, str]] = {
        "list": "clientes:ver",
        "retrieve": "clientes:ver",
        "create": "clientes:crear",
        "update": "clientes:editar",
        "partial_update": "clientes:editar",
        "destroy": "clientes:eliminar",
        "ordenes": "clientes:ver",
    }
    serializer_class = s.ClienteSerializer
    filterset_class = FiltroClientes
    lookup_value_converter = "int"

    def get_queryset(self):
        return selectors.clientes_con_totales()

    def _respuesta_de(self, cliente, estado=status.HTTP_200_OK):
        cliente = self.get_queryset().get(pk=cliente.pk)
        return Response(self.get_serializer(cliente).data, status=estado)

    def list(self, request):
        consulta = self.filter_queryset(self.get_queryset())
        pagina = self.paginate_queryset(consulta)
        return self.get_paginated_response(self.get_serializer(pagina, many=True).data)

    def create(self, request):
        entrada = self.get_serializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        cliente = services.crear_cliente(datos=entrada.validated_data)
        return self._respuesta_de(cliente, status.HTTP_201_CREATED)

    def retrieve(self, request, pk=None):
        return Response(self.get_serializer(self.get_object()).data)

    def update(self, request, pk=None):
        return self._editar(request, parcial=False)

    def partial_update(self, request, pk=None):
        return self._editar(request, parcial=True)

    def _editar(self, request, *, parcial):
        cliente = self.get_object()
        entrada = self.get_serializer(cliente, data=request.data, partial=parcial)
        entrada.is_valid(raise_exception=True)
        cliente = services.actualizar_cliente(cliente, datos=entrada.validated_data)
        return self._respuesta_de(cliente)

    def destroy(self, request, pk=None):
        services.eliminar_cliente(self.get_object())
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["get"], filterset_class=None)
    def ordenes(self, request, pk=None):
        cliente = self.get_object()
        consulta = selectors.ordenes_de_cliente(request.user, cliente)
        pagina = self.paginate_queryset(consulta)
        return self.get_paginated_response(
            OrdenCortaSerializer(
                pagina, many=True, context=self.get_serializer_context()
            ).data
        )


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
                enum=TipoEquipo.values,
            ),
            _orden("marca"),
        ],
        responses={
            200: s.EquipoSerializer(many=True),
            **errores_con_sesion(
                400, e400="Si la búsqueda, un filtro o el orden no son válidos."
            ),
        },
        extensions={"x-permiso": "equipos:ver"},
    ),
    create=extend_schema(
        summary="Registrar un equipo",
        description=descripcion_con_permiso(
            "equipos:crear",
            "400 con mensaje claro si el cliente ya tiene un equipo con ese "
            "número de serie.",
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
        description=descripcion_con_permiso("equipos:editar", AVISO_CAMBIO_DE_CLIENTE),
        parameters=[PARAMETRO_ID],
        request=s.EquipoEscrituraSerializer,
        responses={
            200: s.EquipoSerializer,
            **errores_con_sesion(400, 404, 409, e409=E409_CAMBIO_DE_CLIENTE),
        },
        extensions={"x-permiso": "equipos:editar"},
    ),
    partial_update=extend_schema(
        summary="Editar un equipo",
        description=descripcion_con_permiso("equipos:editar", AVISO_CAMBIO_DE_CLIENTE),
        parameters=[PARAMETRO_ID],
        request=s.EquipoEscrituraSerializer,
        responses={
            200: s.EquipoSerializer,
            **errores_con_sesion(400, 404, 409, e409=E409_CAMBIO_DE_CLIENTE),
        },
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
    permission_classes = (TienePermiso,)
    permisos: ClassVar[dict[str, str]] = {
        "list": "equipos:ver",
        "retrieve": "equipos:ver",
        "create": "equipos:crear",
        "update": "equipos:editar",
        "partial_update": "equipos:editar",
        "destroy": "equipos:eliminar",
        "ordenes": "equipos:ver",
    }
    serializer_class = s.EquipoSerializer
    filterset_class = FiltroEquipos
    lookup_value_converter = "int"

    def get_queryset(self):
        return selectors.equipos_con_totales()

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return s.EquipoEscrituraSerializer
        return s.EquipoSerializer

    def _respuesta_de(self, equipo, estado=status.HTTP_200_OK):
        equipo = self.get_queryset().get(pk=equipo.pk)
        return Response(s.EquipoSerializer(equipo).data, status=estado)

    def list(self, request):
        consulta = self.filter_queryset(self.get_queryset())
        pagina = self.paginate_queryset(consulta)
        return self.get_paginated_response(self.get_serializer(pagina, many=True).data)

    def create(self, request):
        entrada = self.get_serializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        equipo = services.crear_equipo(datos=entrada.validated_data)
        return self._respuesta_de(equipo, status.HTTP_201_CREATED)

    def retrieve(self, request, pk=None):
        return Response(self.get_serializer(self.get_object()).data)

    def update(self, request, pk=None):
        return self._editar(request, parcial=False)

    def partial_update(self, request, pk=None):
        return self._editar(request, parcial=True)

    def _editar(self, request, *, parcial):
        equipo = self.get_object()
        entrada = self.get_serializer(equipo, data=request.data, partial=parcial)
        entrada.is_valid(raise_exception=True)
        equipo = services.actualizar_equipo(equipo, datos=entrada.validated_data)
        return self._respuesta_de(equipo)

    def destroy(self, request, pk=None):
        services.eliminar_equipo(self.get_object())
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["get"], filterset_class=None)
    def ordenes(self, request, pk=None):
        equipo = self.get_object()
        consulta = selectors.ordenes_de_equipo(request.user, equipo)
        pagina = self.paginate_queryset(consulta)
        return self.get_paginated_response(
            OrdenCortaSerializer(
                pagina, many=True, context=self.get_serializer_context()
            ).data
        )

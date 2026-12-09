"""Endpoints del catálogo: servicios y accesorios (documento técnico, sección 10).

Las vistas reciben, llaman al servicio y responden. Primer nivel de permisos con
``TienePermiso``; el segundo, con los querysets de ``selectors.py`` (un técnico
solo ve los servicios activos). Los servicios no tienen ``DELETE``: se desactivan.
"""

from typing import ClassVar

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.core.esquema import descripcion_con_permiso, errores_con_sesion
from apps.cuentas.permisos import TienePermiso

from . import selectors, services
from . import serializers as s
from .filtros import ServicioFilterSet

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
        responses={
            200: s.ServicioSerializer(many=True),
            **errores_con_sesion(
                400, e400="Si la búsqueda, un filtro o el orden no son válidos."
            ),
        },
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
class ServicioViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = s.ServicioSerializer
    permission_classes = (TienePermiso,)
    permisos: ClassVar[dict[str, str]] = {
        "list": "catalogo:ver",
        "retrieve": "catalogo:ver",
        "create": "catalogo:crear",
        "update": "catalogo:editar",
        "partial_update": "catalogo:editar",
        "activar": "catalogo:editar",
        "desactivar": "catalogo:editar",
    }
    filterset_class = ServicioFilterSet
    lookup_value_converter = "int"

    def get_queryset(self):
        return selectors.servicios_visibles(self.request.user)

    def perform_create(self, serializer):
        serializer.instance = services.crear_servicio(
            serializer.validated_data, self.request.user, request=self.request
        )

    def perform_update(self, serializer):
        serializer.instance = services.actualizar_servicio(
            serializer.instance,
            serializer.validated_data,
            self.request.user,
            request=self.request,
        )

    @action(detail=True, methods=["post"])
    def activar(self, request, pk=None):
        servicio = services.activar_servicio(
            self.get_object(), request.user, request=request
        )
        return Response(s.ServicioSerializer(servicio).data)

    @action(detail=True, methods=["post"])
    def desactivar(self, request, pk=None):
        servicio = services.desactivar_servicio(
            self.get_object(), request.user, request=request
        )
        return Response(s.ServicioSerializer(servicio).data)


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
class AccesorioViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = s.AccesorioSerializer
    permission_classes = (TienePermiso,)
    permisos: ClassVar[dict[str, str]] = {"list": "catalogo:ver"}
    filter_backends = ()
    pagination_class = None

    def get_queryset(self):
        return selectors.accesorios()

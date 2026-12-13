"""Endpoints de la sección 8: sesión, recuperación, usuarios, técnicos y bitácora.

Las vistas reciben, llaman al servicio y responden. La lógica vive en
``services.py``; las consultas, en ``selectors.py``.
"""

from typing import ClassVar

from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.settings import api_settings
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.core.esquema import (
    descripcion_con_permiso,
    errores,
    errores_con_sesion,
    errores_publicos,
)

from . import selectors, services
from . import serializers as s
from .filtros import FiltroAuditoria, FiltroUsuarios
from .permisos import SesionConRol, TienePermiso


class ConLimiteDeAlcance:
    """Agrega el límite propio de la vista (``throttle_scope``) a los generales."""

    def get_throttles(self):
        clases = [*api_settings.DEFAULT_THROTTLE_CLASSES, ScopedRateThrottle]
        return [clase() for clase in clases]


ETIQUETA_AUTENTICACION = "autenticacion"
ETIQUETA_USUARIOS = "usuarios"
ETIQUETA_AUDITORIA = "auditoria"


def _parametro(nombre, tipo, descripcion, **opciones):
    return OpenApiParameter(
        nombre, tipo, OpenApiParameter.QUERY, description=descripcion, **opciones
    )


# ---------------------------------------------------------------------------
# Sesión
# ---------------------------------------------------------------------------


class VistaCsrf(APIView):
    permission_classes = (AllowAny,)

    @extend_schema(
        tags=[ETIQUETA_AUTENTICACION],
        summary="Obtener la cookie CSRF",
        description="Público. Deja la cookie `csrftoken`; el front la manda en `X-CSRFToken`.",
        responses={204: None, **errores_publicos()},
        extensions={"x-permiso": "publico"},
    )
    def get(self, request):
        get_token(request._request)  # El middleware deja la cookie csrftoken.
        return Response(status=status.HTTP_204_NO_CONTENT)


@method_decorator(csrf_protect, name="dispatch")
class VistaLogin(ConLimiteDeAlcance, APIView):
    """El login se protege a mano con CSRF aunque no haya sesión (8.1)."""

    permission_classes = (AllowAny,)
    throttle_scope = "login"

    @extend_schema(
        tags=[ETIQUETA_AUTENTICACION],
        summary="Iniciar sesión",
        description=(
            "Público, protegido con CSRF. `usuario` acepta nombre de usuario o correo. "
            "Tras 5 fallos del mismo usuario (o 20 de la misma IP) responde 429 durante "
            "15 minutos."
        ),
        request=s.CredencialesSerializer,
        responses={
            200: s.SesionSerializer,
            **errores_publicos(
                400,
                401,
                403,
                d401=(
                    "Usuario o contraseña incorrectos, o cuenta sin exactamente un "
                    "rol (cuenta como intento fallido): `CREDENCIALES_INVALIDAS`."
                ),
                d403="Falta el token CSRF o caducó: `TOKEN_SEGURIDAD_INVALIDO`.",
                e429="También por bloqueo tras intentos fallidos.",
            ),
        },
        extensions={"x-permiso": "publico"},
    )
    def post(self, request):
        datos = _validar(s.CredencialesSerializer, request.data)
        sesion = services.iniciar_sesion(request, datos["usuario"], datos["contrasena"])
        return Response(s.SesionSerializer(sesion).data)


class VistaLogout(APIView):
    @extend_schema(
        tags=[ETIQUETA_AUTENTICACION],
        summary="Cerrar sesión",
        description="Requiere sesión.",
        request=None,
        responses={204: None, **errores_con_sesion()},
        extensions={"x-permiso": "sesion"},
    )
    def post(self, request):
        services.cerrar_sesion(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class VistaMe(APIView):
    permission_classes = (SesionConRol,)

    @extend_schema(
        tags=[ETIQUETA_AUTENTICACION],
        summary="Sesión actual",
        description=(
            "Requiere sesión. Es la fuente de verdad de la sesión para el front. "
            "Una sesión de una cuenta sin exactamente un rol responde 401 "
            "`SESION_EXPIRADA`."
        ),
        responses={200: s.SesionSerializer, **errores(401, 429)},
        extensions={"x-permiso": "sesion"},
    )
    def get(self, request):
        return Response(s.SesionSerializer(services.sesion_de(request)).data)


class VistaRecuperar(ConLimiteDeAlcance, APIView):
    permission_classes = (AllowAny,)
    throttle_scope = "recuperar"

    @extend_schema(
        tags=[ETIQUETA_AUTENTICACION],
        summary="Pedir enlace para recuperar la contraseña",
        description=(
            "Público. Responde **siempre** 204, exista o no el correo. Si existe y la "
            "cuenta está activa, envía el enlace `FRONTEND_URL/recuperar/<uid>/<token>`."
        ),
        request=s.RecuperarSerializer,
        responses={204: None, **errores_publicos(400)},
        extensions={"x-permiso": "publico"},
    )
    def post(self, request):
        datos = _validar(s.RecuperarSerializer, request.data)
        services.solicitar_recuperacion(request, datos["correo"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class VistaConfirmarRecuperacion(APIView):
    permission_classes = (AllowAny,)

    @extend_schema(
        tags=[ETIQUETA_AUTENTICACION],
        summary="Fijar la nueva contraseña",
        description=(
            "Público. 400 si el token es inválido o ya se usó, si las contraseñas no "
            "coinciden o si la contraseña no pasa los validadores de Django."
        ),
        request=s.ConfirmarRecuperacionSerializer,
        responses={204: None, **errores_publicos(400)},
        extensions={"x-permiso": "publico"},
    )
    def post(self, request):
        datos = _validar(s.ConfirmarRecuperacionSerializer, request.data)
        services.confirmar_recuperacion(
            request,
            datos["uid"],
            datos["token"],
            datos["contrasena"],
            datos["confirmar_contrasena"],
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


def _validar(serializador, datos, **opciones):
    serializer = serializador(data=datos, **opciones)
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data


# ---------------------------------------------------------------------------
# Usuarios y técnicos
# ---------------------------------------------------------------------------

PARAMETRO_ID = OpenApiParameter("id", OpenApiTypes.INT, OpenApiParameter.PATH)


@extend_schema_view(
    list=extend_schema(
        summary="Listar usuarios",
        description=descripcion_con_permiso("usuarios:ver"),
        parameters=[
            _parametro("q", OpenApiTypes.STR, "Busca en nombre, usuario y correo."),
            _parametro(
                "rol",
                OpenApiTypes.STR,
                "Rol.",
                enum=[valor for valor, _ in s.OPCIONES_ROL],
            ),
            _parametro(
                "activo",
                OpenApiTypes.BOOL,
                "Solo activos (`true` o `1`) o inactivos (`false` o `0`). "
                "Otro valor responde 400.",
            ),
            _parametro(
                "orden",
                OpenApiTypes.STR,
                "Campo de orden; con `-` delante es descendente.",
                enum=["nombre", "-nombre", "usuario", "-usuario", "rol", "-rol"],
            ),
        ],
        responses={
            200: s.UsuarioSerializer(many=True),
            **errores_con_sesion(
                400, e400="Si la búsqueda, un filtro o el orden no son válidos."
            ),
        },
        extensions={"x-permiso": "usuarios:ver"},
    ),
    create=extend_schema(
        summary="Crear un usuario",
        description=descripcion_con_permiso(
            "usuarios:crear",
            "La contraseña inicial pasa por los validadores de Django y nunca se devuelve.",
        ),
        request=s.UsuarioCrearSerializer,
        responses={201: s.UsuarioSerializer, **errores_con_sesion(400)},
        extensions={"x-permiso": "usuarios:crear"},
    ),
    retrieve=extend_schema(
        summary="Ver un usuario",
        description=descripcion_con_permiso("usuarios:ver"),
        parameters=[PARAMETRO_ID],
        responses={200: s.UsuarioSerializer, **errores_con_sesion(404)},
        extensions={"x-permiso": "usuarios:ver"},
    ),
    partial_update=extend_schema(
        summary="Editar un usuario",
        description=descripcion_con_permiso(
            "usuarios:editar",
            "Nunca cambia `usuario` ni `contrasena`. 409 si el usuario intenta "
            "cambiarse su propio rol.",
        ),
        parameters=[PARAMETRO_ID],
        request=s.UsuarioEditarSerializer,
        responses={
            200: s.UsuarioSerializer,
            **errores_con_sesion(
                400, 404, 409, e409="Si intenta cambiarse su propio rol."
            ),
        },
        extensions={"x-permiso": "usuarios:editar"},
    ),
    activar=extend_schema(
        summary="Activar un usuario",
        description=descripcion_con_permiso("usuarios:editar"),
        parameters=[PARAMETRO_ID],
        request=None,
        responses={200: s.UsuarioSerializer, **errores_con_sesion(404)},
        extensions={"x-permiso": "usuarios:editar"},
    ),
    desactivar=extend_schema(
        summary="Desactivar un usuario",
        description=descripcion_con_permiso(
            "usuarios:editar",
            "409 si el administrador intenta desactivarse a sí mismo.",
        ),
        parameters=[PARAMETRO_ID],
        request=None,
        responses={
            200: s.UsuarioSerializer,
            **errores_con_sesion(404, 409, e409="Si es el propio usuario."),
        },
        extensions={"x-permiso": "usuarios:editar"},
    ),
)
class UsuarioViewSet(
    mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet
):
    permission_classes = (TienePermiso,)
    permisos: ClassVar[dict[str, str]] = {
        "list": "usuarios:ver",
        "retrieve": "usuarios:ver",
        "create": "usuarios:crear",
        "partial_update": "usuarios:editar",
        "activar": "usuarios:editar",
        "desactivar": "usuarios:editar",
    }
    serializer_class = s.UsuarioSerializer
    filterset_class = FiltroUsuarios
    lookup_value_converter = "int"

    def get_queryset(self):
        return selectors.usuarios_administrables()

    def _responder(self, usuario, estado=status.HTTP_200_OK):
        return Response(s.UsuarioSerializer(usuario).data, status=estado)

    def create(self, request):
        datos = _validar(s.UsuarioCrearSerializer, request.data)
        usuario = services.crear_usuario(datos, request.user, request)
        return self._responder(usuario, status.HTTP_201_CREATED)

    def partial_update(self, request, pk=None):
        usuario = self.get_object()
        datos = _validar(s.UsuarioEditarSerializer, request.data, partial=True)
        usuario = services.editar_usuario(usuario, datos, request.user, request)
        return self._responder(usuario)

    @action(detail=True, methods=["post"])
    def activar(self, request, pk=None):
        usuario = services.activar_usuario(self.get_object(), request.user, request)
        return self._responder(usuario)

    @action(detail=True, methods=["post"])
    def desactivar(self, request, pk=None):
        usuario = services.desactivar_usuario(self.get_object(), request.user, request)
        return self._responder(usuario)


@extend_schema_view(
    list=extend_schema(
        tags=[ETIQUETA_USUARIOS],
        summary="Listar técnicos activos para asignar",
        description=descripcion_con_permiso(
            "tecnicos:ver",
            "Solo técnicos activos, con sus órdenes abiertas contadas en una sola consulta.",
        ),
        responses={200: s.TecnicoSerializer(many=True), **errores_con_sesion()},
        extensions={"x-permiso": "tecnicos:ver"},
    ),
)
class TecnicoViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    permission_classes = (TienePermiso,)
    permisos: ClassVar[dict[str, str]] = {"list": "tecnicos:ver"}
    serializer_class = s.TecnicoSerializer
    filter_backends = ()

    def get_queryset(self):
        return selectors.tecnicos_activos()


@extend_schema_view(
    list=extend_schema(
        tags=[ETIQUETA_AUDITORIA],
        summary="Bitácora de seguridad",
        description=descripcion_con_permiso(
            "auditoria:ver", "Solo lectura. Orden por defecto: más reciente primero."
        ),
        parameters=[
            _parametro(
                "accion",
                OpenApiTypes.STR,
                "Acción de la tabla 8.6.",
                enum=[valor for valor, _ in s.OPCIONES_ACCION_AUDITORIA],
            ),
            _parametro("usuario", OpenApiTypes.INT, "`id` del usuario."),
            _parametro("desde", OpenApiTypes.DATE, "Desde esta fecha (incluida)."),
            _parametro("hasta", OpenApiTypes.DATE, "Hasta esta fecha (incluida)."),
            _parametro("q", OpenApiTypes.STR, "Búsqueda libre."),
        ],
        responses={
            200: s.RegistroAuditoriaSerializer(many=True),
            **errores_con_sesion(400),
        },
        extensions={"x-permiso": "auditoria:ver"},
    ),
)
class AuditoriaViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    permission_classes = (TienePermiso,)
    permisos: ClassVar[dict[str, str]] = {"list": "auditoria:ver"}
    serializer_class = s.RegistroAuditoriaSerializer
    filterset_class = FiltroAuditoria

    def get_queryset(self):
        return selectors.registros_de_auditoria()

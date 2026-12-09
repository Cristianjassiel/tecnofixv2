"""MARCADOR PROVISIONAL del arquitecto (fase B1).

Cada endpoint de la sección 8 responde 501 («no implementado») para que el
contrato salga completo. Pasa al agente de autenticación en la fase B3.
"""

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from apps.core.errores import NoImplementado
from apps.core.esquema import (
    descripcion_con_permiso,
    errores,
    errores_con_sesion,
    errores_publicos,
)

from . import serializers as s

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
        raise NoImplementado()


class VistaLogin(APIView):
    permission_classes = (AllowAny,)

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
                d401="Usuario o contraseña incorrectos: `CREDENCIALES_INVALIDAS`.",
                d403="Falta el token CSRF o caducó: `TOKEN_SEGURIDAD_INVALIDO`.",
                e429="También por bloqueo tras intentos fallidos.",
            ),
        },
        extensions={"x-permiso": "publico"},
    )
    def post(self, request):
        raise NoImplementado()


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
        raise NoImplementado()


class VistaMe(APIView):
    @extend_schema(
        tags=[ETIQUETA_AUTENTICACION],
        summary="Sesión actual",
        description="Requiere sesión. Es la fuente de verdad de la sesión para el front.",
        responses={200: s.SesionSerializer, **errores(401, 429)},
        extensions={"x-permiso": "sesion"},
    )
    def get(self, request):
        raise NoImplementado()


class VistaRecuperar(APIView):
    permission_classes = (AllowAny,)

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
        raise NoImplementado()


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
        raise NoImplementado()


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
            _parametro("activo", OpenApiTypes.BOOL, "Solo activos o inactivos."),
            _parametro(
                "orden",
                OpenApiTypes.STR,
                "Campo de orden; con `-` delante es descendente.",
                enum=["nombre", "-nombre", "usuario", "-usuario", "rol", "-rol"],
            ),
        ],
        responses={200: s.UsuarioSerializer(many=True), **errores_con_sesion()},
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
            "usuarios:editar", "Nunca cambia `usuario` ni `contrasena`."
        ),
        parameters=[PARAMETRO_ID],
        request=s.UsuarioEditarSerializer,
        responses={200: s.UsuarioSerializer, **errores_con_sesion(400, 404)},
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
class UsuarioViewSet(viewsets.GenericViewSet):
    filter_backends = ()
    lookup_value_converter = "int"

    def list(self, request):
        raise NoImplementado()

    def create(self, request):
        raise NoImplementado()

    def retrieve(self, request, pk=None):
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
class TecnicoViewSet(viewsets.GenericViewSet):
    filter_backends = ()

    def list(self, request):
        raise NoImplementado()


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
class AuditoriaViewSet(viewsets.GenericViewSet):
    filter_backends = ()

    def list(self, request):
        raise NoImplementado()

"""Matriz de permisos y su revisión (documento técnico, secciones 7.1 a 7.3).

Fuente única de los permisos ``entidad:accion`` de cada rol. La misma matriz se
publica en ``docs/backend/permisos.md``; una prueba compara los dos. Si un
permiso cambia, cambia aquí y en el documento al mismo tiempo, y se avisa al
orquestador porque el frontend la copia.

Uso en una vista (contratos.md 4.3)::

    class MiVista(viewsets.ModelViewSet):
        permission_classes = [TienePermiso]
        permisos = {"list": "clientes:ver", "create": "clientes:crear"}
"""

from django.db import DatabaseError
from rest_framework.exceptions import MethodNotAllowed, NotAuthenticated
from rest_framework.permissions import BasePermission

from apps.cuentas.models import Rol, rol_de

C = Rol.CLIENTE
R = Rol.RECEPCIONISTA
T = Rol.TECNICO
A = Rol.ADMINISTRADOR

# Matriz 7.2: permiso -> roles que lo tienen. El orden es el de la tabla.
MATRIZ = {
    "clientes:ver": (R, A),
    "clientes:crear": (R, A),
    "clientes:editar": (R, A),
    "clientes:eliminar": (A,),
    "equipos:ver": (R, T, A),
    "equipos:crear": (R, A),
    "equipos:editar": (R, A),
    "equipos:eliminar": (A,),
    "catalogo:ver": (R, T, A),
    "catalogo:crear": (A,),
    "catalogo:editar": (A,),
    "ordenes:ver": (C, R, T, A),
    "ordenes:crear": (R, A),
    "ordenes:editar": (R, A),
    "ordenes:diagnosticar": (T, A),
    "ordenes:cotizar": (T, A),
    "ordenes:aprobar": (C,),
    "ordenes:terminar": (T, A),
    "ordenes:entregar": (R, A),
    "ordenes:devolver": (R, A),
    "ordenes:garantia": (R, A),
    "ordenes:calificar": (C,),
    "evidencias:subir": (R, T, A),
    "bitacora:ver": (A,),
    "auditoria:ver": (A,),
    "usuarios:ver": (A,),
    "usuarios:crear": (A,),
    "usuarios:editar": (A,),
    "tecnicos:ver": (R, A),
    "dashboard:ver": (R, T, A),
    "reportes:ver": (A,),
}

PERMISOS = tuple(MATRIZ)


def permisos_de_rol(rol) -> list[str]:
    """Permisos del rol en el orden de la matriz; lista vacía si no hay rol."""
    if rol is None:
        return []
    return [permiso for permiso, roles in MATRIZ.items() if rol in roles]


def permisos_de(usuario) -> list[str]:
    """Permisos del usuario autenticado y activo; lista vacía en otro caso."""
    if not _activo_y_autenticado(usuario):
        return []
    return permisos_de_rol(rol_de(usuario))


def puede(usuario, permiso: str) -> bool:
    """``True`` solo si el usuario está autenticado, activo y su rol tiene el
    permiso en la matriz 7.2. Nunca lanza excepciones."""
    try:
        if not _activo_y_autenticado(usuario):
            return False
        roles = MATRIZ.get(permiso)
        if roles is None:
            return False
        return rol_de(usuario) in roles
    except (AttributeError, TypeError, ValueError, DatabaseError):
        # El contrato (4.2) exige que nunca lance: ante la duda, niega.
        return False


def _activo_y_autenticado(usuario) -> bool:
    return bool(
        usuario is not None
        and getattr(usuario, "is_authenticated", False)
        and getattr(usuario, "is_active", False)
    )


class SesionConRol(BasePermission):
    """Sesión abierta de una cuenta activa con exactamente un rol.

    Cualquier otra sesión (sin sesión, inactiva, o sin rol o con varios, como
    la de un superusuario que entró por el panel) responde 401
    ``SESION_EXPIRADA``: la API nunca entrega una sesión con ``rol: null``.
    """

    def has_permission(self, request, view):
        usuario = request.user
        if not _activo_y_autenticado(usuario) or rol_de(usuario) is None:
            raise NotAuthenticated()
        return True


class TienePermiso(BasePermission):
    """Primer nivel de permisos: por rol (sección 7.3).

    La vista declara ``permisos = {accion: "entidad:accion"}``. La llave es la
    acción del viewset (``self.action``) o, en un ``APIView``, el método HTTP en
    minúsculas. Una acción que no está en el diccionario se niega.
    Sin sesión responde 401 (``SESION_EXPIRADA``); sin permiso, 403. Un método
    que la ruta no atiende (por ejemplo, ``DELETE`` de usuarios) responde 405.
    """

    message = "No tienes permiso para realizar esta acción."

    def has_permission(self, request, view):
        usuario = request.user
        if not usuario or not usuario.is_authenticated:
            raise NotAuthenticated()
        metodo = request.method.lower()
        if getattr(view, "action_map", None) is not None:
            accion = getattr(view, "action", None)  # Viewset: acción enrutada.
        else:
            accion = metodo if hasattr(view, metodo) else None  # APIView.
        if accion is None:
            # La ruta no atiende ese método: es 405 del protocolo, no un permiso.
            raise MethodNotAllowed(request.method)
        permiso = (getattr(view, "permisos", None) or {}).get(accion)
        if permiso is None:
            return False
        return puede(usuario, permiso)

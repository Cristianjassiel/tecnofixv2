"""Consultas del catálogo (documento técnico, secciones 7.3 y 10).

Segundo nivel de permisos: el queryset ya viene filtrado por usuario. Un técnico
solo ve los servicios activos; uno inactivo le responde 404.
"""

from apps.catalogo.models import Accesorio, Servicio
from apps.cuentas.models import Rol, rol_de


def servicios_visibles(usuario):
    """Servicios que el usuario puede ver: los técnicos, solo los activos."""
    servicios = Servicio.objects.order_by("nombre", "id")
    rol = rol_de(usuario)
    if rol == Rol.TECNICO:
        return servicios.filter(activo=True)
    if rol in (Rol.RECEPCIONISTA, Rol.ADMINISTRADOR):
        return servicios
    return servicios.none()


def accesorios():
    """La lista corta de accesorios, por nombre."""
    return Accesorio.objects.order_by("nombre", "id")

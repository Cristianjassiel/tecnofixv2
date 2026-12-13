"""Consultas de lectura de usuarios, técnicos y bitácora de seguridad (8.5 y 8.6)."""

from django.db.models import Count, Q

from apps.core.models import RegistroAuditoria
from apps.cuentas.models import GRUPO_POR_ROL, Rol, Usuario
from apps.ordenes.models import ESTADOS_CERRADOS


def usuarios_administrables():
    """Usuarios con un rol del sistema, para la gestión del administrador.

    Un superusuario creado a mano sin rol no aparece: no tiene forma en la API.
    """
    return (
        Usuario.objects.filter(groups__name__in=GRUPO_POR_ROL.values())
        .select_related("cliente")
        .prefetch_related("groups")
        .distinct()
        .order_by("first_name", "last_name", "id")
    )


def tecnicos_activos():
    """Técnicos activos con sus órdenes abiertas (las que no están entregadas
    ni devueltas), contadas en una sola consulta agregada."""
    return (
        Usuario.objects.filter(is_active=True, groups__name=GRUPO_POR_ROL[Rol.TECNICO])
        .annotate(
            ordenes_abiertas=Count(
                "ordenes_asignadas",
                filter=~Q(ordenes_asignadas__estado__in=ESTADOS_CERRADOS),
                distinct=True,
            )
        )
        .order_by("first_name", "last_name", "id")
    )


def registros_de_auditoria():
    """Bitácora de seguridad, lo más reciente primero."""
    return RegistroAuditoria.objects.select_related("usuario").order_by("-fecha", "-id")

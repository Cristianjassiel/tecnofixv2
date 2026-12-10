"""Consultas de clientes y equipos (secciones 2.3, 7.3 y 10).

Clientes y equipos los ven todos los roles con permiso ``clientes:ver`` o
``equipos:ver`` (personal del taller); el historial de órdenes, en cambio,
parte siempre de ``ordenes_visibles()``, que ya filtra por usuario.
"""

from django.db.models import BooleanField, Count, ExpressionWrapper, Q

from apps.ordenes.selectors import ordenes_visibles

from .models import Cliente, Equipo


def clientes_con_totales():
    """Clientes con ``numero_equipos`` y ``tiene_cuenta`` calculados en la misma consulta."""
    return Cliente.objects.annotate(
        numero_equipos=Count("equipos", distinct=True),
        tiene_cuenta=ExpressionWrapper(
            Q(usuario__isnull=False), output_field=BooleanField()
        ),
    ).order_by("nombre_completo", "id")


def equipos_con_totales():
    """Equipos con su cliente y ``numero_ordenes`` calculados en la misma consulta."""
    return (
        Equipo.objects.select_related("cliente")
        .annotate(numero_ordenes=Count("ordenes", distinct=True))
        .order_by("marca", "modelo", "id")
    )


def ordenes_de_cliente(usuario, cliente):
    """Órdenes de los equipos del cliente que ``usuario`` puede ver, la más reciente primero."""
    return (
        ordenes_visibles(usuario)
        .filter(equipo__cliente=cliente)
        .order_by("-fecha_recepcion", "-folio")
    )


def ordenes_de_equipo(usuario, equipo):
    """Órdenes del equipo que ``usuario`` puede ver, la más reciente primero."""
    return (
        ordenes_visibles(usuario)
        .filter(equipo=equipo)
        .order_by("-fecha_recepcion", "-folio")
    )

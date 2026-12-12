"""Consultas de órdenes filtradas por usuario (documento técnico, sección 7.3).

``ordenes_visibles`` es la única puerta de lectura de órdenes: toda vista que
lee o modifica una orden, y los módulos que listan órdenes de un cliente o de
un equipo, parten de aquí. Lo que no está en este queryset se responde como
«no encontrado».
"""

from apps.cuentas.models import rol_de

from .models import HistorialEstado, OrdenServicio


def ordenes_visibles(usuario):
    """Órdenes que ``usuario`` puede ver (contrato 4.6).

    Cliente: solo las de sus equipos. Técnico: solo las asignadas.
    Recepcionista y administrador: todas. Sin rol: ninguna.
    """
    consulta = OrdenServicio.objects.select_related("equipo__cliente", "tecnico")
    rol = rol_de(usuario)
    if rol == "cliente":
        return consulta.filter(equipo__cliente__usuario=usuario)
    if rol == "tecnico":
        return consulta.filter(tecnico=usuario)
    if rol in ("recepcionista", "administrador"):
        return consulta
    return consulta.none()


def detalle_de_ordenes(consulta):
    """Agrega lo que necesita la forma completa de 9.4, sin una consulta por campo."""
    return consulta.select_related(
        "recibida_por",
        "orden_original",
        "cotizacion__servicio",
        "calificacion",
    ).prefetch_related("accesorios")


def historial_de_orden(orden):
    """Cambios de estado de una orden, del más reciente al más antiguo."""
    return (
        HistorialEstado.objects.filter(orden=orden)
        .select_related("usuario")
        .order_by("-fecha", "-id")
    )


def bitacora_de_estados():
    """Todos los cambios de estado, del más reciente al más antiguo (solo administrador)."""
    return HistorialEstado.objects.select_related("usuario", "orden").order_by(
        "-fecha", "-id"
    )


def evidencias_de_orden(orden):
    return orden.evidencias.order_by("fecha", "id")

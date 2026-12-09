"""Agregaciones del dashboard y de los reportes (documento técnico, sección 11).

Solo lectura. Todas las cuentas se hacen en la base (``aggregate``,
``annotate``, ``TruncDate``), nunca con ciclos en Python, y cada función hace
un número fijo de consultas, sin importar cuántas órdenes haya.

Cada función recibe ``consulta``: las órdenes que el usuario puede ver, tal
como las entrega ``apps.ordenes.selectors.ordenes_visibles``. Nadie arma aquí
su propio queryset de órdenes: lo que el usuario no ve, no se cuenta.

Los rangos son objetos con ``inicio`` y ``fin`` (fechas con hora y zona,
``fin`` excluido), ya calculados en hora de México por ``services``.
"""

from decimal import Decimal

from django.db.models import Avg, Count, DurationField, ExpressionWrapper, F, Q, Sum
from django.db.models.functions import TruncDate

from apps.cuentas.models import GRUPO_POR_ROL, Rol, Usuario
from apps.ordenes.models import (
    ESTADOS_CERRADOS,
    Calificacion,
    Estado,
    HistorialEstado,
    MetodoPago,
    Prioridad,
)

CERO = Decimal("0.00")

# Una orden cobrada es una orden entregada o devuelta: las dos cobran su
# costo final (el diagnóstico cobrado también es ingreso, 11.1).
COBRADA = Q(estado__in=ESTADOS_CERRADOS)
ABIERTA = ~Q(estado__in=ESTADOS_CERRADOS)

# Tiempo de recepción a entrega de una orden.
DURACION = ExpressionWrapper(
    F("fecha_entrega") - F("fecha_recepcion"), output_field=DurationField()
)


def en_rango(campo, rango):
    """Condición «``campo`` cae dentro del rango» (``fin`` excluido)."""
    return Q(**{f"{campo}__gte": rango.inicio, f"{campo}__lt": rango.fin})


def _ids(consulta):
    """Llaves de las órdenes visibles, para usarlas como subconsulta."""
    return consulta.order_by().values("pk")


# ---------------------------------------------------------------------------
# Expresiones de los indicadores (se combinan en un solo ``aggregate``)
# ---------------------------------------------------------------------------


def contar_abiertas():
    return Count("pk", filter=ABIERTA)


def contar_abiertas_en(momento):
    """Órdenes que estaban abiertas en ``momento``: ya recibidas y todavía sin
    entregar ni devolver (las cerradas guardan su fecha de entrega)."""
    return Count(
        "pk",
        filter=Q(fecha_recepcion__lt=momento)
        & (Q(fecha_entrega__isnull=True) | Q(fecha_entrega__gte=momento)),
    )


def sumar_cobrado(rango):
    """Costo final de las órdenes entregadas y devueltas dentro del rango."""
    return Sum(
        "costo_final", filter=COBRADA & en_rango("fecha_entrega", rango), default=CERO
    )


def promediar_duracion(rango):
    """Tiempo promedio de recepción a entrega, solo de órdenes entregadas."""
    return Avg(
        DURACION, filter=Q(estado=Estado.ENTREGADO) & en_rango("fecha_entrega", rango)
    )


def contar_recibidas(rango):
    return Count("pk", filter=en_rango("fecha_recepcion", rango))


def contar_cotizaciones_pendientes():
    """Órdenes en revisión con la cotización todavía sin respuesta."""
    return Count(
        "pk", filter=Q(estado=Estado.REVISION, cotizacion__aprobada__isnull=True)
    )


def contar_en_estados(*estados):
    return Count("pk", filter=Q(estado__in=estados))


def contar_vencidas(hoy):
    """Abiertas con fecha estimada de entrega anterior a hoy."""
    return Count("pk", filter=ABIERTA & Q(fecha_entrega_estimada__lt=hoy))


def contar_urgentes_abiertas():
    return Count("pk", filter=ABIERTA & Q(prioridad=Prioridad.URGENTE))


def resumir_ordenes(consulta, **agregados):
    """Calcula todos los ``agregados`` sobre ``consulta`` en una sola consulta."""
    return consulta.order_by().aggregate(**agregados)


def promediar_calificaciones(consulta, **rangos):
    """Puntuación promedio de las calificaciones hechas dentro de cada rango.

    ``rangos`` con nombre: ``promediar_calificaciones(c, actual=r1, anterior=r2)``.
    Una sola consulta.
    """
    return Calificacion.objects.filter(orden__in=_ids(consulta)).aggregate(
        **{
            nombre: Avg("puntuacion", filter=en_rango("fecha", rango))
            for nombre, rango in rangos.items()
        }
    )


def contar_terminadas(consulta, **rangos):
    """Órdenes que pasaron a ``terminado`` dentro de cada rango, según la
    bitácora de estados. Una sola consulta."""
    return HistorialEstado.objects.filter(
        orden__in=_ids(consulta), estado_nuevo=Estado.TERMINADO
    ).aggregate(
        **{
            nombre: Count("orden", distinct=True, filter=en_rango("fecha", rango))
            for nombre, rango in rangos.items()
        }
    )


# ---------------------------------------------------------------------------
# Series del dashboard
# ---------------------------------------------------------------------------


def ordenes_por_dia(consulta, rango):
    """``{fecha: número de órdenes recibidas}`` (solo días con órdenes)."""
    filas = (
        consulta.filter(en_rango("fecha_recepcion", rango))
        .annotate(dia=TruncDate("fecha_recepcion"))
        .order_by()
        .values("dia")
        .annotate(valor=Count("pk"))
    )
    return {fila["dia"]: fila["valor"] for fila in filas}


def cobrado_por_dia(consulta, rango):
    """``{fecha: {"reparaciones", "diagnosticos"}}`` por día de entrega (solo
    días con cobros). Reparaciones: entregadas; diagnósticos: devueltas."""
    filas = (
        consulta.filter(COBRADA & en_rango("fecha_entrega", rango))
        .annotate(dia=TruncDate("fecha_entrega"))
        .order_by()
        .values("dia")
        .annotate(
            reparaciones=Sum(
                "costo_final", filter=Q(estado=Estado.ENTREGADO), default=CERO
            ),
            diagnosticos=Sum(
                "costo_final", filter=Q(estado=Estado.DEVUELTO), default=CERO
            ),
        )
    )
    return {
        fila["dia"]: {
            "reparaciones": fila["reparaciones"],
            "diagnosticos": fila["diagnosticos"],
        }
        for fila in filas
    }


def ordenes_por_estado(consulta, rango):
    """``{estado: número}`` de las órdenes recibidas en el rango, por su estado actual."""
    filas = (
        consulta.filter(en_rango("fecha_recepcion", rango))
        .order_by()
        .values("estado")
        .annotate(valor=Count("pk"))
    )
    return {fila["estado"]: fila["valor"] for fila in filas}


def actividad_reciente(consulta, limite=10):
    """Últimos cambios de estado de las órdenes visibles, del más reciente al
    más antiguo. Una sola consulta."""
    return list(
        HistorialEstado.objects.filter(orden__in=_ids(consulta))
        .order_by("-fecha", "-id")
        .values(
            "orden__folio",
            "estado_nuevo",
            "fecha",
            "usuario__first_name",
            "usuario__last_name",
            "usuario__username",
        )[:limite]
    )


# ---------------------------------------------------------------------------
# Reportes (11.2)
# ---------------------------------------------------------------------------

CAMPOS_DEL_TECNICO = (
    "tecnico",
    "tecnico__first_name",
    "tecnico__last_name",
    "tecnico__username",
)


def ordenes_por_tecnico(consulta, rango):
    """Por técnico: recibidas, terminadas, entregadas y abiertas del rango.

    - ``recibidas``: recibidas en el rango.
    - ``terminadas``: pasaron a ``terminado`` en el rango (bitácora de estados).
    - ``entregadas``: entregadas en el rango.
    - ``abiertas``: de las recibidas en el rango, las que siguen abiertas.

    Solo técnicos con algún número distinto de cero. Una sola consulta.
    """
    recibida = en_rango("fecha_recepcion", rango)
    filas = (
        consulta.filter(tecnico__isnull=False)
        .order_by()
        .values(*CAMPOS_DEL_TECNICO)
        .annotate(
            recibidas=Count("pk", distinct=True, filter=recibida),
            terminadas=Count(
                "pk",
                distinct=True,
                filter=Q(historial__estado_nuevo=Estado.TERMINADO)
                & en_rango("historial__fecha", rango),
            ),
            entregadas=Count(
                "pk",
                distinct=True,
                filter=Q(estado=Estado.ENTREGADO) & en_rango("fecha_entrega", rango),
            ),
            abiertas=Count("pk", distinct=True, filter=recibida & ABIERTA),
        )
        .filter(
            Q(recibidas__gt=0)
            | Q(terminadas__gt=0)
            | Q(entregadas__gt=0)
            | Q(abiertas__gt=0)
        )
    )
    return list(filas)


def tecnicos_activos(excluir=()):
    """Técnicos activos (por su grupo), sin los de ``excluir``. Una sola consulta."""
    return list(
        Usuario.objects.filter(groups__name=GRUPO_POR_ROL[Rol.TECNICO], is_active=True)
        .exclude(pk__in=list(excluir))
        .order_by()
        .values("id", "first_name", "last_name", "username")
    )


def _entregadas_en(consulta, rango):
    return consulta.filter(
        Q(estado=Estado.ENTREGADO) & en_rango("fecha_entrega", rango)
    ).order_by()


def tiempo_por_tipo_de_equipo(consulta, rango):
    """Duración promedio y número de órdenes entregadas en el rango, por tipo de equipo."""
    return list(
        _entregadas_en(consulta, rango)
        .values("equipo__tipo")
        .annotate(promedio=Avg(DURACION), ordenes=Count("pk"))
        .order_by("equipo__tipo")
    )


def tiempo_por_tecnico(consulta, rango):
    """Duración promedio y número de órdenes entregadas en el rango, por técnico."""
    return list(
        _entregadas_en(consulta, rango)
        .filter(tecnico__isnull=False)
        .values(*CAMPOS_DEL_TECNICO)
        .annotate(promedio=Avg(DURACION), ordenes=Count("pk"))
    )


def totales_de_ingresos(consulta, rango):
    """Totales del rango: reparaciones (entregadas), diagnósticos (devueltas) y
    uno por método de pago. Una sola consulta."""
    cobradas = COBRADA & en_rango("fecha_entrega", rango)
    agregados = {
        "reparaciones": Sum(
            "costo_final",
            filter=cobradas & Q(estado=Estado.ENTREGADO),
            default=CERO,
        ),
        "diagnosticos": Sum(
            "costo_final", filter=cobradas & Q(estado=Estado.DEVUELTO), default=CERO
        ),
    }
    for metodo in MetodoPago:
        agregados[f"metodo_{metodo.value}"] = Sum(
            "costo_final", filter=cobradas & Q(metodo_pago=metodo), default=CERO
        )
    return resumir_ordenes(consulta, **agregados)


def fallas_frecuentes(consulta, rango):
    """Órdenes recibidas en el rango por categoría de falla y tipo de equipo,
    de la combinación más frecuente a la menos frecuente. Una sola consulta."""
    return list(
        consulta.filter(en_rango("fecha_recepcion", rango))
        .order_by()
        .values("categoria_falla", "equipo__tipo")
        .annotate(total=Count("pk"))
        .order_by("-total", "categoria_falla", "equipo__tipo")
    )

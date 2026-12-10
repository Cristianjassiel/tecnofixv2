"""Cálculo manual de cada indicador y reporte, para compararlo con la API.

Es deliberadamente distinto del código de la app: recorre las órdenes en
Python, una por una, y cuenta días con ``timezone.localdate``. Si los dos
caminos dan lo mismo con los datos de demostración, la agregación en la base
es correcta.
"""

from collections import Counter, defaultdict
from datetime import timedelta
from decimal import Decimal

from django.utils import timezone

from apps.ordenes.models import Calificacion, Estado, HistorialEstado, OrdenServicio

CERRADOS = (Estado.ENTREGADO, Estado.DEVUELTO)


def dia(momento):
    return timezone.localdate(momento) if momento else None


def dentro(momento, desde, hasta):
    return momento is not None and desde <= dia(momento) <= hasta


def periodo(nombre, hoy):
    inicio = {
        "7d": hoy - timedelta(days=6),
        "30d": hoy - timedelta(days=29),
        "mes": hoy.replace(day=1),
        "anio": hoy.replace(month=1, day=1),
    }[nombre]
    return inicio, hoy


def anterior(desde, hasta):
    dias = (hasta - desde).days + 1
    return desde - timedelta(days=dias), desde - timedelta(days=1)


def variacion(actual, previo):
    if actual is None or previo is None or previo == 0:
        return None
    return round((actual - previo) / previo, 4)


def ordenes(tecnico=None):
    todas = list(
        OrdenServicio.objects.select_related("equipo", "cotizacion", "tecnico").all()
    )
    if tecnico is not None:
        todas = [orden for orden in todas if orden.tecnico_id == tecnico.pk]
    return todas


def _cotizacion_pendiente(orden):
    cotizacion = getattr(orden, "cotizacion", None)
    return (
        orden.estado == Estado.REVISION
        and cotizacion is not None
        and cotizacion.aprobada is None
    )


def abiertas_al_inicio(lista, desde):
    total = 0
    for orden in lista:
        recibida_antes = dia(orden.fecha_recepcion) < desde
        seguia_abierta = (
            orden.fecha_entrega is None or dia(orden.fecha_entrega) >= desde
        )
        if recibida_antes and seguia_abierta:
            total += 1
    return total


def cobrado(lista, desde, hasta):
    total = Decimal(0)
    for orden in lista:
        if orden.estado in CERRADOS and dentro(orden.fecha_entrega, desde, hasta):
            total += orden.costo_final
    return float(total)


def tiempo_promedio(lista, desde, hasta):
    dias = [
        (orden.fecha_entrega - orden.fecha_recepcion).total_seconds() / 86400
        for orden in lista
        if orden.estado == Estado.ENTREGADO
        and dentro(orden.fecha_entrega, desde, hasta)
    ]
    return round(sum(dias) / len(dias), 1) if dias else None


def calificacion_promedio(desde, hasta):
    puntos = [
        calificacion.puntuacion
        for calificacion in Calificacion.objects.all()
        if dentro(calificacion.fecha, desde, hasta)
    ]
    return round(sum(puntos) / len(puntos), 1) if puntos else None


def indicadores_del_administrador(nombre_del_periodo, hoy):
    desde, hasta = periodo(nombre_del_periodo, hoy)
    antes = anterior(desde, hasta)
    lista = ordenes()
    abiertas = sum(1 for orden in lista if orden.estado not in CERRADOS)
    ingresos = cobrado(lista, desde, hasta)
    tiempo = tiempo_promedio(lista, desde, hasta)
    estrellas = calificacion_promedio(desde, hasta)
    return {
        # Sin variación por decisión de Cristian: lo que hay ahora no depende del periodo.
        "ordenesAbiertas": (abiertas, None),
        "ingresos": (ingresos, variacion(ingresos, cobrado(lista, *antes))),
        "tiempoPromedio": (tiempo, variacion(tiempo, tiempo_promedio(lista, *antes))),
        "calificacionPromedio": (
            estrellas,
            variacion(estrellas, calificacion_promedio(*antes)),
        ),
        "cotizacionesPendientes": (
            sum(1 for orden in lista if _cotizacion_pendiente(orden)),
            None,
        ),
    }


def indicadores_de_recepcion(hoy):
    lista = ordenes()
    ayer = hoy - timedelta(days=1)
    recibidas_hoy = sum(1 for orden in lista if dia(orden.fecha_recepcion) == hoy)
    recibidas_ayer = sum(1 for orden in lista if dia(orden.fecha_recepcion) == ayer)
    cobrado_hoy = cobrado(lista, hoy, hoy)
    return {
        "listasParaEntregar": (
            sum(
                1
                for orden in lista
                if orden.estado in (Estado.TERMINADO, Estado.RECHAZADO)
            ),
            None,
        ),
        "cotizacionesPendientes": (
            sum(1 for orden in lista if _cotizacion_pendiente(orden)),
            None,
        ),
        "fechaVencida": (
            sum(
                1
                for orden in lista
                if orden.estado not in CERRADOS and orden.fecha_entrega_estimada < hoy
            ),
            None,
        ),
        "recibidasHoy": (recibidas_hoy, variacion(recibidas_hoy, recibidas_ayer)),
        "cobradoHoy": (cobrado_hoy, variacion(cobrado_hoy, cobrado(lista, ayer, ayer))),
    }


def terminadas(tecnico, desde, hasta):
    folios = set()
    for cambio in HistorialEstado.objects.select_related("orden"):
        if (
            cambio.orden.tecnico_id == tecnico.pk
            and cambio.estado_nuevo == Estado.TERMINADO
            and dentro(cambio.fecha, desde, hasta)
        ):
            folios.add(cambio.orden.folio)
    return len(folios)


def indicadores_del_tecnico(tecnico, nombre_del_periodo, hoy):
    desde, hasta = periodo(nombre_del_periodo, hoy)
    lista = ordenes(tecnico)
    abiertas = [orden for orden in lista if orden.estado not in CERRADOS]
    hechas = terminadas(tecnico, desde, hasta)
    return {
        "misAbiertas": (
            len(abiertas),
            variacion(len(abiertas), abiertas_al_inicio(lista, desde)),
        ),
        "misUrgentes": (
            sum(1 for orden in abiertas if orden.prioridad == "urgente"),
            None,
        ),
        "porDiagnosticar": (
            sum(
                1
                for orden in lista
                if orden.estado in (Estado.RECIBIDO, Estado.DIAGNOSTICO)
            ),
            None,
        ),
        "enReparacion": (
            sum(1 for orden in lista if orden.estado == Estado.ARREGLANDO),
            None,
        ),
        "terminadasEnPeriodo": (
            hechas,
            variacion(hechas, terminadas(tecnico, *anterior(desde, hasta))),
        ),
    }


def ordenes_por_estado(lista, desde, hasta):
    conteo = Counter(
        orden.estado for orden in lista if dentro(orden.fecha_recepcion, desde, hasta)
    )
    return {estado.value: conteo.get(estado.value, 0) for estado in Estado}


def ordenes_por_dia(lista, desde, hasta):
    conteo = Counter(
        dia(orden.fecha_recepcion)
        for orden in lista
        if dentro(orden.fecha_recepcion, desde, hasta)
    )
    return conteo


def ingresos_por_dia(lista, desde, hasta):
    por_dia = defaultdict(lambda: {"reparaciones": 0.0, "diagnosticos": 0.0})
    for orden in lista:
        if orden.estado in CERRADOS and dentro(orden.fecha_entrega, desde, hasta):
            clave = (
                "reparaciones" if orden.estado == Estado.ENTREGADO else "diagnosticos"
            )
            por_dia[dia(orden.fecha_entrega)][clave] += float(orden.costo_final)
    return por_dia


def nombre(usuario):
    return usuario.get_full_name() or usuario.username

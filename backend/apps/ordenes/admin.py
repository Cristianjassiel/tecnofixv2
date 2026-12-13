"""Panel de administración de órdenes (sección 6.3).

Todo lo de las órdenes es de solo lectura en el panel: la orden (con su
estado), la cotización, la calificación, las evidencias, el historial de
estados y el contador de folios. Así nadie se salta la máquina de estados ni
borra el rastro; los cambios se hacen por la API.
"""

from django.contrib import admin

from apps.core.admin import SoloLecturaAdmin, SoloLecturaEnLinea
from apps.ordenes.models import (
    AccesorioDeOrden,
    Calificacion,
    ContadorFolio,
    Cotizacion,
    EvidenciaFoto,
    HistorialEstado,
    OrdenServicio,
)


class HistorialEnLinea(SoloLecturaEnLinea):
    model = HistorialEstado
    fields = ("fecha", "estado_anterior", "estado_nuevo", "usuario", "comentario")


class AccesoriosEnLinea(SoloLecturaEnLinea):
    model = AccesorioDeOrden
    fields = ("accesorio",)
    show_change_link = False


class CotizacionEnLinea(SoloLecturaEnLinea):
    model = Cotizacion
    fields = (
        "servicio",
        "costo_refaccion",
        "costo_mano_obra",
        "cargo_diagnostico",
        "aprobada",
        "fecha_creacion",
        "fecha_respuesta",
    )


@admin.register(OrdenServicio)
class OrdenServicioAdmin(SoloLecturaAdmin):
    list_display = (
        "folio",
        "estado",
        "prioridad",
        "equipo",
        "tecnico",
        "fecha_recepcion",
        "fecha_entrega_estimada",
    )
    list_filter = (
        "estado",
        "prioridad",
        "categoria_falla",
        "tecnico",
        "fecha_recepcion",
    )
    search_fields = (
        "=folio",
        "equipo__numero_serie",
        "equipo__cliente__nombre_completo",
        "falla_reportada",
    )
    date_hierarchy = "fecha_recepcion"
    list_select_related = ("equipo", "tecnico")
    inlines = (AccesoriosEnLinea, CotizacionEnLinea, HistorialEnLinea)


@admin.register(Cotizacion)
class CotizacionAdmin(SoloLecturaAdmin):
    list_display = (
        "orden",
        "servicio",
        "costo_refaccion",
        "costo_mano_obra",
        "cargo_diagnostico",
        "aprobada",
        "fecha_creacion",
    )
    list_filter = ("aprobada", "fecha_creacion")
    search_fields = ("=orden__folio", "servicio__nombre")
    list_select_related = ("orden", "servicio")


@admin.register(HistorialEstado)
class HistorialEstadoAdmin(SoloLecturaAdmin):
    list_display = ("fecha", "orden", "estado_anterior", "estado_nuevo", "usuario")
    list_filter = ("estado_nuevo", "fecha")
    search_fields = ("=orden__folio", "usuario__username", "comentario")
    date_hierarchy = "fecha"
    list_select_related = ("orden", "usuario")


@admin.register(EvidenciaFoto)
class EvidenciaFotoAdmin(SoloLecturaAdmin):
    list_display = ("orden", "momento", "fecha")
    list_filter = ("momento", "fecha")
    search_fields = ("=orden__folio",)
    list_select_related = ("orden",)


@admin.register(Calificacion)
class CalificacionAdmin(SoloLecturaAdmin):
    list_display = ("orden", "puntuacion", "fecha")
    list_filter = ("puntuacion", "fecha")
    search_fields = ("=orden__folio", "comentario")
    list_select_related = ("orden",)


@admin.register(ContadorFolio)
class ContadorFolioAdmin(SoloLecturaAdmin):
    list_display = ("valor",)

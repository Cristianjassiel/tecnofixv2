"""MARCADOR PROVISIONAL del arquitecto (fase B1). Pasa al agente de reportes en B3."""

from django.urls import path

from . import views

urlpatterns = [
    path("dashboard/resumen/", views.VistaResumen.as_view(), name="dashboard-resumen"),
    path(
        "reportes/ordenes-por-tecnico/",
        views.VistaOrdenesPorTecnico.as_view(),
        name="reporte-ordenes-por-tecnico",
    ),
    path(
        "reportes/tiempo-promedio/",
        views.VistaTiempoPromedio.as_view(),
        name="reporte-tiempo-promedio",
    ),
    path("reportes/ingresos/", views.VistaIngresos.as_view(), name="reporte-ingresos"),
    path(
        "reportes/fallas-frecuentes/",
        views.VistaFallasFrecuentes.as_view(),
        name="reporte-fallas-frecuentes",
    ),
]

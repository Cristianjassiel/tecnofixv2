"""Rutas del catálogo: /api/servicios/ y /api/accesorios/ (sección 10)."""

from rest_framework.routers import SimpleRouter

from . import views

enrutador = SimpleRouter(use_regex_path=False)
enrutador.register("servicios", views.ServicioViewSet, basename="servicio")
enrutador.register("accesorios", views.AccesorioViewSet, basename="accesorio")

urlpatterns = enrutador.urls

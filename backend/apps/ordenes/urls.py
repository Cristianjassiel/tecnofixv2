"""Rutas de órdenes y de la bitácora de estados (sección 9.3)."""

from rest_framework.routers import SimpleRouter

from . import views

enrutador = SimpleRouter(use_regex_path=False)
enrutador.register("ordenes", views.OrdenViewSet, basename="orden")
enrutador.register("bitacora", views.BitacoraViewSet, basename="bitacora")

urlpatterns = enrutador.urls

"""MARCADOR PROVISIONAL del arquitecto (fase B1). Pasa al agente de flujo de órdenes en B3."""

from rest_framework.routers import SimpleRouter

from . import views

enrutador = SimpleRouter(use_regex_path=False)
enrutador.register("ordenes", views.OrdenViewSet, basename="orden")
enrutador.register("bitacora", views.BitacoraViewSet, basename="bitacora")

urlpatterns = enrutador.urls

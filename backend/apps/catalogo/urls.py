"""MARCADOR PROVISIONAL del arquitecto (fase B1). Pasa al agente CRUD de catálogo en B3."""

from rest_framework.routers import SimpleRouter

from . import views

enrutador = SimpleRouter(use_regex_path=False)
enrutador.register("servicios", views.ServicioViewSet, basename="servicio")
enrutador.register("accesorios", views.AccesorioViewSet, basename="accesorio")

urlpatterns = enrutador.urls

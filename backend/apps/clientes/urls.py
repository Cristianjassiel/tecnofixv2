"""MARCADOR PROVISIONAL del arquitecto (fase B1). Pasa al agente CRUD de clientes en B3."""

from rest_framework.routers import SimpleRouter

from . import views

enrutador = SimpleRouter(use_regex_path=False)
enrutador.register("clientes", views.ClienteViewSet, basename="cliente")
enrutador.register("equipos", views.EquipoViewSet, basename="equipo")

urlpatterns = enrutador.urls

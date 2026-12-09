"""MARCADOR PROVISIONAL del arquitecto (fase B1). Pasa al agente de autenticación en B3."""

from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

enrutador = SimpleRouter(use_regex_path=False)
enrutador.register("usuarios", views.UsuarioViewSet, basename="usuario")
enrutador.register("tecnicos", views.TecnicoViewSet, basename="tecnico")
enrutador.register("auditoria", views.AuditoriaViewSet, basename="auditoria")

urlpatterns = [
    path("auth/csrf/", views.VistaCsrf.as_view(), name="auth-csrf"),
    path("auth/login/", views.VistaLogin.as_view(), name="auth-login"),
    path("auth/logout/", views.VistaLogout.as_view(), name="auth-logout"),
    path("auth/me/", views.VistaMe.as_view(), name="auth-me"),
    path("auth/recuperar/", views.VistaRecuperar.as_view(), name="auth-recuperar"),
    path(
        "auth/recuperar/confirmar/",
        views.VistaConfirmarRecuperacion.as_view(),
        name="auth-recuperar-confirmar",
    ),
    *enrutador.urls,
]

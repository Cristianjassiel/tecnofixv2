"""Rutas generales. Todo lo de la API vive bajo /api/ (sección 5.1)."""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

from apps.core.salud import VistaSalud

urlpatterns = [
    path("django-admin/", admin.site.urls),
    path("api/salud/", VistaSalud.as_view(), name="salud"),
    path("api/", include("apps.cuentas.urls")),
    path("api/", include("apps.clientes.urls")),
    path("api/", include("apps.catalogo.urls")),
    path("api/", include("apps.ordenes.urls")),
    path("api/", include("apps.reportes.urls")),
]

# Documentación viva solo en desarrollo (sección 5.6).
if settings.DEBUG:
    from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

    urlpatterns += [
        path("api/schema/", SpectacularAPIView.as_view(), name="esquema"),
        path(
            "api/docs/",
            SpectacularSwaggerView.as_view(url_name="esquema"),
            name="documentacion",
        ),
    ]
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

handler400 = "apps.core.errores.error_400"
handler403 = "apps.core.errores.error_403"
handler404 = "apps.core.errores.error_404"
handler500 = "apps.core.errores.error_500"

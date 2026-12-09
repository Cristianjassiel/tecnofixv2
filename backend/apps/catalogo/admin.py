"""Panel de administración del catálogo (sección 6.3).

Servicios y accesorios no se borran: un servicio se desactiva (sección 10).
En un servicio existente, los precios y ``activo`` son de solo lectura en el
panel: esos cambios van por la API, que los registra en la bitácora (8.6).
"""

from django.contrib import admin

from apps.catalogo.models import Accesorio, Servicio


class SinBorradoAdmin(admin.ModelAdmin):
    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Servicio)
class ServicioAdmin(SinBorradoAdmin):
    list_display = (
        "nombre",
        "tipo_equipo",
        "precio_refaccion",
        "precio_mano_obra",
        "activo",
    )
    list_filter = ("tipo_equipo", "activo")
    search_fields = ("nombre",)

    # Cambiar precios o activar/desactivar deja rastro en la bitácora de
    # seguridad (8.6) y eso lo hace la API del catálogo, no el panel. Al dar de
    # alta un servicio sí se capturan sus precios.
    CAMPOS_SOLO_DESDE_LA_API = ("precio_refaccion", "precio_mano_obra", "activo")

    def get_readonly_fields(self, request, obj=None):
        campos = super().get_readonly_fields(request, obj)
        if obj is None:
            return campos
        return (*campos, *self.CAMPOS_SOLO_DESDE_LA_API)


@admin.register(Accesorio)
class AccesorioAdmin(SinBorradoAdmin):
    list_display = ("nombre",)
    search_fields = ("nombre",)

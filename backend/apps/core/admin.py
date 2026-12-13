"""Panel de administración de la bitácora de seguridad (sección 6.3).

Es de solo lectura: nadie la edita ni la borra desde el panel, para no borrar
el rastro. Solo se escribe con ``registrar_auditoria()``.
"""

from django.contrib import admin

from apps.core.models import RegistroAuditoria


class SoloLecturaAdmin(admin.ModelAdmin):
    """Se puede consultar, pero no agregar, editar ni borrar."""

    def has_add_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


class SoloLecturaEnLinea(admin.TabularInline):
    """Tabla en línea que solo se consulta."""

    extra = 0
    can_delete = False
    show_change_link = True

    def has_add_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(RegistroAuditoria)
class RegistroAuditoriaAdmin(SoloLecturaAdmin):
    list_display = (
        "fecha",
        "accion",
        "usuario_texto",
        "objeto_tipo",
        "objeto_id",
        "ip",
    )
    list_filter = ("accion", "fecha")
    search_fields = ("usuario_texto", "objeto_tipo", "objeto_id")
    date_hierarchy = "fecha"
    list_select_related = ("usuario",)

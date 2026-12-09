"""Panel de administración de clientes y equipos (sección 6.3).

Son editables. Borrar un cliente con equipos, o un equipo con órdenes, lo
impide la base (``PROTECT``).
"""

from django.contrib import admin

from apps.clientes.models import Cliente, Equipo


class EquipoEnLinea(admin.TabularInline):
    model = Equipo
    extra = 0
    show_change_link = True
    fields = ("tipo", "marca", "modelo", "numero_serie", "color")


@admin.register(Cliente)
class ClienteAdmin(admin.ModelAdmin):
    list_display = (
        "nombre_completo",
        "telefono",
        "correo",
        "usuario",
        "fecha_registro",
    )
    list_filter = (("usuario", admin.EmptyFieldListFilter), "fecha_registro")
    search_fields = ("nombre_completo", "telefono", "correo")
    autocomplete_fields = ("usuario",)
    date_hierarchy = "fecha_registro"
    list_select_related = ("usuario",)
    inlines = (EquipoEnLinea,)


@admin.register(Equipo)
class EquipoAdmin(admin.ModelAdmin):
    list_display = ("numero_serie", "tipo", "marca", "modelo", "color", "cliente")
    list_filter = ("tipo", "marca")
    search_fields = ("numero_serie", "marca", "modelo", "cliente__nombre_completo")
    autocomplete_fields = ("cliente",)
    list_select_related = ("cliente",)

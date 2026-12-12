"""Panel de administración de clientes y equipos (sección 6.3).

Son editables. Borrar un cliente con equipos, o un equipo con órdenes, lo
impide la base (``PROTECT``). Tampoco se borra un cliente con su cuenta del
portal activa. Dos campos solo se consultan: la cuenta ligada a un cliente, que
se cambia por la API para que deje rastro (8.6), y el cliente de un equipo con
órdenes, porque con él cambiarían de dueño sus órdenes.
"""

from django import forms
from django.contrib import admin

from apps.clientes.models import (
    MENSAJE_SERIE_REPETIDA_DEL_CLIENTE,
    Cliente,
    Equipo,
)


class EquipoFormulario(forms.ModelForm):
    """Pasa la serie a mayúsculas y avisa junto a su campo si está repetida.

    Django no revisa por sí solo una restricción si uno de sus campos no se
    edita en el formulario: el cliente, en los equipos en línea y en un equipo
    con órdenes. Sin esto, la base lo rechazaría con un error 500.
    """

    def clean_numero_serie(self):
        # Antes de revisar el modelo: así la restricción de mayúsculas la acepta
        # y el máximo se mide sobre lo que se guarda («ß» pasa a ser «SS»).
        return self.cleaned_data["numero_serie"].upper()

    def clean(self):
        datos = super().clean()
        serie = self.cleaned_data.get("numero_serie")
        if "cliente" in self.fields:
            cliente = self.cleaned_data.get("cliente")
        else:
            cliente = self.instance.cliente
        if serie and cliente is not None and cliente.pk is not None:
            repetidos = Equipo.objects.filter(
                cliente=cliente, numero_serie=serie
            ).exclude(pk=self.instance.pk)
            if repetidos.exists():
                self.add_error("numero_serie", MENSAJE_SERIE_REPETIDA_DEL_CLIENTE)
        return datos


class EquiposDelCliente(forms.BaseInlineFormSet):
    """Revisa que dos filas de la misma ficha no lleven la misma serie."""

    def clean(self):
        super().clean()
        vistas = set()
        for formulario in self.forms:
            datos = getattr(formulario, "cleaned_data", {})
            serie = datos.get("numero_serie")
            if not serie or datos.get(forms.formsets.DELETION_FIELD_NAME):
                continue
            if serie in vistas:
                formulario.add_error("numero_serie", MENSAJE_SERIE_REPETIDA_DEL_CLIENTE)
            vistas.add(serie)


class EquipoEnLinea(admin.TabularInline):
    model = Equipo
    form = EquipoFormulario
    formset = EquiposDelCliente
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
    readonly_fields = ("usuario",)
    date_hierarchy = "fecha_registro"
    list_select_related = ("usuario",)
    inlines = (EquipoEnLinea,)

    def get_deleted_objects(self, objs, request):
        # Lo usan el borrado de uno y el de lote: si algo está protegido, Django
        # lo muestra y no borra ninguno.
        borrados, conteo, permisos, protegidos = super().get_deleted_objects(
            objs, request
        )
        con_cuenta_activa = Cliente.objects.filter(
            pk__in=[cliente.pk for cliente in objs], usuario__is_active=True
        )
        avisos = [
            f"{cliente}: su cuenta del portal está activa. Desactívala primero "
            "desde la aplicación."
            for cliente in con_cuenta_activa
        ]
        return borrados, conteo, permisos, [*protegidos, *avisos]


@admin.register(Equipo)
class EquipoAdmin(admin.ModelAdmin):
    form = EquipoFormulario
    list_display = ("numero_serie", "tipo", "marca", "modelo", "color", "cliente")
    list_filter = ("tipo", "marca")
    search_fields = ("numero_serie", "marca", "modelo", "cliente__nombre_completo")
    autocomplete_fields = ("cliente",)
    list_select_related = ("cliente",)

    def get_readonly_fields(self, request, obj=None):
        campos = super().get_readonly_fields(request, obj)
        if obj is not None and obj.ordenes.exists():
            return (*campos, "cliente")
        return campos

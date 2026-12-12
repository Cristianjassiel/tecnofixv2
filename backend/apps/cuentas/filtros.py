"""Búsqueda, filtros y orden de usuarios y de la bitácora de seguridad (5.3).

Usuarios: tabla 7.4 del documento del frontend (búsqueda por nombre, usuario y
correo; filtros rol y activo; orden por nombre, usuario y rol). Bitácora de
seguridad: tabla 7.6 y sección 8.6 (filtros acción, usuario, desde, hasta y
búsqueda; lo más reciente primero).
"""

import django_filters
from django_filters.constants import EMPTY_VALUES
from rest_framework.exceptions import ValidationError

from apps.core.filtros import FiltroBusqueda
from apps.core.models import AccionAuditoria, RegistroAuditoria
from apps.cuentas.models import GRUPO_POR_ROL, Rol, Usuario

MENSAJE_RANGO_INVALIDO = "La fecha final no puede ser anterior a la inicial."
MENSAJE_ACTIVO_INVALIDO = (
    "Elige un estado válido: activos (true o 1) o inactivos (false o 0)."
)

# Valores que acepta el filtro ``activo`` (QA-15): cualquier otro responde 400.
VALORES_DE_ACTIVO = {"true": True, "1": True, "false": False, "0": False}

# Parámetro de orden -> campos del modelo. El id desempata para que la
# paginación no repita ni salte usuarios con valores iguales.
ORDEN_DE_USUARIOS = {
    "nombre": ("first_name", "last_name"),
    "usuario": ("username",),
    "rol": ("groups__name",),
}


class OrdenDeUsuarios(django_filters.OrderingFilter):
    def __init__(self, *args, **kwargs):
        kwargs["fields"] = tuple((clave, clave) for clave in ORDEN_DE_USUARIOS)
        super().__init__(*args, **kwargs)

    def filter(self, queryset, value):
        if value in EMPTY_VALUES:
            return queryset
        campos = []
        for parametro in value:
            descendente = parametro.startswith("-")
            for campo in ORDEN_DE_USUARIOS[parametro.lstrip("-")]:
                campos.append(f"-{campo}" if descendente else campo)
        desempate = "-id" if campos[0].startswith("-") else "id"
        return queryset.order_by(*campos, desempate)


class FiltroUsuarios(django_filters.FilterSet):
    q = FiltroBusqueda(campos=["first_name", "last_name", "username", "email"])
    rol = django_filters.ChoiceFilter(choices=Rol.choices, method="filtrar_rol")
    # Texto y no ``BooleanFilter``: su widget convierte un valor desconocido en
    # «sin filtro» en vez de rechazarlo, y no acepta 1 ni 0.
    activo = django_filters.CharFilter(method="filtrar_activo")
    orden = OrdenDeUsuarios()

    class Meta:
        model = Usuario
        fields = ()

    def filtrar_rol(self, queryset, nombre, valor):
        return queryset.filter(groups__name=GRUPO_POR_ROL[Rol(valor)])

    def filtrar_activo(self, queryset, nombre, valor):
        # Sin el parámetro o vacío, django-filter ni siquiera llama a este método.
        if valor not in VALORES_DE_ACTIVO:
            raise ValidationError({"activo": MENSAJE_ACTIVO_INVALIDO})
        return queryset.filter(is_active=VALORES_DE_ACTIVO[valor])


class FiltroAuditoria(django_filters.FilterSet):
    accion = django_filters.ChoiceFilter(choices=AccionAuditoria.choices)
    usuario = django_filters.NumberFilter(field_name="usuario_id")
    desde = django_filters.DateFilter(field_name="fecha", lookup_expr="date__gte")
    hasta = django_filters.DateFilter(field_name="fecha", lookup_expr="date__lte")
    q = FiltroBusqueda(
        campos=[
            "usuario_texto",
            "usuario__first_name",
            "usuario__last_name",
            "objeto_tipo",
            "objeto_id",
        ]
    )

    class Meta:
        model = RegistroAuditoria
        fields = ()

    def filter_queryset(self, queryset):
        desde = self.form.cleaned_data.get("desde")
        hasta = self.form.cleaned_data.get("hasta")
        if desde and hasta and hasta < desde:
            raise ValidationError({"hasta": MENSAJE_RANGO_INVALIDO})
        return super().filter_queryset(queryset)

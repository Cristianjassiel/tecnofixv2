"""Búsqueda, filtros y orden del listado de servicios (secciones 5.3 y 10;
tabla 7.3 del documento del frontend)."""

from typing import ClassVar

import django_filters
from django import forms
from django_filters import rest_framework as filtros

from apps.catalogo.models import Servicio
from apps.core.esquema import OPCIONES_TIPO_EQUIPO
from apps.core.filtros import FiltroBusqueda


class OrdenConDesempate(django_filters.OrderingFilter):
    """Ordena por el campo pedido y desempata por nombre e id, para que la
    paginación sea estable cuando dos servicios tienen el mismo valor."""

    DESEMPATE = ("nombre", "id")

    def filter(self, queryset, value):
        queryset = super().filter(queryset, value)
        if not value:
            return queryset
        orden = list(queryset.query.order_by)
        campos = {campo.lstrip("-") for campo in orden}
        orden.extend(campo for campo in self.DESEMPATE if campo not in campos)
        return queryset.order_by(*orden)


class CampoActivo(forms.Field):
    """Acepta solo ``true``, ``1``, ``false`` y ``0``; cualquier otro valor es
    un error de validación (contratos.md 5.3). Vacío o ausente: no filtra."""

    VALORES: ClassVar[dict[str, bool]] = {
        "true": True,
        "1": True,
        "false": False,
        "0": False,
    }
    default_error_messages: ClassVar[dict[str, str]] = {
        "invalid": "Activo debe ser verdadero o falso."
    }

    def to_python(self, value):
        if value in self.empty_values:
            return None
        if value in (True, False):
            return value
        try:
            return self.VALORES[value]
        except (KeyError, TypeError) as error:
            raise forms.ValidationError(
                self.error_messages["invalid"], code="invalid"
            ) from error


class FiltroActivo(filtros.BooleanFilter):
    """Filtro booleano estricto: un valor no válido responde 400 en vez de
    ignorarse. Sigue siendo BooleanFilter para que el contrato lo describa
    como booleano. Usa un widget de texto plano porque el BooleanWidget de
    django-filter convierte los valores desconocidos en «sin filtro»."""

    field_class = CampoActivo

    def __init__(self, *args, **kwargs):
        kwargs.setdefault("widget", forms.TextInput)
        super().__init__(*args, **kwargs)


class ServicioFilterSet(filtros.FilterSet):
    q = FiltroBusqueda(campos=["nombre"])
    # Filtro de dos palabras: en camelCase, con el campo en snake_case (5.3).
    tipoEquipo = filtros.ChoiceFilter(
        field_name="tipo_equipo", choices=OPCIONES_TIPO_EQUIPO
    )
    activo = FiltroActivo(field_name="activo")
    orden = OrdenConDesempate(
        fields=(
            ("nombre", "nombre"),
            ("tipo_equipo", "tipoEquipo"),
            ("precio_refaccion", "precioRefaccion"),
            ("precio_mano_obra", "precioManoObra"),
        )
    )

    class Meta:
        model = Servicio
        fields = ()

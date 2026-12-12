"""Búsqueda, filtros y orden del listado de servicios (secciones 5.3 y 10;
tabla 7.3 del documento del frontend)."""

import django_filters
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


class ServicioFilterSet(filtros.FilterSet):
    q = FiltroBusqueda(campos=["nombre"])
    # Filtro de dos palabras: en camelCase, con el campo en snake_case (5.3).
    tipoEquipo = filtros.ChoiceFilter(
        field_name="tipo_equipo", choices=OPCIONES_TIPO_EQUIPO
    )
    activo = filtros.BooleanFilter(field_name="activo")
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

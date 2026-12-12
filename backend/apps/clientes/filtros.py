"""Búsqueda, filtros y orden de los listados de clientes y equipos (sección 5.3).

Los campos ordenables y el orden por defecto son los de las tablas 7.1 y 7.2
del documento del frontend.
"""

import django_filters
from django_filters.constants import EMPTY_VALUES

from apps.catalogo.models import TipoEquipo
from apps.core.filtros import FiltroBusqueda

from .models import Cliente, Equipo


class OrdenEstable(django_filters.OrderingFilter):
    """``orden`` con alias en camelCase; desempata por ``id`` para que la
    paginación no repita ni salte elementos con valores iguales."""

    def filter(self, queryset, value):
        if value in EMPTY_VALUES:
            return queryset
        campos = [self.get_ordering_value(parametro) for parametro in value]
        desempate = "-id" if campos and campos[0].startswith("-") else "id"
        return queryset.order_by(*campos, desempate)


class FiltroClientes(django_filters.FilterSet):
    q = FiltroBusqueda(campos=["nombre_completo", "telefono", "correo"])
    orden = OrdenEstable(
        fields=(
            ("nombre_completo", "nombreCompleto"),
            ("fecha_registro", "fechaRegistro"),
        )
    )

    class Meta:
        model = Cliente
        fields = ()


class FiltroEquipos(django_filters.FilterSet):
    q = FiltroBusqueda(campos=["marca", "modelo", "numero_serie"])
    cliente = django_filters.NumberFilter(field_name="cliente_id")
    tipo = django_filters.ChoiceFilter(choices=TipoEquipo.choices)
    orden = OrdenEstable(fields=(("marca", "marca"),))

    class Meta:
        model = Equipo
        fields = ()

"""Utilidades comunes de django-filter (sección 5.3)."""

from functools import reduce
from operator import or_

import django_filters
from django.db.models import Q

LONGITUD_MAXIMA_BUSQUEDA = 100


class FiltroBusqueda(django_filters.CharFilter):
    """Parámetro ``q``: busca el texto en varios campos a la vez (sin distinguir mayúsculas).

    Uso en un FilterSet::

        q = FiltroBusqueda(campos=["nombre_completo", "telefono", "correo"])
    """

    def __init__(self, *args, campos, **kwargs):
        if not campos:
            raise ValueError("FiltroBusqueda necesita al menos un campo.")
        self.campos = tuple(campos)
        kwargs.setdefault("max_length", LONGITUD_MAXIMA_BUSQUEDA)
        kwargs.setdefault("label", "Búsqueda libre")
        super().__init__(*args, **kwargs)

    def filter(self, queryset, value):
        texto = (value or "").strip()
        if not texto:
            return queryset
        condicion = reduce(
            or_, (Q(**{f"{campo}__icontains": texto}) for campo in self.campos)
        )
        return queryset.filter(condicion).distinct()

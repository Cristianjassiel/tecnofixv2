"""Filtros del listado de órdenes y de la bitácora de estados (secciones 5.3 y 9.3)."""

import django_filters
from django import forms
from django.utils import timezone
from django_filters.constants import EMPTY_VALUES

from apps.core.filtros import FiltroBusqueda

from .models import ESTADOS_CERRADOS, Estado, HistorialEstado, OrdenServicio, Prioridad

MENSAJE_RANGO_INVALIDO = "La fecha final no puede ser anterior a la inicial."


class FormularioConRango(forms.Form):
    """``hasta`` no puede ser anterior a ``desde``."""

    def clean(self):
        datos = super().clean()
        desde, hasta = datos.get("desde"), datos.get("hasta")
        if desde and hasta and hasta < desde:
            self.add_error("hasta", MENSAJE_RANGO_INVALIDO)
        return datos


ORDEN_POR_DEFECTO = ("-fecha_recepcion", "-folio", "-id")


class OrdenDeOrdenesEstable(django_filters.OrderingFilter):
    """``orden`` del listado con desempate por ``id`` (sección 5.3).

    Prioridad y fecha estimada repiten valores entre muchas órdenes; sin un
    desempate único, PostgreSQL puede devolver las órdenes empatadas en otro
    orden en cada página, y la paginación repite unas y salta otras. El
    desempate sigue la dirección del primer criterio. Sin ``orden`` se usa el
    orden por defecto (más recientes primero), también con desempate.
    """

    def filter(self, queryset, value):
        if value in EMPTY_VALUES:
            return queryset.order_by(*ORDEN_POR_DEFECTO)
        campos = [self.get_ordering_value(parametro) for parametro in value]
        desempate = "-id" if campos[0].startswith("-") else "id"
        return queryset.order_by(*campos, desempate)


class FiltroOrdenes(django_filters.FilterSet):
    q = FiltroBusqueda(
        campos=["folio", "equipo__cliente__nombre_completo", "equipo__numero_serie"]
    )
    folio = django_filters.NumberFilter(field_name="folio")
    cliente = django_filters.NumberFilter(field_name="equipo__cliente_id")
    serie = django_filters.CharFilter(
        field_name="equipo__numero_serie", lookup_expr="icontains", max_length=60
    )
    estado = django_filters.MultipleChoiceFilter(choices=Estado.choices)
    tecnico = django_filters.NumberFilter(field_name="tecnico_id")
    prioridad = django_filters.ChoiceFilter(choices=Prioridad.choices)
    desde = django_filters.DateFilter(
        field_name="fecha_recepcion", lookup_expr="date__gte"
    )
    hasta = django_filters.DateFilter(
        field_name="fecha_recepcion", lookup_expr="date__lte"
    )
    vencidas = django_filters.ChoiceFilter(
        choices=(("1", "Solo vencidas"),), method="filtrar_vencidas"
    )
    orden = OrdenDeOrdenesEstable(
        fields=(
            ("fecha_recepcion", "fechaRecepcion"),
            ("folio", "folio"),
            ("prioridad", "prioridad"),
            ("fecha_entrega_estimada", "fechaEntregaEstimada"),
        )
    )

    class Meta:
        model = OrdenServicio
        fields = ()
        form = FormularioConRango

    def filtrar_vencidas(self, consulta, nombre, valor):
        """Abiertas (ni entregadas ni devueltas) con fecha estimada anterior a hoy."""
        if valor != "1":
            return consulta
        return consulta.exclude(estado__in=ESTADOS_CERRADOS).filter(
            fecha_entrega_estimada__lt=timezone.localdate()
        )


class FiltroBitacora(django_filters.FilterSet):
    folio = django_filters.NumberFilter(field_name="orden__folio")
    usuario = django_filters.NumberFilter(field_name="usuario_id")
    estado = django_filters.ChoiceFilter(
        field_name="estado_nuevo", choices=Estado.choices
    )
    desde = django_filters.DateFilter(field_name="fecha", lookup_expr="date__gte")
    hasta = django_filters.DateFilter(field_name="fecha", lookup_expr="date__lte")

    class Meta:
        model = HistorialEstado
        fields = ()
        form = FormularioConRango

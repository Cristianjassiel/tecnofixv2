"""Serializers del catálogo: servicios y accesorios (documento técnico, sección 10).

Los campos se declaran uno por uno (sección 12, asignación masiva). Los límites
son los de la sección 6.1 y de la tabla 6.6 del documento del frontend; cada
mensaje nombra el campo con la etiqueta del formulario.

``campo_monto``, ``ServicioResumenSerializer`` y ``AccesorioSerializer`` los
importa también la app de órdenes: su forma no cambia sin avisar al orquestador.
"""

from decimal import Decimal

from rest_framework import serializers

from apps.catalogo.models import Accesorio, Servicio
from apps.core.esquema import OPCIONES_TIPO_EQUIPO

MONTO_MINIMO = Decimal(0)
MONTO_MAXIMO = Decimal(100000)


def campo_monto(**opciones):
    """Monto en pesos: de 0 a 100,000 con 2 decimales; en el JSON es número."""
    return serializers.DecimalField(
        max_digits=8,
        decimal_places=2,
        min_value=MONTO_MINIMO,
        max_value=MONTO_MAXIMO,
        **opciones,
    )


def _mensajes_de_monto(etiqueta):
    return {
        "required": f"{etiqueta} es obligatorio.",
        "null": f"{etiqueta} es obligatorio.",
        "invalid": f"{etiqueta} debe ser un número.",
        "min_value": f"{etiqueta} no puede ser menor que 0.",
        "max_value": f"{etiqueta} no puede ser mayor que 100,000.",
        "max_digits": f"{etiqueta} no puede ser mayor que 100,000.",
        "max_whole_digits": f"{etiqueta} no puede ser mayor que 100,000.",
        "max_decimal_places": f"{etiqueta} admite hasta 2 decimales.",
        "max_string_length": f"{etiqueta} no puede ser mayor que 100,000.",
    }


class ServicioSerializer(serializers.ModelSerializer):
    """Servicio del catálogo. `id` es de solo lectura: si llega, se ignora."""

    nombre = serializers.CharField(
        min_length=3,
        max_length=120,
        error_messages={
            "required": "Nombre del servicio es obligatorio.",
            "null": "Nombre del servicio es obligatorio.",
            "blank": "Nombre del servicio es obligatorio.",
            "invalid": "Nombre del servicio debe ser texto.",
            "min_length": "Nombre del servicio debe tener al menos 3 caracteres.",
            "max_length": "Nombre del servicio debe tener como máximo 120 caracteres.",
        },
    )
    tipo_equipo = serializers.ChoiceField(
        choices=OPCIONES_TIPO_EQUIPO,
        error_messages={
            "required": "Tipo de equipo es obligatorio.",
            "null": "Tipo de equipo es obligatorio.",
            "invalid_choice": "Tipo de equipo debe ser celular, laptop o tablet.",
        },
    )
    precio_refaccion = campo_monto(
        error_messages=_mensajes_de_monto("Precio de refacción")
    )
    precio_mano_obra = campo_monto(
        error_messages=_mensajes_de_monto("Precio de mano de obra")
    )
    activo = serializers.BooleanField(
        default=True,
        error_messages={
            "invalid": "Activo debe ser verdadero o falso.",
            "null": "Activo debe ser verdadero o falso.",
        },
    )

    class Meta:
        model = Servicio
        fields = (
            "id",
            "nombre",
            "tipo_equipo",
            "precio_refaccion",
            "precio_mano_obra",
            "activo",
        )
        read_only_fields = ("id",)


class ServicioResumenSerializer(serializers.Serializer):
    """Servicio del catálogo dentro de una cotización: `id` y `nombre`."""

    id = serializers.IntegerField()
    nombre = serializers.CharField()


class AccesorioSerializer(serializers.ModelSerializer):
    """Accesorio que el cliente deja con su equipo."""

    id = serializers.IntegerField()
    nombre = serializers.CharField()

    class Meta:
        model = Accesorio
        fields = ("id", "nombre")

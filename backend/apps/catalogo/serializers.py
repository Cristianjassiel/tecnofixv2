"""MARCADOR PROVISIONAL del arquitecto (fase B1).

Fija la forma de servicios y accesorios (sección 10) en el contrato. Pasa al
agente CRUD de catálogo en la fase B3, que lo reemplaza sin cambiar el JSON.
"""

from decimal import Decimal

from rest_framework import serializers

from apps.core.esquema import OPCIONES_TIPO_EQUIPO


def campo_monto(**opciones):
    """Monto en pesos: de 0 a 100,000 con 2 decimales; en el JSON es número."""
    return serializers.DecimalField(
        max_digits=8,
        decimal_places=2,
        min_value=Decimal(0),
        max_value=Decimal(100000),
        **opciones,
    )


class ServicioSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    nombre = serializers.CharField(min_length=3, max_length=120)
    tipo_equipo = serializers.ChoiceField(choices=OPCIONES_TIPO_EQUIPO)
    precio_refaccion = campo_monto()
    precio_mano_obra = campo_monto()
    activo = serializers.BooleanField(default=True)


class ServicioResumenSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    nombre = serializers.CharField()


class AccesorioSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    nombre = serializers.CharField()

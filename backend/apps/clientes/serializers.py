"""MARCADOR PROVISIONAL del arquitecto (fase B1).

Fija la forma de clientes y equipos (sección 10, límites de 6.4 y 6.5 del
documento del frontend) en el contrato. Pasa al agente CRUD de clientes en la
fase B3, que lo reemplaza sin cambiar el JSON.
"""

from django.core.validators import RegexValidator
from rest_framework import serializers

from apps.core.esquema import OPCIONES_TIPO_EQUIPO

formato_nombre_completo = RegexValidator(
    r"^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ .']+$",
    "Usa solo letras, espacios, punto y apóstrofo.",
)
formato_telefono = RegexValidator(r"^\d{10}$", "Teléfono debe tener 10 dígitos.")
formato_numero_serie = RegexValidator(
    r"^[A-Za-z0-9-]+$", "Usa solo letras, dígitos y guiones."
)


class ClienteSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    nombre_completo = serializers.CharField(
        min_length=3, max_length=120, validators=[formato_nombre_completo]
    )
    telefono = serializers.CharField(
        min_length=10,
        max_length=10,
        validators=[formato_telefono],
        help_text="10 dígitos.",
    )
    correo = serializers.EmailField(
        min_length=5,
        max_length=254,
        required=False,
        allow_null=True,
        help_text="Opcional; único si existe.",
    )
    direccion = serializers.CharField(required=False, allow_blank=True, max_length=250)
    fecha_registro = serializers.DateTimeField(read_only=True)
    numero_equipos = serializers.IntegerField(read_only=True)
    tiene_cuenta = serializers.BooleanField(
        read_only=True, help_text="Si tiene usuario para entrar al portal."
    )


class ClienteResumenSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    nombre_completo = serializers.CharField()


class EquipoSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    cliente = ClienteResumenSerializer(read_only=True)
    tipo = serializers.ChoiceField(choices=OPCIONES_TIPO_EQUIPO)
    marca = serializers.CharField(min_length=2, max_length=50)
    modelo = serializers.CharField(min_length=1, max_length=80)
    numero_serie = serializers.CharField(
        min_length=4,
        max_length=60,
        validators=[formato_numero_serie],
        help_text="Único; se guarda en mayúsculas.",
    )
    color = serializers.CharField(required=False, allow_blank=True, max_length=30)
    numero_ordenes = serializers.IntegerField(read_only=True)


class EquipoEscrituraSerializer(serializers.Serializer):
    cliente = serializers.IntegerField(help_text="`id` de un cliente existente.")
    tipo = serializers.ChoiceField(choices=OPCIONES_TIPO_EQUIPO)
    marca = serializers.CharField(min_length=2, max_length=50)
    modelo = serializers.CharField(min_length=1, max_length=80)
    numero_serie = serializers.CharField(
        min_length=4,
        max_length=60,
        validators=[formato_numero_serie],
        help_text="Único; se guarda en mayúsculas.",
    )
    color = serializers.CharField(required=False, allow_blank=True, max_length=30)

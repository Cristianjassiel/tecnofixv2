"""Forma del JSON de clientes y equipos (documento técnico, sección 10).

Los límites de cada campo son los de las tablas 6.4 y 6.5 del documento del
frontend. Los campos se declaran uno por uno (sección 12, asignación masiva);
los de solo lectura se ignoran si llegan. Las reglas de negocio (correo y
número de serie únicos, borrados) viven en ``services.py``.
"""

from django.core.validators import RegexValidator
from rest_framework import serializers

from .models import Cliente, Equipo

formato_nombre_completo = RegexValidator(
    r"^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ .']+$",
    "Usa solo letras, espacios, punto y apóstrofo.",
)
# Solo dígitos ASCII: ``\d`` aceptaría dígitos de otros alfabetos (QA-11).
formato_telefono = RegexValidator(r"^[0-9]{10}$", "Teléfono debe tener 10 dígitos.")
formato_numero_serie = RegexValidator(
    r"^[A-Za-z0-9-]+$", "Usa solo letras, dígitos y guiones."
)


class CorreoOpcionalField(serializers.EmailField):
    """Correo opcional: vacío se guarda como ``null`` y se normaliza en minúsculas."""

    def to_internal_value(self, data):
        return super().to_internal_value(data).lower()

    def run_validation(self, data=serializers.empty):
        if isinstance(data, str) and not data.strip():
            return None
        return super().run_validation(data)


class ClienteSerializer(serializers.ModelSerializer):
    """Cliente del taller. `id`, `fechaRegistro`, `numeroEquipos` y `tieneCuenta`
    son de solo lectura: si llegan, se ignoran."""

    nombre_completo = serializers.CharField(
        min_length=3, max_length=120, validators=[formato_nombre_completo]
    )
    telefono = serializers.CharField(
        min_length=10,
        max_length=10,
        validators=[formato_telefono],
        help_text="10 dígitos.",
        error_messages={
            "min_length": "Teléfono debe tener 10 dígitos.",
            "max_length": "Teléfono debe tener 10 dígitos.",
        },
    )
    correo = CorreoOpcionalField(
        min_length=5,
        max_length=254,
        required=False,
        allow_null=True,
        help_text="Opcional; único si existe.",
        error_messages={"invalid": "Escribe un correo válido."},
    )
    direccion = serializers.CharField(required=False, allow_blank=True, max_length=250)
    numero_equipos = serializers.IntegerField(read_only=True)
    tiene_cuenta = serializers.BooleanField(
        read_only=True, help_text="Si tiene usuario para entrar al portal."
    )

    class Meta:
        model = Cliente
        fields = (
            "id",
            "nombre_completo",
            "telefono",
            "correo",
            "direccion",
            "fecha_registro",
            "numero_equipos",
            "tiene_cuenta",
        )
        read_only_fields = ("id", "fecha_registro")


class ClienteResumenSerializer(serializers.ModelSerializer):
    class Meta:
        model = Cliente
        fields = ("id", "nombre_completo")
        read_only_fields = fields


class _CamposDeEquipo(serializers.ModelSerializer):
    marca = serializers.CharField(min_length=2, max_length=50)
    modelo = serializers.CharField(min_length=1, max_length=80)
    numero_serie = serializers.CharField(
        min_length=4,
        max_length=60,
        validators=[formato_numero_serie],
        help_text=(
            "Único por cliente: un cliente no repite número de serie entre sus "
            "equipos. Se guarda en mayúsculas."
        ),
    )
    color = serializers.CharField(required=False, allow_blank=True, max_length=30)

    def validate_numero_serie(self, valor):
        return valor.upper()


class EquipoSerializer(_CamposDeEquipo):
    """Equipo de un cliente, con su número de órdenes."""

    cliente = ClienteResumenSerializer(read_only=True)
    numero_ordenes = serializers.IntegerField(read_only=True)

    class Meta:
        model = Equipo
        fields = (
            "id",
            "cliente",
            "tipo",
            "marca",
            "modelo",
            "numero_serie",
            "color",
            "numero_ordenes",
        )
        read_only_fields = ("id",)


class EquipoEscrituraSerializer(_CamposDeEquipo):
    """Alta y edición de un equipo. El número de serie se guarda en mayúsculas."""

    cliente = serializers.PrimaryKeyRelatedField(
        queryset=Cliente.objects.all(),
        help_text="`id` de un cliente existente.",
        error_messages={
            "does_not_exist": "Selecciona un cliente registrado.",
            "incorrect_type": "Selecciona un cliente registrado.",
        },
    )

    class Meta:
        model = Equipo
        fields = ("cliente", "tipo", "marca", "modelo", "numero_serie", "color")
        # La serie única por cliente la revisa el servicio, con su mensaje en el
        # campo ``numeroSerie``. Sin esto, DRF agregaría su propio validador de
        # la restricción (cliente, número de serie) con un error general.
        validators = ()

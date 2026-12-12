"""Forma de las peticiones y respuestas de la sección 8 (autenticación y usuarios).

Los serializers solo validan formato (límites de las tablas 6.1, 6.2, 6.3 y 6.7
del documento del frontend). Las reglas de negocio (especialidad por rol,
cliente ligado, unicidad, validadores de contraseña) viven en ``services.py``.
"""

import re

from django.core.exceptions import ObjectDoesNotExist
from django.core.validators import RegexValidator
from rest_framework import serializers

from apps.core.models import AccionAuditoria
from apps.cuentas.models import Especialidad, Rol, rol_de

OPCIONES_ROL = [(rol.value, rol.label) for rol in Rol]
OPCIONES_ESPECIALIDAD = [(opcion.value, opcion.label) for opcion in Especialidad]
OPCIONES_ACCION_AUDITORIA = [(opcion.value, opcion.label) for opcion in AccionAuditoria]

solo_letras = RegexValidator(
    r"^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]+$", "Usa solo letras y espacios."
)
formato_usuario = RegexValidator(
    r"^[a-z0-9._]+$", "Usa solo minúsculas, dígitos, punto y guion bajo."
)
# ``re.ASCII``: en Python ``\d`` también acepta dígitos de otros alfabetos
# («٤١٨...»), y el teléfono son 10 dígitos del 0 al 9 (QA-11). El patrón que
# publica el contrato no cambia: en JavaScript ``\d`` ya es solo 0-9.
formato_telefono = RegexValidator(
    r"^\d{10}$", "Teléfono debe tener 10 dígitos.", flags=re.ASCII
)


def nombre_completo(usuario):
    return usuario.get_full_name() or usuario.get_username()


def id_de_cliente_ligado(usuario):
    """``id`` del cliente ligado a la cuenta, o ``None`` si no tiene."""
    try:
        return usuario.cliente.pk
    except ObjectDoesNotExist:
        return None


# ---------------------------------------------------------------------------
# Sesión (8.1 a 8.4)
# ---------------------------------------------------------------------------


class CredencialesSerializer(serializers.Serializer):
    usuario = serializers.CharField(
        min_length=3, max_length=150, help_text="Nombre de usuario o correo."
    )
    contrasena = serializers.CharField(
        min_length=1, max_length=128, write_only=True, trim_whitespace=False
    )


class UsuarioDeSesionSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    nombre = serializers.CharField(help_text="Nombre completo.")
    correo = serializers.EmailField()
    rol = serializers.ChoiceField(choices=OPCIONES_ROL)


class SesionSerializer(serializers.Serializer):
    usuario = UsuarioDeSesionSerializer()
    permisos = serializers.ListField(
        child=serializers.CharField(), help_text="Permisos `entidad:accion` del rol."
    )
    expira_en = serializers.DateTimeField()


class RecuperarSerializer(serializers.Serializer):
    correo = serializers.EmailField(min_length=5, max_length=254)


class ConfirmarRecuperacionSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    contrasena = serializers.CharField(
        min_length=8, max_length=128, write_only=True, trim_whitespace=False
    )
    confirmar_contrasena = serializers.CharField(
        min_length=8, max_length=128, write_only=True, trim_whitespace=False
    )


# ---------------------------------------------------------------------------
# Gestión de usuarios (8.5)
# ---------------------------------------------------------------------------


class UsuarioSerializer(serializers.Serializer):
    """Respuesta de un usuario. La contraseña nunca sale."""

    id = serializers.IntegerField(read_only=True)
    nombre = serializers.CharField(min_length=2, max_length=60)
    apellidos = serializers.CharField(min_length=2, max_length=80)
    usuario = serializers.CharField(min_length=3, max_length=30)
    correo = serializers.EmailField(min_length=5, max_length=254)
    telefono = serializers.CharField(allow_blank=True, help_text="10 dígitos o vacío.")
    rol = serializers.ChoiceField(choices=OPCIONES_ROL)
    especialidad = serializers.ChoiceField(
        choices=OPCIONES_ESPECIALIDAD, allow_null=True, help_text="Solo para técnicos."
    )
    cliente = serializers.IntegerField(
        allow_null=True, help_text="`id` del cliente ligado; solo con rol cliente."
    )
    activo = serializers.BooleanField()

    def to_representation(self, usuario):
        return {
            "id": usuario.pk,
            "nombre": usuario.first_name,
            "apellidos": usuario.last_name,
            "usuario": usuario.username,
            "correo": usuario.email,
            "telefono": usuario.telefono or "",
            "rol": rol_de(usuario),
            "especialidad": usuario.especialidad or None,
            "cliente": id_de_cliente_ligado(usuario),
            "activo": usuario.is_active,
        }


class UsuarioCrearSerializer(serializers.Serializer):
    nombre = serializers.CharField(
        min_length=2, max_length=60, validators=[solo_letras]
    )
    apellidos = serializers.CharField(
        min_length=2, max_length=80, validators=[solo_letras]
    )
    usuario = serializers.CharField(
        min_length=3, max_length=30, validators=[formato_usuario]
    )
    correo = serializers.EmailField(min_length=5, max_length=254)
    telefono = serializers.CharField(
        required=False, allow_blank=True, max_length=10, validators=[formato_telefono]
    )
    rol = serializers.ChoiceField(choices=OPCIONES_ROL)
    especialidad = serializers.ChoiceField(
        choices=OPCIONES_ESPECIALIDAD,
        required=False,
        allow_null=True,
        help_text="Obligatoria si el rol es técnico; vacía en los demás.",
    )
    cliente = serializers.IntegerField(
        required=False,
        allow_null=True,
        help_text="`id` de un cliente sin cuenta; solo si el rol es cliente.",
    )
    contrasena = serializers.CharField(
        min_length=8, max_length=128, write_only=True, trim_whitespace=False
    )


class UsuarioEditarSerializer(serializers.Serializer):
    nombre = serializers.CharField(
        min_length=2, max_length=60, validators=[solo_letras]
    )
    apellidos = serializers.CharField(
        min_length=2, max_length=80, validators=[solo_letras]
    )
    correo = serializers.EmailField(min_length=5, max_length=254)
    telefono = serializers.CharField(
        allow_blank=True, max_length=10, validators=[formato_telefono]
    )
    rol = serializers.ChoiceField(choices=OPCIONES_ROL)
    especialidad = serializers.ChoiceField(
        choices=OPCIONES_ESPECIALIDAD, allow_null=True
    )
    cliente = serializers.IntegerField(allow_null=True)


class TecnicoSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    nombre = serializers.CharField(help_text="Nombre completo.")
    especialidad = serializers.ChoiceField(choices=OPCIONES_ESPECIALIDAD)
    ordenes_abiertas = serializers.IntegerField(
        help_text="Órdenes asignadas que no están entregadas ni devueltas."
    )

    def to_representation(self, usuario):
        return {
            "id": usuario.pk,
            "nombre": nombre_completo(usuario),
            "especialidad": usuario.especialidad,
            "ordenes_abiertas": usuario.ordenes_abiertas,
        }


# ---------------------------------------------------------------------------
# Bitácora de seguridad (8.6)
# ---------------------------------------------------------------------------


class UsuarioResumenSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    nombre = serializers.CharField(help_text="Nombre completo.")

    def to_representation(self, usuario):
        return {"id": usuario.pk, "nombre": nombre_completo(usuario)}


class RegistroAuditoriaSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    fecha = serializers.DateTimeField()
    usuario = UsuarioResumenSerializer(allow_null=True)
    usuario_texto = serializers.CharField(
        allow_blank=True,
        help_text="Lo que se tecleó (logins fallidos) o el nombre de usuario.",
    )
    accion = serializers.ChoiceField(choices=OPCIONES_ACCION_AUDITORIA)
    objeto_tipo = serializers.CharField(
        allow_blank=True, help_text="`app.modelo` o vacío."
    )
    objeto_id = serializers.CharField(allow_blank=True)
    detalle = serializers.DictField(help_text="Antes y después, cuando aplica.")
    ip = serializers.IPAddressField(allow_null=True)

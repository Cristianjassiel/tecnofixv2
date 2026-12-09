"""MARCADOR PROVISIONAL del arquitecto (fase B1).

Fija la forma de las peticiones y respuestas de la sección 8 en el contrato.
Pasa al agente de autenticación en la fase B3, que lo reemplaza por los
serializers reales sin cambiar la forma del JSON.
"""

from django.core.validators import RegexValidator
from rest_framework import serializers

OPCIONES_ROL = [
    ("cliente", "Cliente"),
    ("recepcionista", "Recepcionista"),
    ("tecnico", "Técnico"),
    ("administrador", "Administrador"),
]
OPCIONES_ESPECIALIDAD = [
    ("celulares", "Celulares"),
    ("laptops_tablets", "Laptops y tablets"),
    ("general", "General"),
]
OPCIONES_ACCION_AUDITORIA = [
    ("login_correcto", "Inicio de sesión correcto"),
    ("login_fallido", "Inicio de sesión fallido"),
    ("cuenta_bloqueada", "Cuenta bloqueada"),
    ("logout", "Cierre de sesión"),
    ("recuperacion_solicitada", "Recuperación de contraseña solicitada"),
    ("contrasena_cambiada", "Contraseña cambiada"),
    ("usuario_creado", "Usuario creado"),
    ("usuario_editado", "Usuario editado"),
    ("usuario_activado", "Usuario activado"),
    ("usuario_desactivado", "Usuario desactivado"),
    ("precio_cambiado", "Precio cambiado"),
    ("servicio_activado", "Servicio activado"),
    ("servicio_desactivado", "Servicio desactivado"),
    ("reporte_exportado", "Reporte exportado"),
]

solo_letras = RegexValidator(
    r"^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]+$", "Usa solo letras y espacios."
)
formato_usuario = RegexValidator(
    r"^[a-z0-9._]+$", "Usa solo minúsculas, dígitos, punto y guion bajo."
)
formato_telefono = RegexValidator(r"^\d{10}$", "Teléfono debe tener 10 dígitos.")


# ---------------------------------------------------------------------------
# Sesión (8.1 a 8.4)
# ---------------------------------------------------------------------------


class CredencialesSerializer(serializers.Serializer):
    usuario = serializers.CharField(
        min_length=3, max_length=150, help_text="Nombre de usuario o correo."
    )
    contrasena = serializers.CharField(min_length=1, max_length=128, write_only=True)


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
    contrasena = serializers.CharField(min_length=8, max_length=128, write_only=True)
    confirmar_contrasena = serializers.CharField(
        min_length=8, max_length=128, write_only=True
    )


# ---------------------------------------------------------------------------
# Gestión de usuarios (8.5)
# ---------------------------------------------------------------------------


class UsuarioSerializer(serializers.Serializer):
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
    contrasena = serializers.CharField(min_length=8, max_length=128, write_only=True)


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


# ---------------------------------------------------------------------------
# Bitácora de seguridad (8.6)
# ---------------------------------------------------------------------------


class UsuarioResumenSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    nombre = serializers.CharField(help_text="Nombre completo.")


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

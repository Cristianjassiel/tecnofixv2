"""Ajustes del contrato de la API (drf-spectacular).

Declara la forma de los errores (sección 5.4) y ayuda a que cada endpoint
liste sus respuestas de error con la misma descripción.
"""

from drf_spectacular.utils import OpenApiResponse
from rest_framework import serializers

from apps.core.errores import Codigo

# Opciones que se repiten en varios campos del contrato. Tienen un solo nombre
# de enumeración gracias a SPECTACULAR_SETTINGS["ENUM_NAME_OVERRIDES"], que
# compara valores y etiquetas. Cuando el agente de base de datos publique sus
# TextChoices (Estado y TipoEquipo), la sustitución debe apuntar a ellas.
OPCIONES_ESTADO_ORDEN = [
    ("recibido", "Recibido"),
    ("diagnostico", "En diagnóstico"),
    ("revision", "En revisión"),
    ("arreglando", "Arreglando"),
    ("terminado", "Terminado"),
    ("entregado", "Entregado"),
    ("rechazado", "Rechazado"),
    ("devuelto", "Devuelto sin reparar"),
]
OPCIONES_TIPO_EQUIPO = [
    ("celular", "Celular"),
    ("laptop", "Laptop"),
    ("tablet", "Tablet"),
]


class ErrorSerializer(serializers.Serializer):
    mensaje = serializers.CharField(
        help_text="Apto para mostrarse al usuario, en español."
    )
    codigo = serializers.ChoiceField(choices=Codigo.TODOS)


class ErrorValidacionSerializer(ErrorSerializer):
    errores = serializers.DictField(
        child=serializers.CharField(),
        help_text=(
            "Un mensaje por campo (el primero), con la clave en camelCase. "
            "Lo que no es de un campo va en `general`."
        ),
    )


class ErrorDemasiadasSolicitudesSerializer(ErrorSerializer):
    reintentar_en = serializers.IntegerField(
        help_text="Segundos que faltan para reintentar."
    )


DESCRIPCIONES = {
    400: (
        "Datos inválidos: `VALIDACION`, con `errores` por campo.",
        ErrorValidacionSerializer,
    ),
    401: (
        "Sin sesión o sesión vencida: `SESION_EXPIRADA`.",
        ErrorSerializer,
    ),
    403: (
        (
            "Sin permiso: `SIN_PERMISO`. En escrituras, si falta o caducó el token CSRF: "
            "`TOKEN_SEGURIDAD_INVALIDO`."
        ),
        ErrorSerializer,
    ),
    404: ("No existe o no es del usuario: `NO_ENCONTRADO`.", ErrorSerializer),
    409: ("Choca con el estado actual: `CONFLICTO`.", ErrorSerializer),
    429: (
        "Demasiadas peticiones: `DEMASIADAS_SOLICITUDES`, con `reintentarEn`.",
        ErrorDemasiadasSolicitudesSerializer,
    ),
}


def errores(*codigos, **descripciones):
    """Respuestas de error para ``extend_schema(responses=...)``.

    ``errores(400, 404, 409, e409="Si el cliente tiene equipos registrados.")``
    agrega al 409 una explicación propia del endpoint; ``d401="..."`` reemplaza
    por completo la descripción del 401.
    """
    respuestas = {}
    for codigo in codigos:
        descripcion, serializador = DESCRIPCIONES[codigo]
        descripcion = descripciones.get(f"d{codigo}", descripcion)
        extra = descripciones.get(f"e{codigo}")
        if extra:
            descripcion = f"{descripcion} {extra}"
        respuestas[codigo] = OpenApiResponse(serializador, description=descripcion)
    return respuestas


def errores_con_sesion(*codigos, **descripciones):
    """Errores de un endpoint que exige sesión: siempre 401, 403 y 429, más los indicados."""
    return errores(*sorted({401, 403, 429, *codigos}), **descripciones)


def errores_publicos(*codigos, **descripciones):
    """Errores de un endpoint público: siempre 429, más los indicados."""
    return errores(*sorted({429, *codigos}), **descripciones)


def descripcion_con_permiso(permiso, texto=""):
    encabezado = f"**Permiso:** `{permiso}`."
    return f"{encabezado}\n\n{texto}" if texto else encabezado

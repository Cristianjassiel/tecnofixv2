"""Ajustes del contrato de la API (drf-spectacular).

Declara la forma de los errores (sección 5.4) y ayuda a que cada endpoint
liste sus respuestas de error con la misma descripción.
"""

from drf_spectacular.utils import OpenApiResponse
from rest_framework import serializers

from apps.core.errores import Codigo
from apps.core.paginacion import PaginacionTecnoFix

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


def declarar_404_de_los_listados(result, generator, request, public):
    """Agrega al contrato el 404 de todo listado paginado que no lo declare.

    Pedir una página que no existe responde 404 (5.3). Como la paginación es
    común, se declara aquí y no en cada vista.
    """
    for metodos in result.get("paths", {}).values():
        for definicion in metodos.values():
            if not any(
                parametro.get("in") == "query"
                and parametro.get("name") == PaginacionTecnoFix.page_query_param
                for parametro in definicion.get("parameters", ())
            ):
                continue
            respuestas = definicion["responses"]
            respuestas.setdefault(
                "404",
                {
                    "description": "No existe la página pedida: `NO_ENCONTRADO`.",
                    "content": {
                        "application/json": {
                            "schema": {"$ref": "#/components/schemas/Error"}
                        }
                    },
                },
            )
            definicion["responses"] = dict(sorted(respuestas.items()))
    return result

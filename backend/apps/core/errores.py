"""Excepciones de negocio y manejador único de errores (sección 5.4).

Toda respuesta de error de la API tiene la forma::

    {"mensaje": "...", "codigo": "...", "errores": {"campo": "..."}}

``errores`` solo aparece en los 400 y ``reintentarEn`` solo en los 429.
"""

import logging

from django.core.exceptions import BadRequest, SuspiciousOperation
from django.core.exceptions import PermissionDenied as PermisoDenegadoDeDjango
from django.core.exceptions import ValidationError as ErrorDeValidacionDeDjango
from django.core.validators import ProhibitNullCharactersValidator
from django.http import Http404, JsonResponse
from django.http.multipartparser import MultiPartParserError
from rest_framework import exceptions, status
from rest_framework.response import Response
from rest_framework.serializers import as_serializer_error
from rest_framework.settings import api_settings
from rest_framework.validators import ProhibitSurrogateCharactersValidator
from rest_framework.views import set_rollback

registro = logging.getLogger("apps.core.errores")


class Codigo:
    """Códigos de error de la tabla 5.4."""

    VALIDACION = "VALIDACION"
    CREDENCIALES_INVALIDAS = "CREDENCIALES_INVALIDAS"
    SESION_EXPIRADA = "SESION_EXPIRADA"
    SIN_PERMISO = "SIN_PERMISO"
    # Bandit (B105) lo confunde con una contraseña: es un código de error.
    TOKEN_SEGURIDAD_INVALIDO = "TOKEN_SEGURIDAD_INVALIDO"  # nosec B105
    NO_ENCONTRADO = "NO_ENCONTRADO"
    CONFLICTO = "CONFLICTO"
    DEMASIADAS_SOLICITUDES = "DEMASIADAS_SOLICITUDES"
    DESCONOCIDO = "DESCONOCIDO"

    TODOS = (
        VALIDACION,
        CREDENCIALES_INVALIDAS,
        SESION_EXPIRADA,
        SIN_PERMISO,
        TOKEN_SEGURIDAD_INVALIDO,
        NO_ENCONTRADO,
        CONFLICTO,
        DEMASIADAS_SOLICITUDES,
        DESCONOCIDO,
    )


class Mensaje:
    """Mensajes fijos, aptos para mostrarse al usuario."""

    VALIDACION = "Revisa los campos marcados."
    CUERPO_INVALIDO = (
        "No pudimos leer los datos enviados. Revisa el formulario e intenta de nuevo."
    )
    CARACTER_NO_VALIDO = (
        "El texto tiene un carácter que no es válido. Revísalo y escríbelo de nuevo."
    )
    CREDENCIALES_INVALIDAS = "Usuario o contraseña incorrectos."
    SESION_EXPIRADA = "Tu sesión terminó. Inicia sesión de nuevo."
    SIN_PERMISO = "No tienes permiso para realizar esta acción."
    # Bandit (B105) lo confunde con una contraseña: es un mensaje para el usuario.
    TOKEN_SEGURIDAD_INVALIDO = "Tu sesión de seguridad caducó. Recarga la página."  # nosec B105
    NO_ENCONTRADO = "No encontramos lo que buscas."
    DEMASIADAS_SOLICITUDES = (
        "Demasiados intentos. Espera un momento e intenta de nuevo."
    )
    DESCONOCIDO = "Ocurrió un error inesperado. Intenta de nuevo más tarde."
    METODO_NO_PERMITIDO = "Esta operación no está disponible en esta dirección."
    FORMATO_NO_ACEPTADO = "No podemos responder en el formato solicitado."
    TIPO_DE_CONTENIDO_NO_SOPORTADO = "El tipo de contenido enviado no es válido."
    NO_IMPLEMENTADO = "Esta función todavía no está disponible."


# ---------------------------------------------------------------------------
# Excepciones de negocio: las usan todos los servicios
# ---------------------------------------------------------------------------


class ErrorDeNegocio(exceptions.APIException):
    status_code = status.HTTP_409_CONFLICT
    codigo = Codigo.CONFLICTO
    default_detail = "La operación no se puede realizar."


class Conflicto(ErrorDeNegocio):
    pass


class TransicionInvalida(Conflicto):
    default_detail = "La orden no puede pasar a ese estado desde su estado actual."


class SinPermiso(ErrorDeNegocio):
    status_code = status.HTTP_403_FORBIDDEN
    codigo = Codigo.SIN_PERMISO
    default_detail = Mensaje.SIN_PERMISO


class NoImplementado(exceptions.APIException):
    """Solo para los marcadores provisionales de la fase B1: responde 501.

    Desaparece de cada vista cuando su agente dueño la implementa (fase B3).
    """

    status_code = status.HTTP_501_NOT_IMPLEMENTED
    default_detail = Mensaje.NO_IMPLEMENTADO


# ---------------------------------------------------------------------------
# Construcción de las respuestas
# ---------------------------------------------------------------------------


def cuerpo_de_error(mensaje, codigo, errores=None, reintentar_en=None):
    cuerpo = {"mensaje": str(mensaje), "codigo": codigo}
    if errores is not None:
        cuerpo["errores"] = errores
    if reintentar_en is not None:
        cuerpo["reintentar_en"] = reintentar_en
    return cuerpo


# El carácter nulo y el medio carácter (``\u0000`` y ``\ud800`` en el JSON). Los
# rechazan estos dos validadores en todo campo de texto y en el parámetro ``q``.
CODIGOS_DE_CARACTER_NO_VALIDO = {
    ProhibitNullCharactersValidator.code,
    ProhibitSurrogateCharactersValidator.code,
}


def _texto_del_mensaje(detalle):
    """El mensaje, en español y siempre posible de escribir en la respuesta."""
    texto = str(detalle)
    if getattr(detalle, "code", None) in CODIGOS_DE_CARACTER_NO_VALIDO:
        # DRF no traduce el suyo y el de Django habla de «caracteres nulos».
        return Mensaje.CARACTER_NO_VALIDO
    try:
        texto.encode()
    except UnicodeEncodeError:
        # Los campos de opciones repiten el valor recibido en su mensaje: con medio
        # carácter, la respuesta no se podría escribir y saldría un 500.
        return Mensaje.CARACTER_NO_VALIDO
    return texto


def _primer_mensaje(detalle):
    """El primer mensaje de un error de DRF, por anidado que venga."""
    if isinstance(detalle, dict):
        for valor in detalle.values():
            mensaje = _primer_mensaje(valor)
            if mensaje is not None:
                return mensaje
        return None
    if isinstance(detalle, (list, tuple)):
        for valor in detalle:
            mensaje = _primer_mensaje(valor)
            if mensaje is not None:
                return mensaje
        return None
    return _texto_del_mensaje(detalle)


def _es_cuerpo_nulo(detalle):
    # Cuerpo «null»: DRF responde «No data provided», sin traducción.
    return (
        isinstance(detalle, list)
        and len(detalle) == 1
        and getattr(detalle[0], "code", None) == "null"
    )


def aplanar_errores_de_validacion(detalle):
    """Un mensaje por campo (el primero). Lo que no es de un campo va en ``general``.

    Las claves salen en snake_case; el renderizador de la API las pasa a camelCase.
    """
    if not isinstance(detalle, dict):
        return {"general": _primer_mensaje(detalle) or Mensaje.VALIDACION}
    errores = {}
    for campo, valor in detalle.items():
        if campo == api_settings.NON_FIELD_ERRORS_KEY:
            clave = "general"
            mensaje = (
                Mensaje.CUERPO_INVALIDO
                if _es_cuerpo_nulo(valor)
                else _primer_mensaje(valor)
            )
        else:
            clave = campo
            mensaje = _primer_mensaje(valor)
        if mensaje is not None and clave not in errores:
            errores[clave] = mensaje
    return errores or {"general": Mensaje.VALIDACION}


def _respuesta(cuerpo, estado, encabezados=None):
    return Response(cuerpo, status=estado, headers=encabezados)


def _es_fallo_de_csrf(excepcion):
    # SessionAuthentication de DRF señala el fallo con este prefijo fijo.
    return str(excepcion.detail).startswith("CSRF Failed")


def manejador_de_errores(excepcion, contexto):
    """Traduce cualquier excepción de una vista de DRF al formato único (tabla 5.4)."""
    if isinstance(excepcion, ErrorDeValidacionDeDjango):
        excepcion = exceptions.ValidationError(detail=as_serializer_error(excepcion))
    elif isinstance(excepcion, Http404):
        excepcion = exceptions.NotFound()
    elif isinstance(excepcion, PermisoDenegadoDeDjango):
        excepcion = exceptions.PermissionDenied()
    elif isinstance(excepcion, (SuspiciousOperation, BadRequest, MultiPartParserError)):
        # Formulario con demasiados campos, archivos o datos: fuera de DRF,
        # Django también responde 400 a estas excepciones.
        registro.warning("Petición rechazada: %s", type(excepcion).__name__)
        excepcion = exceptions.ParseError()

    if not isinstance(excepcion, exceptions.APIException):
        vista = contexto.get("view")
        registro.error(
            "Error inesperado en %s",
            type(vista).__name__ if vista is not None else "una vista",
            exc_info=(type(excepcion), excepcion, excepcion.__traceback__),
        )
        set_rollback()
        return _respuesta(
            cuerpo_de_error(Mensaje.DESCONOCIDO, Codigo.DESCONOCIDO),
            status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    set_rollback()
    encabezados = {}
    if getattr(excepcion, "auth_header", None):
        encabezados["WWW-Authenticate"] = excepcion.auth_header
    if getattr(excepcion, "wait", None) is not None:
        encabezados["Retry-After"] = str(excepcion.wait)

    if isinstance(excepcion, ErrorDeNegocio):
        cuerpo = cuerpo_de_error(excepcion.detail, excepcion.codigo)
        return _respuesta(cuerpo, excepcion.status_code, encabezados)

    if isinstance(excepcion, exceptions.ValidationError):
        cuerpo = cuerpo_de_error(
            Mensaje.VALIDACION,
            Codigo.VALIDACION,
            errores=aplanar_errores_de_validacion(excepcion.detail),
        )
        return _respuesta(cuerpo, status.HTTP_400_BAD_REQUEST, encabezados)

    if isinstance(excepcion, exceptions.ParseError):
        cuerpo = cuerpo_de_error(
            Mensaje.VALIDACION,
            Codigo.VALIDACION,
            errores={"general": Mensaje.CUERPO_INVALIDO},
        )
        return _respuesta(cuerpo, status.HTTP_400_BAD_REQUEST, encabezados)

    if isinstance(excepcion, exceptions.NotAuthenticated):
        # DRF con sesión responde 403 por defecto; aquí se corrige a 401.
        cuerpo = cuerpo_de_error(Mensaje.SESION_EXPIRADA, Codigo.SESION_EXPIRADA)
        return _respuesta(cuerpo, status.HTTP_401_UNAUTHORIZED, encabezados)

    if isinstance(excepcion, exceptions.AuthenticationFailed):
        cuerpo = cuerpo_de_error(
            Mensaje.CREDENCIALES_INVALIDAS, Codigo.CREDENCIALES_INVALIDAS
        )
        return _respuesta(cuerpo, status.HTTP_401_UNAUTHORIZED, encabezados)

    if isinstance(excepcion, exceptions.PermissionDenied):
        if _es_fallo_de_csrf(excepcion):
            cuerpo = cuerpo_de_error(
                Mensaje.TOKEN_SEGURIDAD_INVALIDO, Codigo.TOKEN_SEGURIDAD_INVALIDO
            )
        else:
            cuerpo = cuerpo_de_error(Mensaje.SIN_PERMISO, Codigo.SIN_PERMISO)
        return _respuesta(cuerpo, status.HTTP_403_FORBIDDEN, encabezados)

    if isinstance(excepcion, exceptions.NotFound):
        cuerpo = cuerpo_de_error(Mensaje.NO_ENCONTRADO, Codigo.NO_ENCONTRADO)
        return _respuesta(cuerpo, status.HTTP_404_NOT_FOUND, encabezados)

    if isinstance(excepcion, exceptions.Throttled):
        cuerpo = cuerpo_de_error(
            Mensaje.DEMASIADAS_SOLICITUDES,
            Codigo.DEMASIADAS_SOLICITUDES,
            reintentar_en=excepcion.wait if excepcion.wait is not None else 60,
        )
        return _respuesta(cuerpo, status.HTTP_429_TOO_MANY_REQUESTS, encabezados)

    # Errores del protocolo que no están en la tabla 5.4 (405, 406, 415, 501):
    # conservan su código HTTP, con el código de error genérico.
    mensajes_de_protocolo = {
        exceptions.MethodNotAllowed: Mensaje.METODO_NO_PERMITIDO,
        exceptions.NotAcceptable: Mensaje.FORMATO_NO_ACEPTADO,
        exceptions.UnsupportedMediaType: Mensaje.TIPO_DE_CONTENIDO_NO_SOPORTADO,
        NoImplementado: Mensaje.NO_IMPLEMENTADO,
    }
    for clase, mensaje in mensajes_de_protocolo.items():
        if isinstance(excepcion, clase):
            cuerpo = cuerpo_de_error(mensaje, Codigo.DESCONOCIDO)
            return _respuesta(cuerpo, excepcion.status_code, encabezados)

    registro.error(
        "Excepción de la API sin traducción: %s",
        type(excepcion).__name__,
        exc_info=(type(excepcion), excepcion, excepcion.__traceback__),
    )
    return _respuesta(
        cuerpo_de_error(Mensaje.DESCONOCIDO, Codigo.DESCONOCIDO),
        status.HTTP_500_INTERNAL_SERVER_ERROR,
    )


# ---------------------------------------------------------------------------
# Errores que ocurren fuera de las vistas de DRF
# ---------------------------------------------------------------------------


def fallo_csrf(request, reason=""):
    """Vista de CSRF_FAILURE_VIEW: mismo formato que el fallo de CSRF dentro de DRF."""
    return JsonResponse(
        cuerpo_de_error(
            Mensaje.TOKEN_SEGURIDAD_INVALIDO, Codigo.TOKEN_SEGURIDAD_INVALIDO
        ),
        status=status.HTTP_403_FORBIDDEN,
    )


def error_400(request, exception=None):
    return JsonResponse(
        cuerpo_de_error(
            Mensaje.VALIDACION,
            Codigo.VALIDACION,
            errores={"general": Mensaje.CUERPO_INVALIDO},
        ),
        status=status.HTTP_400_BAD_REQUEST,
    )


def error_403(request, exception=None):
    return JsonResponse(
        cuerpo_de_error(Mensaje.SIN_PERMISO, Codigo.SIN_PERMISO),
        status=status.HTTP_403_FORBIDDEN,
    )


def error_404(request, exception=None):
    return JsonResponse(
        cuerpo_de_error(Mensaje.NO_ENCONTRADO, Codigo.NO_ENCONTRADO),
        status=status.HTTP_404_NOT_FOUND,
    )


def error_500(request):
    return JsonResponse(
        cuerpo_de_error(Mensaje.DESCONOCIDO, Codigo.DESCONOCIDO),
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )

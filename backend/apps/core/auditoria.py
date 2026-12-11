"""Bitácora de seguridad: la función que la escribe (sección 8.6).

El modelo ``core.RegistroAuditoria`` es del agente de base de datos (sección
6.1). Esta función es la única que lo escribe; cada servicio la llama en el
momento del evento.
"""

import ipaddress
import json

from django.apps import apps
from django.conf import settings
from django.core.serializers.json import DjangoJSONEncoder

LONGITUD_MAXIMA_USUARIO_TEXTO = 150

# Ningún detalle guarda contraseñas: se descartan las claves que las nombran.
FRAGMENTOS_DE_CLAVES_PROHIBIDAS = ("contrasena", "contraseña", "password")


def _modelo_de_registro():
    return apps.get_model("core", "RegistroAuditoria")


def _ip_valida(valor):
    valor = (valor or "").strip()
    if not valor:
        return None
    try:
        return str(ipaddress.ip_address(valor))
    except ValueError:
        return None


def obtener_ip(request):
    """IP del cliente que hizo la petición.

    Es ``REMOTE_ADDR``. Solo con ``CONFIAR_EN_X_FORWARDED_FOR`` (detrás de
    Nginx, que sobrescribe la cabecera) es la última de ``X-Forwarded-For``,
    igual que en los límites de peticiones (``NUM_PROXIES``).
    """
    if request is None:
        return None
    meta = getattr(request, "META", {})
    if settings.CONFIAR_EN_X_FORWARDED_FOR:
        ip = _ip_valida(meta.get("HTTP_X_FORWARDED_FOR", "").split(",")[-1])
        if ip:
            return ip
    return _ip_valida(meta.get("REMOTE_ADDR"))


def _es_clave_prohibida(clave):
    clave = str(clave).lower()
    return any(fragmento in clave for fragmento in FRAGMENTOS_DE_CLAVES_PROHIBIDAS)


def _sin_contrasenas(valor):
    if isinstance(valor, dict):
        return {
            clave: _sin_contrasenas(contenido)
            for clave, contenido in valor.items()
            if not _es_clave_prohibida(clave)
        }
    if isinstance(valor, (list, tuple)):
        return [_sin_contrasenas(elemento) for elemento in valor]
    return valor


def preparar_detalle(detalle):
    """Deja el detalle listo para un campo JSON: sin contraseñas y serializable.

    Fechas, decimales y UUID se guardan como texto (``DjangoJSONEncoder``).
    """
    if detalle is None:
        return {}
    return json.loads(json.dumps(_sin_contrasenas(detalle), cls=DjangoJSONEncoder))


def registrar_auditoria(accion, usuario, objeto=None, detalle=None, request=None):
    """Escribe un evento en la bitácora de seguridad y lo devuelve.

    - ``accion``: uno de los valores de la tabla 8.6 (``AccionAuditoria``).
    - ``usuario``: el usuario que hizo la acción; ``None`` si no hay; o el
      texto que se tecleó, en un login fallido (se guarda en ``usuario_texto``).
    - ``objeto``: la instancia afectada (opcional). Se guarda su tipo
      (``app.modelo``) y su llave primaria.
    - ``detalle``: diccionario con lo que aplique (antes y después, etc.).
    - ``request``: la petición, para tomar la IP.
    """
    usuario_registrado = None
    if isinstance(usuario, str):
        usuario_texto = usuario.strip()[:LONGITUD_MAXIMA_USUARIO_TEXTO]
    elif usuario is not None and getattr(usuario, "is_authenticated", False):
        usuario_registrado = usuario
        usuario_texto = usuario.get_username()[:LONGITUD_MAXIMA_USUARIO_TEXTO]
    else:
        usuario_texto = ""

    objeto_tipo = ""
    objeto_id = ""
    if objeto is not None:
        objeto_tipo = objeto._meta.label_lower
        objeto_id = str(objeto.pk) if objeto.pk is not None else ""

    return _modelo_de_registro().objects.create(
        accion=accion,
        usuario=usuario_registrado,
        usuario_texto=usuario_texto,
        objeto_tipo=objeto_tipo,
        objeto_id=objeto_id,
        detalle=preparar_detalle(detalle),
        ip=obtener_ip(request),
    )

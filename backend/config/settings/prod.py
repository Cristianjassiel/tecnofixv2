"""Configuración de producción (secciones 4.1 y 12): Gunicorn detrás de Nginx.

La usa el contenedor de la API. ``HTTPS=1`` solo si hay certificado: por HTTP,
el navegador no devolvería las cookies ``Secure`` y nadie podría entrar.
"""

from config.entorno import leer_booleano

from .base import *
from .base import LOGGING

DEBUG = False

SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
SECURE_REFERRER_POLICY = "same-origin"

# Nginx escribe siempre X-Forwarded-Proto, así que el cliente no puede inventarla.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

HTTPS = leer_booleano("HTTPS", False)
SESSION_COOKIE_SECURE = HTTPS
CSRF_COOKIE_SECURE = HTTPS
SECURE_HSTS_SECONDS = 60 * 60 * 24 * 365 if HTTPS else 0

# Las fotos se reciben completas en memoria (Nginx no deja pasar más de 6 MB).
# Una que pasara por un archivo temporal llegaría al volumen con la etiqueta de
# SELinux del contenedor de la API, y Nginx no podría leerla.
FILE_UPLOAD_MAX_MEMORY_SIZE = 6 * 1024 * 1024

# Los registros salen por la salida estándar, junto a los de Gunicorn.
LOGGING = {
    **LOGGING,
    "handlers": {
        "consola": {"class": "logging.StreamHandler", "stream": "ext://sys.stdout"},
    },
}

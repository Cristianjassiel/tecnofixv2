"""Punto de entrada ASGI."""

import os

from django.core.asgi import get_asgi_application

from config.entorno import cargar_archivo_de_entorno

cargar_archivo_de_entorno()
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")

application = get_asgi_application()

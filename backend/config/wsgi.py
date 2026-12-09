"""Punto de entrada WSGI (Gunicorn en producción)."""

import os

from django.core.wsgi import get_wsgi_application

from config.entorno import cargar_archivo_de_entorno

cargar_archivo_de_entorno()
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")

application = get_wsgi_application()

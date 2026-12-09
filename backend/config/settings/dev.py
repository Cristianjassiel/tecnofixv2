"""Configuración de desarrollo: ``runserver`` con PostgreSQL del compose y Mailpit."""

from config.entorno import leer_booleano, leer_lista

from .base import *

DEBUG = leer_booleano("DEBUG", True)
ALLOWED_HOSTS = leer_lista("ALLOWED_HOSTS", "localhost,127.0.0.1")
CSRF_TRUSTED_ORIGINS = leer_lista("CSRF_TRUSTED_ORIGINS", "http://localhost:5173")

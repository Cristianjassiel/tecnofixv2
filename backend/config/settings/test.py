"""Configuración de pruebas (sección 4.1 y 13).

Usa PostgreSQL, igual que la revisión automática. Solo con DB_ENGINE=sqlite
corre en una base SQLite en memoria, para ir rápido en local; esas corridas
no cuentan para aprobar una fase.
"""

from .base import *
from .base import MOTOR_DE_BASE_DE_DATOS, REST_FRAMEWORK

DEBUG = False

PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]

REST_FRAMEWORK = {
    **REST_FRAMEWORK,
    "DEFAULT_THROTTLE_CLASSES": [],
}

if MOTOR_DE_BASE_DE_DATOS == "sqlite":
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": ":memory:",
        }
    }

EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"

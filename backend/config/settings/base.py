"""Configuración común de TecnoFix Dolores (sección 4).

La importan ``dev.py``, ``test.py`` y ``prod.py``. Ningún secreto vive aquí:
todo lo sensible sale de variables de entorno (sección 4.3).
"""

from django.core.exceptions import ImproperlyConfigured

from config.entorno import (
    DIRECTORIO_BACKEND,
    cargar_archivo_de_entorno,
    leer_booleano,
    leer_lista,
    leer_texto,
)

cargar_archivo_de_entorno()

BASE_DIR = DIRECTORIO_BACKEND

SECRET_KEY = leer_texto("SECRET_KEY")
DEBUG = leer_booleano("DEBUG", False)
ALLOWED_HOSTS = leer_lista("ALLOWED_HOSTS")
CSRF_TRUSTED_ORIGINS = leer_lista("CSRF_TRUSTED_ORIGINS")

# ---------------------------------------------------------------------------
# Aplicaciones
# ---------------------------------------------------------------------------

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "django_filters",
    "drf_spectacular",
    "apps.core",
    "apps.cuentas",
    "apps.clientes",
    "apps.catalogo",
    "apps.ordenes",
    "apps.reportes",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "apps.core.codificacion.RevisarCodificacion",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

# ---------------------------------------------------------------------------
# Base de datos: PostgreSQL siempre; SQLite solo con DB_ENGINE=sqlite (plan B)
# ---------------------------------------------------------------------------

MOTOR_DE_BASE_DE_DATOS = leer_texto("DB_ENGINE", "postgres").strip().lower()

if MOTOR_DE_BASE_DE_DATOS == "postgres":
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": leer_texto("DB_NAME"),
            "USER": leer_texto("DB_USER"),
            "PASSWORD": leer_texto("DB_PASSWORD"),
            "HOST": leer_texto("DB_HOST", "localhost"),
            "PORT": leer_texto("DB_PORT", "5432"),
        }
    }
elif MOTOR_DE_BASE_DE_DATOS == "sqlite":
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }
else:
    raise ImproperlyConfigured(
        f"DB_ENGINE debe ser «postgres» o «sqlite»; tiene «{MOTOR_DE_BASE_DE_DATOS}»."
    )

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# ---------------------------------------------------------------------------
# Usuarios, sesión y CSRF (sección 4.2)
# ---------------------------------------------------------------------------

AUTH_USER_MODEL = "cuentas.Usuario"

AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"
    },
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

SESSION_COOKIE_AGE = 60 * 60 * 8
SESSION_SAVE_EVERY_REQUEST = True
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_HTTPONLY = False
CSRF_COOKIE_SAMESITE = "Lax"
# Un fallo de CSRF fuera de DRF (por ejemplo, el login protegido a mano)
# también responde con el formato único de error (sección 5.4).
CSRF_FAILURE_VIEW = "apps.core.errores.fallo_csrf"

# ---------------------------------------------------------------------------
# Idioma y zona horaria
# ---------------------------------------------------------------------------

LANGUAGE_CODE = "es-mx"
TIME_ZONE = "America/Mexico_City"
USE_I18N = True
USE_TZ = True

# ---------------------------------------------------------------------------
# Archivos estáticos y subidos
# ---------------------------------------------------------------------------

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

# ---------------------------------------------------------------------------
# Caché compartida entre procesos (bloqueo de login y throttling)
# ---------------------------------------------------------------------------

CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.db.DatabaseCache",
        "LOCATION": "cache_tecnofix",
        # Al pasar de MAX_ENTRIES, cada escritura borra las entradas vencidas.
        # Si aún sobran, Django borraría entradas vigentes por orden
        # alfabético (total / CULL_FREQUENCY), y las de bloqueo van primero.
        # Con un divisor mayor que cualquier total posible borra cero; con 0
        # vaciaría la caché completa.
        "OPTIONS": {"MAX_ENTRIES": 10_000, "CULL_FREQUENCY": 1_000_000_000},
    }
}

# ---------------------------------------------------------------------------
# IP del cliente (sección 8.6): la usan la bitácora, el bloqueo de login y los
# límites de peticiones. X-Forwarded-For la puede inventar cualquiera, así que
# solo se cree detrás de un proxy que la sobrescriba (Nginx en el compose).
# ---------------------------------------------------------------------------

CONFIAR_EN_X_FORWARDED_FOR = leer_booleano("CONFIAR_EN_X_FORWARDED_FOR", False)

# ---------------------------------------------------------------------------
# Correo (Mailpit en desarrollo) y enlace del frontend
# ---------------------------------------------------------------------------

EMAIL_BACKEND = leer_texto(
    "EMAIL_BACKEND", "django.core.mail.backends.smtp.EmailBackend"
)
EMAIL_HOST = leer_texto("EMAIL_HOST", "localhost")
EMAIL_PORT = int(leer_texto("EMAIL_PORT", "1025"))
DEFAULT_FROM_EMAIL = leer_texto(
    "DEFAULT_FROM_EMAIL", "TecnoFix Dolores <no-responder@tecnofix.local>"
)
FRONTEND_URL = leer_texto("FRONTEND_URL", "http://localhost:5173")

# ---------------------------------------------------------------------------
# Django REST Framework (sección 4.2)
# ---------------------------------------------------------------------------

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework.authentication.SessionAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
    "DEFAULT_RENDERER_CLASSES": [
        "djangorestframework_camel_case.render.CamelCaseJSONRenderer",
    ],
    "DEFAULT_PARSER_CLASSES": [
        "apps.core.lectores.LectorJson",
        "djangorestframework_camel_case.parser.CamelCaseMultiPartParser",
    ],
    "DEFAULT_PAGINATION_CLASS": "apps.core.paginacion.PaginacionTecnoFix",
    "PAGE_SIZE": 20,
    "DEFAULT_FILTER_BACKENDS": [
        "django_filters.rest_framework.DjangoFilterBackend",
    ],
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "EXCEPTION_HANDLER": "apps.core.errores.manejador_de_errores",
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon": "60/min",
        "user": "300/min",
        "login": "10/min",
        "recuperar": "5/hour",
    },
    # 0: siempre REMOTE_ADDR. 1: la última dirección de X-Forwarded-For.
    "NUM_PROXIES": 1 if CONFIAR_EN_X_FORWARDED_FOR else 0,
    "COERCE_DECIMAL_TO_STRING": False,
    "URL_FORMAT_OVERRIDE": None,
}

SPECTACULAR_SETTINGS = {
    "TITLE": "TecnoFix API",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "COMPONENT_SPLIT_REQUEST": True,
    "ENUM_NAME_OVERRIDES": {
        "EstadoOrdenEnum": "apps.core.esquema.OPCIONES_ESTADO_ORDEN",
        "TipoEquipoEnum": "apps.core.esquema.OPCIONES_TIPO_EQUIPO",
    },
    "POSTPROCESSING_HOOKS": [
        "drf_spectacular.hooks.postprocess_schema_enums",
        "apps.core.esquema.declarar_404_de_los_listados",
        "drf_spectacular.contrib.djangorestframework_camel_case.camelize_serializer_fields",
    ],
}

# ---------------------------------------------------------------------------
# Registro de eventos: los errores inesperados (500) dejan su traza aquí.
# ---------------------------------------------------------------------------

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {
        "consola": {"class": "logging.StreamHandler"},
    },
    "root": {"handlers": ["consola"], "level": "WARNING"},
    "loggers": {
        "apps": {"handlers": ["consola"], "level": "INFO", "propagate": False},
    },
}

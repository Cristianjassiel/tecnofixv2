# Documento técnico del backend — TecnoFix Dolores

**Stack:** Django 5.2 LTS + Django REST Framework
**Para quién:** los integrantes del equipo que van a escribir los agentes de OpenCode del backend (y los agentes del frontend que consumen la API).
**Versión del documento:** 1.4.8 — 12 de diciembre de 2026
**Va junto con:** `docs/frontend/documento-proyecto.md`, que define pantallas y tablas de formularios.

**Cambios en la 1.4.8:** se fija el plazo del enlace de recuperación de contraseña: 3 días, el valor por defecto de Django (8.4). Lo preguntó el arquitecto del frontend para sus datos simulados.

**Cambios en la 1.4.7:** se cierran todos los defectos del paso 4 (QA-15 a QA-20 corregidos y comprobados; ninguno abierto). El mensaje de un carácter no válido queda fijado (5.4); el filtro `activo` acepta `true`, `false`, `1` y `0`; el historial de una orden va del más reciente al más antiguo; tres límites conocidos más: el bloqueo por IP con accesos simultáneos, la búsqueda `q` que distingue acentos y los espacios en el filtro `activo` de usuarios (sección 22).

**Cambios en la 1.4.6:** decisiones que cerraron el paso 4 (QA del backend aprobado). El número de serie es único por cliente y no en todo el taller; una cuenta sin exactamente un rol no entra por la API; `variacion` es `null` en los ocho indicadores que cuentan existencias; un acceso correcto reinicia solo el contador del usuario, no el de la IP; el panel aplica el bloqueo y la bitácora de la API y cierra su cambio de contraseña; se fijan los valores por defecto de la orden de garantía y las reglas de cálculo del dashboard; `recuperar/` y `recuperar/confirmar/` quedan como excepción al token de seguridad; tres límites conocidos más, y los defectos abiertos QA-15 a QA-20 (sección 21).

**Cambios en la 1.4.5:** correcciones de la revisión de QA del paso 4 y decisiones que quedaban abiertas del paso 3. La IP solo se toma de `X-Forwarded-For` cuando una variable lo habilita; la caché ya no descarta un bloqueo vigente; el panel de administración deja de tocar cuentas y aparece el comando del primer administrador; un método que la ruta no atiende responde 405; `Indicador.valor` admite `null` y `variacion` es `null` en los indicadores de existencias; el administrador no puede cambiarse su propio rol; 409 al cambiar el cliente de un equipo con órdenes y al borrar un cliente con cuenta activa del portal; orden estable en los listados; el teléfono solo acepta dígitos ASCII; se corrige el patrón del grep de 15.4 y se anota un límite conocido de codificación.

**Cambios en la 1.4.4:** decisiones sobre las dudas del agente de base de datos en el paso 2: folio con una tabla contador; tabla intermedia de accesorios y llaves a usuarios con `PROTECT`; restricciones y panel de solo lectura ampliados; registro inicial del historial al crear una orden; costo final igual al total de la cotización (el ejemplo de 9.4 pasa de 1250 a 1400); un cliente sin cuenta no puede aprobar (el administrador le crea una); correos de demostración; reinicio de los datos de demostración y `preparar_demo --no-input`; carpeta temporal de archivos subidos en las pruebas.

**Cambios en la 1.4.3:** decisiones sobre las dudas del arquitecto en el paso 1: variable `DEFAULT_FROM_EMAIL`; 405, 406, 415 y el 501 de los marcadores salen como `DESCONOCIDO` con su código HTTP real; `GET /api/accesorios/` pide `catalogo:ver`; campos `numeroEquipos`, `tieneCuenta` y `numeroOrdenes` en los listados; periodo por defecto del dashboard: `mes`; la forma JSON de los reportes se fija en `contratos.md`; `backend/pyproject.toml` es del arquitecto.

**Cambios en la 1.4.2:** la tabla 5.2 y la matriz 7.2 decían que eliminar un cliente da 409 «si tiene órdenes»; ahora coinciden con la sección 10: 409 si tiene equipos registrados, aunque no tengan órdenes. Lo detectó el orquestador al abrir el paso 1.

**Cambios en la 1.4.1:** Django REST Framework sube de 3.17 a 3.18.2 o posterior (dentro de 3.18), porque las versiones anteriores a la 3.18.2 tienen fallas de seguridad de negación de servicio que afectan a una API que recibe JSON (GHSA-33wh-fxxf-88vv y GHSA-3547-9m27-7rxg). Lo detectó el agente de despliegue en el paso 0.

**Cambios en la 1.4:** integra las decisiones tomadas al escribir los agentes (antes en `cambios-documento-tecnico-1.4.md`): fábricas de datos de prueba del agente de base de datos; folio asignado por el modelo; excepción del estado para datos de demostración y fábricas; panel de administración de solo lectura en lo histórico; código de error `TOKEN_SEGURIDAD_INVALIDO`; bloqueo por IP a los 20 fallos; respuestas a las dudas de los agentes de funcionalidades; escala de gravedad de QA; despliegue en dos tiempos y paso 0; revisión en la computadora de Cristian; orquestador, áreas y bitácoras de ejecución (15.0 y 15.9).

**Cambios en la 1.3:** el arquitecto deja marcadores provisionales (modelo de usuario mínimo y endpoints «no implementado») que pasan a su dueño; su criterio de arranque ya no incluye producción; encabezado de los agentes con `name`, `description` y `mode`; los agentes no llevan código ni estructura de carpetas; plantilla de agente de 10 piezas.

**Cambios en la 1.2:** límites de campos alineados con las tablas de formularios del frontend; nombres de los campos del usuario en la API; montos con máximo de $100,000; diagnóstico y notas de reparación obligatorios; reglas del rango de reportes; filtro `vencidas`; la orden de garantía no cobra diagnóstico.

**Cambios en la 1.1:** PostgreSQL en todos los entornos; estado `devuelto` y acción `marcarSinReparacion`; dashboard por rol; bitácora de seguridad; `/api/salud/`; Mailpit para los correos; revisión en una sola computadora (puerto 8080); `preparar_demo`, plan B sin contenedores y guion de la demo.

---

## 0. Cómo usar este documento

Este documento es la **fuente única de verdad técnica del backend**. Cada agente de OpenCode se escribe a partir de él:

1. Lee las secciones 1 a 13 completas una vez: son las reglas que aplican a todos.
2. Ve a la sección 15 y busca la **ficha de tu agente**: ahí está su territorio (qué archivos puede tocar), qué contratos consume, cuáles publica y sus criterios de aceptación.
3. Arma el archivo del agente con la plantilla de la sección 16. Las reglas generales no se copian en cada agente: van una sola vez en `AGENTS.md` (sección 16.3).

Si algo de este documento no te alcanza para escribir tu agente, no lo inventes: se pregunta al líder de backend y se actualiza aquí.

**Límites de los campos:** las tablas de formularios del documento del frontend (sección 6) son la fuente de los mínimos, máximos y formatos de cada campo que se captura. Los serializers validan exactamente lo mismo; si un límite cambia, cambia en los dos documentos.

### Decisiones que ya están tomadas

No se discuten sin un motivo fuerte:

| Decisión | Valor |
|---|---|
| Lenguaje | Python 3.12 o 3.13 |
| Framework | Django 5.2 LTS (soporte de seguridad hasta abril de 2028) |
| API | Django REST Framework 3.18 (3.18.2 o posterior) |
| Contrato de la API | OpenAPI 3 generado con drf-spectacular |
| Base de datos | **PostgreSQL 16 en todos los entornos** (desarrollo, demo y CI). SQLite solo como plan B si fallan los contenedores, y en memoria para correr las pruebas rápido en local |
| Revisión final | Una sola computadora con internet. Todo (base de datos, API, front y correo) se levanta ahí con un comando |
| Autenticación | Sesión de Django (cookie httpOnly) + token CSRF. **Sin JWT** |
| Formato JSON | Claves en **camelCase** y en español (`fechaRecepcion`, `porPagina`) |
| Origen | Front y API en el **mismo origen**: proxy de Vite en desarrollo, Nginx en la revisión. Sin CORS |
| Frontend | Vite + React + Tailwind + React Router (lo definen los agentes del profe) |
| Gráficas del front | Chart.js + react-chartjs-2 (lo dice el documento del caso de estudio) |
| Commits | Solo el autor humano. Los agentes no hacen commit ni push |
| Archivos de agente | Solo texto: explican qué hacen y para qué, y remiten a secciones de este documento. Sin código ni estructura de carpetas (regla del profesor) |

---

## 1. Stack y dependencias

### 1.1 `backend/requirements.txt`

```text
Django>=5.2,<5.3
djangorestframework>=3.18.2,<3.19
drf-spectacular>=0.28
django-filter>=25.1
djangorestframework-camel-case>=1.4.2
psycopg[binary]>=3.2
Pillow>=11.0
openpyxl>=3.1
reportlab>=4.2
gunicorn>=23.0
```

### 1.2 `backend/requirements-dev.txt`

```text
-r requirements.txt
ruff
coverage
pip-audit
bandit
```

### 1.3 Para qué sirve cada una

| Paquete | Uso | Agente principal |
|---|---|---|
| Django | Modelos, ORM, migraciones, usuarios, grupos, sesiones, recuperar contraseña | Todos |
| djangorestframework | Serializers, vistas, permisos, paginación, throttling | Todos |
| drf-spectacular | Genera `openapi.yaml` y Swagger UI en desarrollo | Arquitecto |
| django-filter | Filtros por query string y orden con alias en camelCase | CRUD, flujo, reportes |
| djangorestframework-camel-case | Convierte `snake_case` de Python ↔ `camelCase` del JSON | Arquitecto |
| psycopg | Driver de PostgreSQL | Base de datos |
| Pillow | Fotos de evidencia | Flujo de órdenes |
| openpyxl | Exportar reportes a Excel | Reportes |
| reportlab | Exportar reportes a PDF. Se eligió sobre WeasyPrint porque instala sin librerías del sistema, también en Windows | Reportes |
| gunicorn | Servidor WSGI en producción | Despliegue |
| ruff | Lint y formato | Todos |
| coverage | Cobertura de pruebas | QA y seguridad |
| pip-audit, bandit | Vulnerabilidades en dependencias y en el código | QA y seguridad |

### 1.4 Regla de dependencias

- Ninguna dependencia nueva entra sin aprobación del orquestador (igual que en el frontend).
- Al crear el proyecto, el arquitecto genera `requirements.lock` con `pip freeze` para fijar versiones exactas. Todos instalan desde el lock.

---

## 2. Arquitectura general

### 2.1 Un solo origen

```
                 DESARROLLO                                   REVISIÓN (compose)
 Navegador ──► Vite :5173                       Navegador ──► Nginx :8080
                 ├── /            → React (HMR)                 ├── /            → dist/ de React
                 ├── /api/*       → proxy → Django :8000         ├── /api/*       → Gunicorn :8000
                 └── /media/*     → proxy → Django :8000         ├── /media/*     → volumen de media
                                                                 ├── /static/*    → volumen de static
                                                                 └── /django-admin/ → Gunicorn
                                                                            │
                                                                       PostgreSQL
```

Por qué así:

- El navegador ve todo en el mismo dominio, así que **no hay CORS** y la cookie de sesión funciona con `SameSite=Lax` sin trucos.
- El frontend nunca conoce la URL interna del backend: siempre llama rutas relativas (`/api/...`). En el `.env` del front, `VITE_API_URL` queda vacía o en `/api`.

### 2.2 Proxy de Vite (lo escribe el arquitecto del frontend)

```js
// frontend/vite.config.js (fragmento)
server: {
  proxy: {
    "/api": "http://localhost:8000",
    "/media": "http://localhost:8000",
  },
},
```

No se usa `changeOrigin: true`: así Django recibe `Host: localhost:5173`, que coincide con el `Origin` del navegador y la validación CSRF pasa.

### 2.3 Capas dentro del backend

Las vistas son delgadas. La lógica vive en servicios.

| Capa | Archivo | Contiene | No contiene |
|---|---|---|---|
| Modelo | `models.py` | Campos, restricciones, propiedades calculadas simples | Reglas de permisos, cambios de estado |
| Servicio | `services.py`, `flujo.py` | Reglas de negocio, transacciones, cambios de estado | Nada de `request` ni de HTTP |
| Consultas | `selectors.py` | Querysets filtrados por usuario, agregaciones de reportes | Escrituras |
| Serializer | `serializers.py` | Forma del JSON de entrada y salida, validación de campos | Lógica de negocio |
| Vista | `views.py` | Recibir petición → llamar servicio/selector → responder | Consultas complejas, reglas de negocio |
| Rutas | `urls.py` | Router de DRF | — |

Regla de oro: si una regla de negocio está en una vista o en un serializer, está en el lugar equivocado.

---

## 3. Estructura del repositorio

Monorepo. Una sola carpeta para todo el equipo.

```
tecnofix/
├── AGENTS.md                         → orquestador (reglas generales para todos los agentes)
├── .opencode/
│   └── agents/                       → orquestador
│       ├── orquestador.md
│       ├── back-arquitecto.md
│       ├── back-base-datos.md
│       ├── back-autenticacion.md
│       ├── back-flujo-ordenes.md
│       ├── back-crud.md
│       ├── back-reportes.md
│       ├── back-qa-seguridad.md
│       ├── back-despliegue.md
│       └── front-*.md                (los del frontend)
├── docs/
│   ├── backend/documento-tecnico.md  → líder de backend (este documento)
│   ├── frontend/documento-proyecto.md → líderes de frontend (pantallas y formularios)
│   ├── api/openapi.yaml              → arquitecto backend (generado, se versiona)
│   ├── backend/contratos.md          → arquitecto backend
│   ├── backend/permisos.md           → autenticación backend
│   ├── bitacoras/                    → orquestador (una bitácora por área, 15.0)
│   └── qa/backend/                   → QA y seguridad
├── backend/                          (ver 3.1)
├── frontend/                         (proyecto Vite del profe)
├── deploy/                           → despliegue
│   ├── Containerfile.api
│   ├── Containerfile.web
│   ├── nginx.conf
│   ├── compose.yaml
│   ├── iniciar.sh                (plan B sin contenedores, Linux)
│   └── iniciar.ps1               (plan B sin contenedores, Windows)
└── .github/workflows/                → despliegue
```

Los agentes van con prefijo `back-` / `front-` en una sola carpeta porque OpenCode arma el ID del agente con la ruta del archivo. Así el ID queda limpio (`back-crud`) y sin números.

### 3.1 `backend/`

```
backend/
├── manage.py
├── requirements.txt / requirements-dev.txt / requirements.lock
├── .env.example
├── config/
│   ├── settings/
│   │   ├── base.py          → arquitecto
│   │   ├── dev.py           → arquitecto
│   │   ├── test.py          → arquitecto
│   │   └── prod.py          → despliegue
│   ├── urls.py              → arquitecto
│   ├── wsgi.py / asgi.py    → arquitecto
└── apps/
    ├── core/                → arquitecto (salvo models/migrations)
    │   ├── errores.py           (excepciones de negocio + manejador de errores)
    │   ├── auditoria.py         (registrar_auditoria(); el modelo es de base de datos)
    │   ├── salud.py             (GET /api/salud/)
    │   ├── paginacion.py
    │   ├── filtros.py           (utilidades comunes de django-filter)
    │   └── esquema.py           (ajustes de drf-spectacular)
    ├── cuentas/             → autenticación (salvo models/migrations/admin)
    │   ├── models.py            → base de datos
    │   ├── permisos.py          (matriz rol → permisos, puede(), clase TienePermiso)
    │   ├── bloqueo.py           (bloqueo tras 5 intentos)
    │   ├── serializers.py, views.py, urls.py, services.py
    ├── clientes/            → CRUD (salvo models/migrations/admin)
    ├── catalogo/            → CRUD (salvo models/migrations/admin)
    ├── ordenes/             → flujo de órdenes (salvo models/migrations/admin)
    │   ├── flujo.py             (tabla de transiciones y cambiar_estado)
    │   ├── services.py, selectors.py, serializers.py, views.py, urls.py, filters.py
    ├── reportes/            → reportes (sin modelos)
    │   ├── selectors.py         (agregaciones)
    │   ├── exportar.py          (Excel y PDF)
    │   ├── serializers.py, views.py, urls.py
    └── <app>/tests/         → el agente dueño de la app
        ├── fabricas.py          → base de datos (fábricas de datos de prueba)
        └── test_modelos.py      → base de datos (pruebas de modelos y restricciones)
backend/tests/               → QA y seguridad (pruebas transversales)
```

**Todos los `models.py`, `migrations/` y `admin.py` son del agente de base de datos.** Ningún otro agente los edita: si necesita un campo, lo pide al orquestador.

**Fábricas de datos de prueba.** Las `fabricas.py` y `test_modelos.py` de cada app también son del agente de base de datos. Los demás agentes y QA crean los datos de sus pruebas con esas fábricas, no con funciones propias; si falta una, la piden al orquestador.

**Única excepción: los marcadores del arquitecto.** En la fase B1 el arquitecto deja un modelo de usuario mínimo (Django exige el usuario personalizado desde la primera migración) y una vista por endpoint que responde «no implementado» (501), para que el contrato salga completo desde el inicio. Esos marcadores no son suyos: el modelo de usuario pasa al agente de base de datos en B2 y las vistas pasan a su agente dueño en B3. Después de entregarlos, el arquitecto no vuelve a tocarlos.

`apps/core/management/commands/seed_demo.py` y `preparar_demo.py` también son del agente de base de datos.

---

## 4. Configuración

### 4.1 Settings divididos

| Archivo | Cuándo se usa | Lo esencial |
|---|---|---|
| `base.py` | Siempre (lo importan los demás) | Apps, DRF, spectacular, idioma, zona horaria, usuario personalizado, sesión, caché |
| `dev.py` | `runserver` | `DEBUG=True`, Swagger UI, PostgreSQL del compose (SQLite solo con `DB_ENGINE=sqlite`), correo a Mailpit |
| `test.py` | `manage.py test` | `MD5PasswordHasher` (las pruebas corren mucho más rápido), throttling desactivado. Usa PostgreSQL si está arriba; con `DB_ENGINE=sqlite` corre en memoria. La CI siempre prueba contra PostgreSQL |
| `prod.py` | Contenedor | `DEBUG=False`, cookies seguras, cabeceras de seguridad, logs a stdout |

`DJANGO_SETTINGS_MODULE` por defecto en `manage.py`: `config.settings.dev`.

### 4.2 Valores clave de `base.py`

```python
LANGUAGE_CODE = "es-mx"
TIME_ZONE = "America/Mexico_City"
USE_TZ = True

AUTH_USER_MODEL = "cuentas.Usuario"   # desde la PRIMERA migración; después ya no se puede cambiar fácil

SESSION_COOKIE_AGE = 60 * 60 * 8       # 8 horas (una jornada)
SESSION_SAVE_EVERY_REQUEST = True      # la sesión se renueva mientras el usuario trabaja
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_HTTPONLY = False           # el front DEBE poder leer csrftoken
CSRF_COOKIE_SAMESITE = "Lax"

# Caché compartida entre procesos de Gunicorn (bloqueo de login y throttling).
# LocMemCache NO sirve en producción: cada worker tendría su propio contador.
# MAX_ENTRIES y CULL_FREQUENCY altos a propósito: con los valores por defecto
# de Django (300 entradas, descarta un tercio) unos 250 intentos fallidos
# llenaban la tabla y borraban un bloqueo vigente (defecto QA-04). Con estos
# valores solo se borran las entradas ya vencidas; a cambio, la tabla puede
# crecer durante un ataque grande.
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.db.DatabaseCache",
        "LOCATION": "cache_tecnofix",
        "OPTIONS": {
            "MAX_ENTRIES": 10_000,
            "CULL_FREQUENCY": 1_000_000_000,
        },
    }
}
# Requiere: python manage.py createcachetable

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
        "recuperar": "5/hour",   # login y recuperar se aplican con ScopedRateThrottle en esas vistas
    },
    "COERCE_DECIMAL_TO_STRING": False,   # montos como número: 1250.0
    "URL_FORMAT_OVERRIDE": None,         # libera ?format; los reportes usan ?formato
}

SPECTACULAR_SETTINGS = {
    "TITLE": "TecnoFix API",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "COMPONENT_SPLIT_REQUEST": True,
    "POSTPROCESSING_HOOKS": [
        "drf_spectacular.hooks.postprocess_schema_enums",
        "apps.core.esquema.declarar_404_de_los_listados",
        "drf_spectacular.contrib.djangorestframework_camel_case.camelize_serializer_fields",
    ],
}
```

`MIDDLEWARE` incluye `apps.core.codificacion.RevisarCodificacion` antes de los demás: rechaza con 400 una petición cuya codificación declarada no se puede leer, en lugar de dejar que falle más adentro con un 500. Queda un caso conocido que sigue dando 500 (ver la sección 12).

### 4.3 Variables de entorno (`backend/.env.example`)

| Variable | Ejemplo | Para qué |
|---|---|---|
| `DJANGO_SETTINGS_MODULE` | `config.settings.dev` | Qué settings usar |
| `SECRET_KEY` | `cambia-esto` | Clave de Django. En producción, una larga y aleatoria |
| `DEBUG` | `1` | Solo en desarrollo |
| `ALLOWED_HOSTS` | `localhost,127.0.0.1` | Separadas por coma |
| `CSRF_TRUSTED_ORIGINS` | `http://localhost:5173` (en el compose: `http://localhost:8080`) | Orígenes desde los que se aceptan POST |
| `DB_ENGINE` | `postgres` (por defecto) | `sqlite` solo para el plan B |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | `tecnofix`, … | Conexión a PostgreSQL |
| `FRONTEND_URL` | `http://localhost:5173` (en el compose: `http://localhost:8080`) | Para armar el enlace del correo de recuperar contraseña |
| `EMAIL_HOST`, `EMAIL_PORT` | `localhost`, `1025` (`mailpit` dentro del compose) | Servidor SMTP de Mailpit; los correos se ven en `http://localhost:8025` |
| `EMAIL_BACKEND` | `django.core.mail.backends.smtp.EmailBackend` | En el plan B sin contenedores: `...console.EmailBackend` (el correo sale en la terminal) |
| `DEFAULT_FROM_EMAIL` | `TecnoFix Dolores <no-responder@tecnofix.local>` | Remitente del correo de recuperar contraseña |
| `CONFIAR_EN_X_FORWARDED_FOR` | `0` | Apagada por defecto. Con `1`, la IP del cliente se toma de `X-Forwarded-For`; sin ella, siempre de `REMOTE_ADDR`. Solo se enciende detrás de Nginx (en el compose), porque ahí la cabecera la escribe el proxy y no el cliente |
| `HTTPS` | `0` | `1` activa cookies `Secure` y HSTS (solo si hay certificado) |

Los secretos nunca se versionan. `.env` va en `.gitignore`; solo se sube `.env.example`.

---

## 5. Convenciones de la API

### 5.1 Reglas generales

| Tema | Regla |
|---|---|
| Prefijo | Todo bajo `/api/`. Sin versión en la URL (`/api/v1`) porque solo hay un cliente |
| Recursos | Plural y en español: `/api/clientes/`, `/api/ordenes/` |
| Barra final | Siempre: `/api/clientes/` y `/api/clientes/12/` (convención de Django) |
| Identificador | `id` numérico, salvo órdenes, que se buscan por `folio` |
| Claves JSON | camelCase en español, sin abreviaturas: `numeroSerie`, `fechaEntregaEstimada` |
| Valores de opciones | minúsculas sin acentos: `"diagnostico"`, `"tecnico"`. Con su etiqueta legible al lado cuando se muestran: `"estadoEtiqueta": "En diagnóstico"` |
| Fechas con hora | ISO 8601 con zona: `"2026-12-03T10:15:00-06:00"` |
| Solo fechas | `"2026-12-05"` |
| Dinero | Número con 2 decimales: `1250.0`. En pesos mexicanos |
| Acciones de negocio | `POST /api/<recurso>/<id>/<accion>/` con verbo en infinitivo: `/api/ordenes/1004/entregar/` |
| Campos de solo lectura | `id`, `folio`, `estado`, fechas automáticas, totales. Si el cliente los manda, se ignoran |

### 5.2 Códigos de respuesta

| Situación | Código |
|---|---|
| Lectura correcta | `200` |
| Creación | `201` con el recurso creado |
| Acción sin contenido (logout, eliminar) | `204` |
| Datos inválidos | `400` con `errores` por campo |
| Sin sesión o sesión vencida | `401` |
| Con sesión pero sin permiso | `403` |
| No existe, **o existe pero no es tuyo** | `404` (no se revela que existe) |
| Choca con el estado actual (transición inválida, ya calificada, cliente con equipos, equipo con órdenes) | `409` |
| Demasiados intentos | `429` |
| Error inesperado | `500` con mensaje genérico (el detalle va al log, nunca al cliente) |

### 5.3 Paginación, búsqueda, filtros y orden

Mismo contrato que espera el repositorio del frontend:

```
GET /api/clientes/?q=maria&pagina=2&porPagina=20&orden=-fechaRegistro
```

| Parámetro | Significado |
|---|---|
| `q` | Búsqueda libre en los campos que defina cada recurso |
| `pagina` | Página (desde 1) |
| `porPagina` | Tamaño de página. Máximo 100 |
| `orden` | Campo en camelCase; con `-` delante es descendente |
| Desempate | Todo listado paginado ordena además por `id` al final, aunque el usuario pida otro orden. Sin eso, dos filas con el mismo valor pueden repetirse o saltarse entre páginas (defecto QA-08) |
| Filtros | Nombres de una sola palabra cuando se pueda: `estado`, `tecnico`, `cliente`, `desde`, `hasta`. Si necesita dos palabras, el filtro se declara en camelCase con `field_name` en snake_case: `tipoEquipo = ChoiceFilter(field_name="tipo_equipo")` |

Respuesta de cualquier listado:

```json
{
  "items": [ { "id": 1, "nombreCompleto": "María López" } ],
  "total": 57,
  "pagina": 2,
  "porPagina": 20
}
```

Paginador (lo escribe el arquitecto):

```python
# apps/core/paginacion.py
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response


class PaginacionTecnoFix(PageNumberPagination):
    page_query_param = "pagina"
    page_size_query_param = "porPagina"
    max_page_size = 100

    def get_paginated_response(self, data):
        return Response({
            "items": data,
            "total": self.page.paginator.count,
            "pagina": self.page.number,
            "porPagina": self.get_page_size(self.request),
        })

    def get_paginated_response_schema(self, schema):
        return {
            "type": "object",
            "required": ["items", "total", "pagina", "porPagina"],
            "properties": {
                "items": schema,
                "total": {"type": "integer"},
                "pagina": {"type": "integer"},
                "porPagina": {"type": "integer"},
            },
        }
```

El orden se declara en cada `FilterSet` con el `OrderingFilter` de django-filter, que permite alias en camelCase:

```python
orden = django_filters.OrderingFilter(
    fields=(
        ("nombre_completo", "nombreCompleto"),
        ("fecha_registro", "fechaRegistro"),
    )
)
```

### 5.4 Formato de error

**Todas** las respuestas de error tienen esta forma. Es la que espera el frontend:

```json
{
  "mensaje": "Revisa los campos marcados.",
  "codigo": "VALIDACION",
  "errores": {
    "telefono": "Teléfono debe tener 10 dígitos.",
    "correo": "Ya existe un cliente con este correo."
  }
}
```

- `mensaje`: siempre apto para mostrarse al usuario, en español.
- `codigo`: uno de la tabla de abajo.
- `errores`: solo en `400`. Un mensaje por campo (el primero), con la clave en camelCase. Los errores que no son de un campo van en `errores.general`.

| `codigo` | HTTP | Cuándo |
|---|---|---|
| `VALIDACION` | 400 | Uno o más campos inválidos |
| `CREDENCIALES_INVALIDAS` | 401 | Usuario o contraseña incorrectos. También una cuenta que no tiene exactamente un rol (8.2) |
| `SESION_EXPIRADA` | 401 | No hay sesión o ya venció |
| `SIN_PERMISO` | 403 | El rol no tiene el permiso |
| `TOKEN_SEGURIDAD_INVALIDO` | 403 | Falló el CSRF: falta el token de seguridad o ya caducó. El front recarga la página |
| `NO_ENCONTRADO` | 404 | El recurso no existe o no es del usuario |
| `CONFLICTO` | 409 | Transición inválida, duplicado, borrado con dependencias |
| `DEMASIADAS_SOLICITUDES` | 429 | Bloqueo de login o throttling. Lleva `reintentarEn` (segundos) |
| `DESCONOCIDO` | 500 | Cualquier otra cosa. También 405, 406, 415 y el 501 de los marcadores, cada uno con su código HTTP real y un mensaje genérico |

Un texto con un carácter no válido (medio carácter o carácter nulo) responde 400 `VALIDACION` en su campo con «El texto tiene un carácter que no es válido. Revísalo y escríbelo de nuevo.» (defecto QA-17). En un campo de opciones, el carácter nulo da el mensaje de opción no válida de ese campo, también en español.

Excepciones de negocio (las usan todos los servicios):

```python
# apps/core/errores.py
from rest_framework import status
from rest_framework.exceptions import APIException


class ErrorDeNegocio(APIException):
    status_code = status.HTTP_409_CONFLICT
    codigo = "CONFLICTO"
    default_detail = "La operación no se puede realizar."


class Conflicto(ErrorDeNegocio):
    pass


class TransicionInvalida(Conflicto):
    default_detail = "La orden no puede pasar a ese estado desde su estado actual."


class SinPermiso(ErrorDeNegocio):
    status_code = status.HTTP_403_FORBIDDEN
    codigo = "SIN_PERMISO"
    default_detail = "No tienes permiso para realizar esta acción."
```

El `manejador_de_errores` traduce **todo** al formato de arriba:

| Excepción | Respuesta |
|---|---|
| `ErrorDeNegocio` y sus hijas | Su `status_code` y su `codigo` |
| `ValidationError` de DRF | 400 `VALIDACION`, aplanando a un mensaje por campo |
| `ValidationError` de Django (por ejemplo, de `full_clean`) | Se convierte a la de DRF y sigue igual |
| `NotAuthenticated` | **401** `SESION_EXPIRADA` (DRF con sesión devuelve 403 por defecto; aquí se corrige) |
| `AuthenticationFailed` | 401 `CREDENCIALES_INVALIDAS` |
| `PermissionDenied` | 403 `SIN_PERMISO`. Si es por CSRF: 403 `TOKEN_SEGURIDAD_INVALIDO` con el mensaje «Tu sesión de seguridad caducó. Recarga la página.» |
| `NotFound` / `Http404` | 404 `NO_ENCONTRADO` |
| `Throttled` | 429 `DEMASIADAS_SOLICITUDES` con `reintentarEn` |
| Cualquier otra | 500 `DESCONOCIDO`, se registra en el log con traza |

### 5.5 Acciones permitidas

Cada orden que devuelve la API trae `accionesPermitidas`: la lista de acciones que **el usuario actual** puede hacer sobre esa orden en su estado actual.

```json
"accionesPermitidas": ["entregar", "subirEvidencia"]
```

El frontend solo dibuja los botones que vienen ahí. Así la regla vive en un solo lugar (el backend) y el front no tiene que repetir la tabla de transiciones. Si alguien fuerza el botón, el backend igual responde 403 o 409.

### 5.6 Documentación viva

- `GET /api/schema/` devuelve el OpenAPI y `GET /api/docs/` muestra Swagger UI. **Solo con `DEBUG=True`.**
- El arquitecto genera y versiona `docs/api/openapi.yaml`:

```bash
python manage.py spectacular --file ../docs/api/openapi.yaml --validate --fail-on-warn
```

- Cualquier cambio de un endpoint debe regenerar ese archivo en el mismo commit. La CI falla si el archivo no coincide con el código.

### 5.7 Salud del servicio

`GET /api/salud/` (público, sin throttling; dueño: arquitecto). Responde `200` con `{ "estado": "ok", "baseDatos": "ok" }` o `503` con `"baseDatos": "error"` si no puede consultar la base. Lo usa el healthcheck del compose: Nginx no manda tráfico a la API hasta que responde 200. No revela versiones, rutas ni datos de configuración.

---

## 6. Modelo de datos

Lo escribe el agente de base de datos. Se conserva lo que ya funcionaba en la versión anterior, con estos cambios porque el proyecto empieza de cero:

- Usuario personalizado (`cuentas.Usuario`) desde la primera migración.
- `categoria_falla` en la orden, para que el reporte de fallas frecuentes agrupe por algo concreto y no por texto libre.
- `servicio` opcional en la cotización, para precargar precios desde el catálogo.
- `fecha_registro` en el cliente, para ordenar.
- Estado `devuelto` para equipos que se regresan sin reparar.
- `RegistroAuditoria` para los eventos de seguridad (sección 8.6).

### 6.1 Entidades

**`cuentas.Usuario`** (hereda de `AbstractUser`)
- `first_name`, `last_name`, `email` (único, obligatorio), `username`, `is_active`. En la API se llaman `nombre` (2–60), `apellidos` (2–80), `correo`, `usuario` (3–30; minúsculas, dígitos, punto y guion bajo; no editable después de crear) y `activo`.
- `telefono` (10 dígitos ASCII, opcional).
- `especialidad` (`celulares`, `laptops_tablets`, `general`): obligatoria si el rol es técnico; vacía en los demás roles.
- El rol es su **grupo** de Django: `Cliente`, `Recepcionista`, `Tecnico`, `Administrador`. Un usuario tiene exactamente un grupo.

**`clientes.Cliente`**
- `usuario` (OneToOne a Usuario, opcional: un cliente puede no tener cuenta).
- `nombre_completo` (3–120), `telefono` (10 dígitos ASCII, obligatorio), `correo` (opcional, único si existe), `direccion` (opcional, máx. 250).
- `fecha_registro` (automática).

**`clientes.Equipo`**
- `cliente` (FK, `related_name="equipos"`).
- `tipo` (`celular`, `laptop`, `tablet`), `marca` (2–50), `modelo` (1–80), `numero_serie` (4–60, único **por cliente**; se guarda en mayúsculas; solo letras, dígitos y guiones). La misma serie puede estar en dos clientes: así un aparato vendido se da de alta con su dueño nuevo, como un equipo aparte, y no ve las órdenes del anterior, `color` (opcional, máx. 30).

**`catalogo.Servicio`**
- `nombre` (3–120), `tipo_equipo` (mismas opciones que `Equipo.tipo`), `precio_refaccion`, `precio_mano_obra` (decimales de 0 a 100,000), `activo`.

**`catalogo.Accesorio`**
- `nombre` (único). Ejemplos de seed: Cargador, Funda, Memoria SD, Chip SIM, Lápiz óptico.

**`ordenes.OrdenServicio`**
- `folio` (entero único, desde 1001; es el identificador público). Lo asigna el modelo al crear la orden, sin repetirse aunque se registren dos órdenes al mismo tiempo y funcionando igual en PostgreSQL y SQLite. Ningún servicio ni pantalla lo calcula.
- `equipo` (FK), `tecnico` (FK a Usuario, opcional hasta que se asigna), `recibida_por` (FK a Usuario).
- `falla_reportada` (10–500), `categoria_falla` (`pantalla`, `bateria`, `carga`, `software`, `teclado`, `humedad`, `audio`, `camara`, `otro`).
- `diagnostico_tecnico`, `notas_reparacion` (opcionales, máx. 1000).
- `accesorios` (M2M a Accesorio, con tabla intermedia explícita y `on_delete=PROTECT` para que nada se borre en cascada; no cambia la API), `otros_accesorios` (máx. 200).
- `estado` (ver 6.2), `prioridad` (`normal`, `urgente`).
- `fecha_recepcion` (automática), `fecha_entrega_estimada` (fecha, no anterior a hoy), `fecha_entrega` (la fija el flujo).
- `costo_final` (decimal de 0 a 100,000, opcional; al terminar, por defecto es el total de la cotización, que ya incluye el cargo de diagnóstico, y solo se ajusta con una explicación en las notas), `metodo_pago` (`efectivo`, `tarjeta`, `transferencia`; opcional).
- `garantia_dias` (30 por defecto), `orden_original` (FK a sí misma, para órdenes de garantía).
- Propiedades: `es_de_garantia`, `esta_cerrada` (entregada o devuelta), `en_garantia` (entregada y dentro de los días de garantía; una orden devuelta nunca tiene garantía).

**`ordenes.Cotizacion`** (OneToOne con la orden, `related_name="cotizacion"`)
- `servicio` (FK opcional a `catalogo.Servicio`).
- `costo_refaccion`, `costo_mano_obra`, `cargo_diagnostico` (decimales de 0 a 100,000).
- `aprobada` (`None` = pendiente, `True`, `False`), `fecha_creacion`, `fecha_respuesta`.
- Propiedad: `total`.

**`ordenes.HistorialEstado`** (bitácora)
- `orden`, `estado_anterior` (vacío en el registro inicial), `estado_nuevo`, `usuario`, `fecha`, `comentario` (máx. 500).
- Solo se crea desde `flujo.py`: `cambiar_estado` para cada transición y, al crear la orden, un registro inicial de «sin estado» a `recibido`. No tiene endpoints de escritura. (Excepción: fábricas y datos de demostración, 9.2.)

**`ordenes.EvidenciaFoto`**
- `orden`, `imagen` (JPG/PNG, máx. 5 MB), `momento` (`recepcion`, `entrega`), `fecha`.

**`ordenes.Calificacion`** (OneToOne con la orden, `related_name="calificacion"`)
- `puntuacion` (1–5), `comentario` (opcional, máx. 500), `fecha`.

**`core.RegistroAuditoria`** (bitácora de seguridad, separada de la de estados)
- `fecha`, `usuario` (FK opcional: un login fallido puede no tener usuario), `usuario_texto` (lo que se tecleó, para logins fallidos), `accion` (ver 8.6), `objeto_tipo`, `objeto_id`, `detalle` (JSON con antes y después cuando aplica), `ip`.
- Solo se escribe con `registrar_auditoria()`. No tiene endpoints de escritura, ni edición ni borrado desde el admin de Django. (Única excepción: los eventos de ejemplo de `seed_demo`, que también se crean con `registrar_auditoria()`.)

### 6.2 Estados de la orden

| Valor en la API | Etiqueta | Constante |
|---|---|---|
| `recibido` | Recibido | `Estado.RECIBIDO` |
| `diagnostico` | En diagnóstico | `Estado.DIAGNOSTICO` |
| `revision` | En revisión (cotización enviada al cliente) | `Estado.REVISION` |
| `arreglando` | Arreglando | `Estado.ARREGLANDO` |
| `terminado` | Terminado | `Estado.TERMINADO` |
| `entregado` | Entregado | `Estado.ENTREGADO` |
| `rechazado` | Rechazado (el cliente no aceptó o el equipo no tiene arreglo) | `Estado.RECHAZADO` |
| `devuelto` | Devuelto sin reparar | `Estado.DEVUELTO` |

### 6.3 Reglas del agente de base de datos

- Restricciones en la base, no solo en Python: `UniqueConstraint`, `CheckConstraint` (montos entre 0 y 100,000, puntuación entre 1 y 5). Además: valores válidos de cada lista de opciones, número de serie en mayúsculas, correos únicos sin distinguir mayúsculas, `garantia_dias` no negativo, una orden no puede ser su propia orden original, y coherencia por estado (por ejemplo, una orden entregada o devuelta exige fecha de entrega, método de pago y costo final). Sin expresiones regulares en la base: los formatos los validan los serializers.
- **Folio:** se asigna con una tabla contador interna de una fila, sin API. Por eso las órdenes no se crean con `bulk_create`.
- **Usuarios:** todas las llaves foráneas a `Usuario` usan `PROTECT`; los usuarios no se borran, se desactivan. `first_name`, `last_name` y `username` se ajustan en la base a los límites de la API (60, 80 y 30), con una migración nueva encima de la 0001.
- **Longitudes que no fija 6.1:** nombre del accesorio 60; `objeto_tipo` 100, `objeto_id` 64 y `usuario_texto` 150 en `RegistroAuditoria`.
- Índices en lo que se filtra seguido: `OrdenServicio(estado)`, `OrdenServicio(tecnico, estado)`, `OrdenServicio(fecha_recepcion)`, `HistorialEstado(orden, fecha)`, `RegistroAuditoria(fecha)`, `RegistroAuditoria(accion, fecha)`.
- `on_delete=PROTECT` en todo lo que cuelga de una orden o un cliente: nada de borrados en cascada de información histórica.
- Los grupos de roles se crean con una **migración de datos** en `cuentas`, no con un comando aparte.
- Cada migración se revisa antes de aplicarse (`python manage.py sqlmigrate`) y nunca se editan migraciones ya subidas a GitHub. La migración del usuario mínimo que deja el arquitecto también se respeta: el usuario se completa con migraciones nuevas encima.
- **Panel de administración:** todos los modelos aparecen con búsqueda y filtros útiles. Son de solo lectura (ni edición ni borrado) la orden completa, su cotización, su calificación, sus evidencias, `HistorialEstado` y `RegistroAuditoria`, para que nadie se salte la máquina de estados ni borre el rastro. Servicios y accesorios no se borran desde el panel. Clientes y equipos se pueden editar, salvo el cliente de un equipo que ya tiene órdenes y el borrado de un cliente que tiene cuenta activa del portal, que quedan cerrados igual que en la API (sección 10). Ninguna cuenta de demostración tiene acceso al panel.
- **Cuentas en el panel:** los usuarios y los grupos solo se consultan. No se dan de alta, no se borran y son de solo lectura la contraseña, el nombre de usuario, el correo, el grupo, `activo`, `is_staff`, `is_superuser`, los permisos sueltos y la cuenta ligada a un cliente. Todo eso cambia por la API, que sí deja rastro en la bitácora de seguridad (8.6); el panel no lo dejaba (defecto QA-05). La contraseña propia se recupera con «¿Olvidaste tu contraseña?». El panel no cambia contraseñas: `password_change/` y `password_change/done/` responden 404 y la ficha de contraseña de un usuario, 403.
- **Acceso al panel:** el inicio de sesión del panel usa el mismo bloqueo de 8.3 y deja los mismos eventos de 8.6 que la API, con `origen: panel` en el detalle (defecto QA-03). La pieza (`apps/cuentas/panel.py`) es de autenticación; conectarla a `admin.site` en `apps/cuentas/admin.py` es de base de datos. El panel sí acepta superusuarios sin rol. Un número de serie escrito en minúsculas se guarda en mayúsculas también desde el panel.
- **Primer administrador:** `python manage.py crear_administrador` crea de forma interactiva una cuenta en el grupo Administrador, con las mismas validaciones que el alta de la API, sin acceso al panel y con su registro `usuario_creado` en la bitácora de seguridad. Es el único camino fuera de los datos de demostración, porque `createsuperuser` no asigna rol y el panel ya no lo puede dar. Necesita una terminal: dentro del compose se corre con `exec -it`.
- **Lo que no va en la base:** las reglas que dependen del rol o del día actual no se pueden proteger con restricciones. La especialidad obligatoria para técnicos y el «un solo grupo por usuario» los valida autenticación; la fecha estimada no anterior a hoy, el flujo de órdenes (los datos de demostración tienen órdenes de hace 90 días).
- **Fábricas y datos de demostración:** ver 3.1 y 14.1. Las fábricas y los comandos de demostración son la única excepción a la regla del estado (9.2).

---

## 7. Roles y permisos

### 7.1 Formato

Permisos con el formato `"entidad:accion"`, **el mismo que usa el frontend** en `domain/auth/permisos.js`. El backend es la autoridad: el front solo usa su copia para esconder botones y menús.

La matriz vive en `apps/cuentas/permisos.py` (dueño: autenticación) y se publica en `docs/backend/permisos.md`. El arquitecto del front copia esa matriz; QA verifica que sean iguales.

### 7.2 Matriz inicial

C = Cliente, R = Recepcionista, T = Técnico, A = Administrador.

| Permiso | C | R | T | A | Notas |
|---|---|---|---|---|---|
| `clientes:ver` | | ✔ | | ✔ | |
| `clientes:crear` | | ✔ | | ✔ | |
| `clientes:editar` | | ✔ | | ✔ | |
| `clientes:eliminar` | | | | ✔ | 409 si tiene equipos registrados (sección 10) |
| `equipos:ver` | | ✔ | ✔ | ✔ | |
| `equipos:crear` | | ✔ | | ✔ | |
| `equipos:editar` | | ✔ | | ✔ | |
| `equipos:eliminar` | | | | ✔ | 409 si tiene órdenes |
| `catalogo:ver` | | ✔ | ✔ | ✔ | Incluye `GET /api/accesorios/` |
| `catalogo:crear` | | | | ✔ | |
| `catalogo:editar` | | | | ✔ | Incluye activar/desactivar |
| `ordenes:ver` | ✔ | ✔ | ✔ | ✔ | C solo las suyas; T solo las asignadas |
| `ordenes:crear` | | ✔ | | ✔ | |
| `ordenes:editar` | | ✔ | | ✔ | Técnico, prioridad y fecha estimada; solo si no está cerrada |
| `ordenes:diagnosticar` | | | ✔ | ✔ | Incluye marcar "sin reparación" |
| `ordenes:cotizar` | | | ✔ | ✔ | |
| `ordenes:aprobar` | ✔ | | | | Aprobar o rechazar. Solo el dueño, desde su portal. Recepción no registra la respuesta en nombre del cliente: si el cliente no tiene cuenta, el administrador se la crea (8.5) |
| `ordenes:terminar` | | | ✔ | ✔ | |
| `ordenes:entregar` | | ✔ | | ✔ | |
| `ordenes:devolver` | | ✔ | | ✔ | Devolver sin reparar y cobrar el diagnóstico |
| `ordenes:garantia` | | ✔ | | ✔ | Crear orden de garantía |
| `ordenes:calificar` | ✔ | | | | Solo el dueño; orden entregada o devuelta |
| `evidencias:subir` | | ✔ | ✔ | ✔ | |
| `bitacora:ver` | | | | ✔ | Bitácora global de estados |
| `auditoria:ver` | | | | ✔ | Bitácora de seguridad |
| `usuarios:ver` | | | | ✔ | |
| `usuarios:crear` | | | | ✔ | |
| `usuarios:editar` | | | | ✔ | Incluye activar/desactivar y cambiar rol |
| `tecnicos:ver` | | ✔ | | ✔ | Lista de técnicos para asignar |
| `dashboard:ver` | | ✔ | ✔ | ✔ | Cada rol recibe sus propios indicadores (11.1) |
| `reportes:ver` | | | | ✔ | |

El administrador tiene todos los permisos **excepto** `ordenes:aprobar` y `ordenes:calificar`: esas son decisiones del cliente.

### 7.3 Cómo se aplica

```python
# apps/cuentas/permisos.py (contrato)
def puede(usuario, permiso: str) -> bool: ...

class TienePermiso(BasePermission):
    """Uso en una vista: permission_classes = [TienePermiso]
    y en la vista: permisos = {"list": "clientes:ver", "create": "clientes:crear", ...}"""
```

Dos niveles, los dos obligatorios:

1. **Por rol** (`TienePermiso`): ¿este rol puede hacer esta acción?
2. **Por objeto** (en `selectors.py`): el queryset ya viene filtrado por usuario. Un cliente que pide la orden de otro recibe **404**, no 403.

```python
# apps/ordenes/selectors.py
def ordenes_visibles(usuario):
    qs = OrdenServicio.objects.select_related("equipo__cliente", "tecnico")
    rol = rol_de(usuario)
    if rol == "cliente":
        return qs.filter(equipo__cliente__usuario=usuario)
    if rol == "tecnico":
        return qs.filter(tecnico=usuario)
    return qs  # recepcionista y administrador
```

Ninguna vista usa `OrdenServicio.objects.get(...)` directo: siempre parte de `ordenes_visibles(request.user)`.

---

## 8. Autenticación

Dueño: agente de autenticación.

### 8.1 Flujo de sesión con CSRF (SPA en el mismo origen)

```
1. Al cargar la app:      GET  /api/auth/csrf/         → 204 y deja la cookie csrftoken
2. Iniciar sesión:        POST /api/auth/login/        cabecera X-CSRFToken: <csrftoken>
                                                       → 200 con la sesión y cookie sessionid (httpOnly)
3. Cada petición:         cookies automáticas + X-CSRFToken en POST/PUT/PATCH/DELETE
4. Cerrar sesión:         POST /api/auth/logout/       → 204
```

Puntos que se olvidan seguido:

- Django **cambia el token CSRF al iniciar sesión**. El front debe leer la cookie `csrftoken` en cada petición, no guardarla una sola vez al arrancar.
- `SessionAuthentication` de DRF solo exige CSRF a usuarios autenticados. La vista de login se protege a mano con `@method_decorator(csrf_protect)` para evitar login CSRF.
- El front no guarda nada de la sesión en `localStorage`: la fuente de verdad es `GET /api/auth/me/`.

### 8.2 Endpoints

| Método y ruta | Público | Cuerpo | Respuesta |
|---|---|---|---|
| `GET /api/auth/csrf/` | Sí | — | `204` + cookie |
| `POST /api/auth/login/` | Sí | `{ usuario, contrasena }` (`usuario` acepta nombre de usuario o correo) | `200` sesión · `401` `CREDENCIALES_INVALIDAS` (también si la cuenta no tiene exactamente un rol) · `429` |
| `POST /api/auth/logout/` | No | — | `204` |
| `GET /api/auth/me/` | No | — | `200` sesión · `401` (también `SESION_EXPIRADA` si la sesión no tiene exactamente un rol) |
| `POST /api/auth/recuperar/` | Sí | `{ correo }` | **Siempre** `204`, exista o no el correo |
| `POST /api/auth/recuperar/confirmar/` | Sí | `{ uid, token, contrasena, confirmarContrasena }` | `204` · `400` (token inválido o contraseña débil) |

Forma de la sesión (igual que el contrato del frontend, más `permisos`):

```json
{
  "usuario": {
    "id": 3,
    "nombre": "Luis Pérez",
    "correo": "luis@tecnofix.mx",
    "rol": "tecnico"
  },
  "permisos": ["equipos:ver", "catalogo:ver", "ordenes:ver", "ordenes:diagnosticar"],
  "expiraEn": "2026-12-03T18:15:00-06:00"
}
```

**Cuentas sin exactamente un rol.** `rol` nunca llega `null`. Solo entra por la API una cuenta con exactamente un grupo de rol; una sin rol (como un superusuario de `createsuperuser`) o con un rol y otro grupo:

- En el login recibe el 401 `CREDENCIALES_INVALIDAS` de siempre, con el mismo mensaje. Cuenta como un fallo para el bloqueo y registra `login_fallido`, igual que una contraseña incorrecta.
- Si ya tiene sesión porque entró por el panel (comparten la cookie), `GET /api/auth/me/` responde 401 `SESION_EXPIRADA` sin cerrar la sesión, para no sacarla del panel; los endpoints con permiso responden 403 `SIN_PERMISO`, y `POST /api/auth/logout/` responde 204 y la cierra.
- El rechazo vive en el login de la API, no en la función de autenticación que comparte con el panel: si estuviera ahí, nadie podría entrar al panel.

### 8.3 Bloqueo tras 5 intentos

- Contador por **nombre de usuario normalizado** (minúsculas, sin espacios) y otro por IP, en la caché de base de datos.
- Por usuario: 5 fallos seguidos → bloqueo de 15 minutos → `429` `DEMASIADAS_SOLICITUDES` con `reintentarEn`.
- Por IP: 20 fallos seguidos → mismo bloqueo. Es más alto porque en la revisión todos los usuarios entran desde una sola computadora y comparten la IP: con 5, una persona que se equivoca bloquearía a todos.
- El mensaje es el mismo exista o no el usuario: «Usuario o contraseña incorrectos.» No se revela qué parte falló.
- Un login correcto reinicia **solo el contador de ese usuario**. El de la IP no se reinicia, y el acceso correcto tampoco ocupa lugar en él: si lo hiciera, 20 accesos correctos desde el mostrador bloquearían a todos. Si un acceso correcto reiniciara el de la IP, alguien con su propia cuenta podría intercalarla y probar contraseñas de otras cuentas sin llegar nunca a los 20 fallos (defecto QA-20, corregido). Con accesos correctos en curso al mismo tiempo que los fallos, el bloqueo por IP puede llegar antes de los 20, uno antes por cada acceso simultáneo; nunca deja pasar más de 20 (límite conocido, sección 12).
- Los intentos rechazados durante un bloqueo, o por falta de lugar en el contador, no se registran uno por uno en la bitácora: basta el evento `cuenta_bloqueada`, y así un ataque no la llena.
- El panel de administración aplica el mismo bloqueo (6.3).
- Además, throttle `login` de 10 por minuto por IP.

### 8.4 Recuperar contraseña (los 4 pasos del front)

1. El front manda el correo a `/api/auth/recuperar/`. El backend responde 204 siempre.
2. Si el correo existe y la cuenta está activa, se envía un enlace `FRONTEND_URL/recuperar/<uid>/<token>` generado con `default_token_generator` de Django. El enlace sirve **3 días** (el valor por defecto de `PASSWORD_RESET_TIMEOUT`, 259 200 segundos; el proyecto no lo cambia); vencido, `/confirmar/` responde 400 como un token inválido. El correo llega a la bandeja de Mailpit (`http://localhost:8025`); en el plan B sin contenedores se imprime en la terminal de `runserver`.
3. La pantalla del front manda `uid`, `token` y la nueva contraseña a `/confirmar/`. Se validan los `AUTH_PASSWORD_VALIDATORS` de Django (longitud mínima 8, no común, no solo números, no parecida al usuario).
4. Al confirmar, el token deja de servir (Django lo invalida porque cambió la contraseña) y se reinicia el contador de bloqueo.

### 8.5 Gestión de usuarios (admin)

| Método y ruta | Permiso |
|---|---|
| `GET /api/usuarios/` (filtros: `q`, `rol`, `activo`; `activo` acepta `true`, `false`, `1` y `0`, y otro valor da 400) | `usuarios:ver` |
| `POST /api/usuarios/` (`nombre`, `apellidos`, `usuario`, `correo`, `telefono`, `rol`, `especialidad`, `cliente`, `contrasena`; `cliente` solo si el rol es cliente) | `usuarios:crear` |
| `GET /api/usuarios/{id}/` | `usuarios:ver` |
| `PATCH /api/usuarios/{id}/` (`nombre`, `apellidos`, `correo`, `telefono`, `rol`, `especialidad`, `cliente`; nunca `usuario` ni `contrasena`) | `usuarios:editar` · 409 si el administrador intenta cambiar su propio rol |
| `POST /api/usuarios/{id}/activar/` | `usuarios:editar` |
| `POST /api/usuarios/{id}/desactivar/` | `usuarios:editar` · 409 si es él mismo |
| `GET /api/tecnicos/` (solo activos; `id`, `nombre`, `especialidad`, órdenes abiertas: las que no están entregadas ni devueltas, contadas con una sola consulta agregada) | `tecnicos:ver` |

El administrador no puede quitarse a sí mismo el rol, igual que no puede desactivarse: si lo intenta, responde 409 `CONFLICTO`, no cambia nada y no deja registro `usuario_editado`. Mandar su mismo rol no cuenta como cambio. Así el sistema no se queda sin ningún administrador.

La contraseña nunca viaja en las respuestas. Al crear un usuario, el admin define una contraseña inicial que pasa por los validadores de Django.

### 8.6 Bitácora de seguridad

Separada de la bitácora de estados de las órdenes. El helper `registrar_auditoria(accion, usuario, objeto=None, detalle=None, request=None)` vive en `apps/core/auditoria.py` (arquitecto); cada servicio lo llama en el momento del evento.

| `accion` | Quién la registra | Detalle |
|---|---|---|
| `login_correcto` | Autenticación | — |
| `login_fallido` | Autenticación | Usuario tecleado (nunca la contraseña) |
| `cuenta_bloqueada` | Autenticación | Hasta cuándo |
| `logout` | Autenticación | — |
| `recuperacion_solicitada` | Autenticación | Correo tecleado |
| `contrasena_cambiada` | Autenticación | — |
| `usuario_creado`, `usuario_editado` | Autenticación | Campos cambiados, antes y después (rol incluido) |
| `usuario_activado`, `usuario_desactivado` | Autenticación | — |
| `precio_cambiado` | CRUD (catálogo) | Precios antes y después |
| `servicio_activado`, `servicio_desactivado` | CRUD (catálogo) | — |
| `reporte_exportado` | Reportes | Reporte, formato y rango de fechas |

**Eventos del panel.** El inicio de sesión del panel registra `login_correcto`, `login_fallido` y `cuenta_bloqueada` con `origen: panel` en el detalle. Quien no tiene acceso al panel y escribe ahí su contraseña correcta queda como `login_fallido` con `origen: panel`; su contador se reinicia, porque la contraseña es correcta (defecto QA-19, corregido). El cierre de sesión del panel no se registra: no da acceso ni cambia nada; el evento `logout` es el de la API.

Consulta: `GET /api/auditoria/` (permiso `auditoria:ver`; dueño: autenticación). Filtros: `accion`, `usuario`, `desde`, `hasta`, `q`. Orden por defecto: más reciente primero. La IP sale de `X-Forwarded-For` **solo cuando `CONFIAR_EN_X_FORWARDED_FOR` está encendida** (4.3), y se toma la dirección que escribió el proxy; en cualquier otro caso se usa `REMOTE_ADDR`. Apagada por defecto a propósito: sin Nginx delante, cualquiera podía mandar esa cabecera inventada y así evitar el bloqueo por IP y los límites de peticiones (defecto QA-01). Solo se enciende en el compose, donde Nginx es el único proxy y **sobrescribe** la cabecera en lugar de agregarle valores.

---

## 9. Flujo de órdenes

Dueño: agente de flujo de órdenes. Es el corazón del sistema.

### 9.1 Máquina de estados

```
recibido ──► diagnostico ──► revision ──► arreglando ──► terminado ──► entregado
                  │              │
                  │              ▼
                  └─────────► rechazado ──► devuelto
```

| De | A | Acción (endpoint) | Permiso | Condición extra |
|---|---|---|---|---|
| `recibido` | `diagnostico` | `iniciar-diagnostico` | `ordenes:diagnosticar` | Ser el técnico asignado (o admin) |
| `diagnostico` | `revision` | `cotizar` | `ordenes:cotizar` | Ser el técnico asignado; crea la `Cotizacion` |
| `revision` | `arreglando` | `aprobar` | `ordenes:aprobar` | Ser el dueño de la orden |
| `revision` | `rechazado` | `rechazar` | `ordenes:aprobar` | Ser el dueño de la orden |
| `arreglando` | `terminado` | `terminar` | `ordenes:terminar` | Ser el técnico asignado; `costoFinal` obligatorio |
| `terminado` | `entregado` | `entregar` | `ordenes:entregar` | `metodoPago` obligatorio |
| `diagnostico` | `rechazado` | `marcar-sin-reparacion` | `ordenes:diagnosticar` | Ser el técnico asignado; `comentario` obligatorio (por qué no tiene arreglo) |
| `rechazado` | `devuelto` | `devolver` | `ordenes:devolver` | `metodoPago` obligatorio; `costoFinal` = `cargoDiagnostico` de la cotización, o 0 si no hubo cotización |

`entregado` y `devuelto` son los estados finales. Una orden devuelta no tiene garantía, pero el cliente sí puede calificarla (recibió el diagnóstico).

### 9.2 Único camino para cambiar el estado

```python
# apps/ordenes/flujo.py
from django.db import transaction
from django.utils import timezone

from apps.core.errores import SinPermiso, TransicionInvalida
from apps.cuentas.permisos import puede
from .models import Estado, HistorialEstado

TRANSICIONES = {
    (Estado.RECIBIDO, Estado.DIAGNOSTICO): "ordenes:diagnosticar",
    (Estado.DIAGNOSTICO, Estado.REVISION): "ordenes:cotizar",
    (Estado.REVISION, Estado.ARREGLANDO): "ordenes:aprobar",
    (Estado.REVISION, Estado.RECHAZADO): "ordenes:aprobar",
    (Estado.ARREGLANDO, Estado.TERMINADO): "ordenes:terminar",
    (Estado.TERMINADO, Estado.ENTREGADO): "ordenes:entregar",
    (Estado.DIAGNOSTICO, Estado.RECHAZADO): "ordenes:diagnosticar",
    (Estado.RECHAZADO, Estado.DEVUELTO): "ordenes:devolver",
}


@transaction.atomic
def cambiar_estado(orden, nuevo_estado, usuario, comentario=""):
    """Valida la transición y el permiso, guarda la orden completa
    y escribe la bitácora. Quien llama ya bloqueó la fila con
    select_for_update() y asignó antes los campos extra (costo_final,
    metodo_pago...) para que este save() los persista."""
    permiso = TRANSICIONES.get((orden.estado, nuevo_estado))
    if permiso is None:
        raise TransicionInvalida()
    if not puede(usuario, permiso):
        raise SinPermiso()

    anterior = orden.estado
    orden.estado = nuevo_estado
    if nuevo_estado in (Estado.ENTREGADO, Estado.DEVUELTO) and orden.fecha_entrega is None:
        orden.fecha_entrega = timezone.now()
    orden.save()

    HistorialEstado.objects.create(
        orden=orden,
        estado_anterior=anterior,
        estado_nuevo=nuevo_estado,
        usuario=usuario,
        comentario=comentario,
    )
    return orden
```

Reglas:

- **Nadie escribe `orden.estado = ...` fuera de `flujo.py`.** QA lo busca con `grep`. Única excepción: los comandos de datos de demostración y las fábricas de datos de prueba del agente de base de datos, porque se ejecutan antes de que exista `cambiar_estado`. Crean cada orden ya en su estado, con un historial coherente con la tabla 9.1 (fechas en orden, cotización si pasó por revisión, `costo_final` y `metodo_pago` donde corresponde), y nunca cambian el estado de una orden que ya existe.
- Cada servicio abre `transaction.atomic()`, bloquea la orden con `select_for_update()`, revisa propiedad (dueño o técnico asignado), asigna campos extra y llama a `cambiar_estado`. Si algo falla, no se guarda nada.
- `acciones_permitidas(orden, usuario)` vive también en `flujo.py` y se calcula con la misma tabla `TRANSICIONES`, más las acciones que no cambian estado.

Nombres válidos en `accionesPermitidas` y su endpoint:

| Acción | Endpoint |
|---|---|
| `editar` | `PATCH /api/ordenes/{folio}/` |
| `iniciarDiagnostico` | `iniciar-diagnostico/` |
| `cotizar` | `cotizar/` |
| `aprobar` | `aprobar/` |
| `rechazar` | `rechazar/` |
| `terminar` | `terminar/` |
| `entregar` | `entregar/` |
| `marcarSinReparacion` | `marcar-sin-reparacion/` |
| `devolver` | `devolver/` |
| `calificar` | `calificar/` |
| `registrarGarantia` | `garantia/` |
| `subirEvidencia` | `POST evidencias/` |

### 9.3 Endpoints de órdenes

| Método y ruta | Permiso | Cuerpo / filtros |
|---|---|---|
| `GET /api/ordenes/` | `ordenes:ver` | Filtros: `q` (folio, cliente, serie), `folio`, `cliente`, `serie`, `estado` (acepta varios: `estado=recibido&estado=diagnostico`), `tecnico`, `prioridad`, `desde`, `hasta`, `vencidas=1` (abiertas con fecha estimada anterior a hoy). Orden: `fechaRecepcion`, `folio`, `prioridad`, `fechaEntregaEstimada` |
| `POST /api/ordenes/` | `ordenes:crear` | `equipo`, `tecnico` (opcional), `fallaReportada`, `categoriaFalla`, `accesorios` (ids), `otrosAccesorios`, `prioridad`, `fechaEntregaEstimada` |
| `GET /api/ordenes/{folio}/` | `ordenes:ver` | — |
| `PATCH /api/ordenes/{folio}/` | `ordenes:editar` | `tecnico`, `prioridad`, `fechaEntregaEstimada`. 409 si está cerrada |
| `POST /api/ordenes/{folio}/iniciar-diagnostico/` | `ordenes:diagnosticar` | `comentario` (opcional) |
| `POST /api/ordenes/{folio}/cotizar/` | `ordenes:cotizar` | `diagnosticoTecnico` (obligatorio, 10–1000), `servicio` (opcional; activo y del tipo de equipo de la orden), `costoRefaccion`, `costoManoObra`, `cargoDiagnostico` |
| `POST /api/ordenes/{folio}/aprobar/` | `ordenes:aprobar` | — |
| `POST /api/ordenes/{folio}/rechazar/` | `ordenes:aprobar` | `comentario` (opcional) |
| `POST /api/ordenes/{folio}/terminar/` | `ordenes:terminar` | `notasReparacion` (obligatoria, 10–1000), `costoFinal` |
| `POST /api/ordenes/{folio}/entregar/` | `ordenes:entregar` | `metodoPago` |
| `POST /api/ordenes/{folio}/marcar-sin-reparacion/` | `ordenes:diagnosticar` | `comentario` (obligatorio, 10–500) |
| `POST /api/ordenes/{folio}/devolver/` | `ordenes:devolver` | `metodoPago` |
| `POST /api/ordenes/{folio}/calificar/` | `ordenes:calificar` | `puntuacion`, `comentario`. Solo si está `entregado` o `devuelto`; 409 si ya tiene calificación |
| `POST /api/ordenes/{folio}/garantia/` | `ordenes:garantia` | `fallaReportada`, `categoriaFalla`. Solo si está `entregado` y `enGarantia`; crea una orden nueva con `ordenOriginal`, fecha estimada de hoy + 5 días (en hora de México), prioridad `normal` y sin técnico; recepción lo ajusta después con `editar`. No hay límite de garantías por orden original. Si después se cotiza, su `cargoDiagnostico` es 0 |
| `GET /api/ordenes/{folio}/historial/` | `ordenes:ver` | Bitácora de esa orden, del registro más reciente al más antiguo |
| `GET /api/ordenes/{folio}/evidencias/` | `ordenes:ver` | — |
| `POST /api/ordenes/{folio}/evidencias/` | `evidencias:subir` | `multipart/form-data`: `imagen`, `momento`. El archivo se guarda con un nombre aleatorio, imposible de adivinar (nunca consecutivo ni basado en el folio) |
| `GET /api/bitacora/` | `bitacora:ver` | Filtros: `folio`, `usuario`, `estado`, `desde`, `hasta` |

No hay `DELETE` de órdenes: una orden nunca se borra.

### 9.4 Forma de una orden

Listado (forma corta):

```json
{
  "folio": 1004,
  "estado": "terminado",
  "estadoEtiqueta": "Terminado",
  "prioridad": "normal",
  "cliente": { "id": 5, "nombreCompleto": "María López" },
  "equipo": { "id": 12, "tipo": "celular", "marca": "Samsung", "modelo": "Galaxy A54" },
  "tecnico": { "id": 3, "nombre": "Luis Pérez" },
  "fechaRecepcion": "2026-12-01T10:15:00-06:00",
  "fechaEntregaEstimada": "2026-12-05"
}
```

Detalle (forma completa):

```json
{
  "folio": 1004,
  "estado": "terminado",
  "estadoEtiqueta": "Terminado",
  "prioridad": "normal",
  "categoriaFalla": "pantalla",
  "fallaReportada": "La pantalla tiene líneas verdes y no responde al tacto.",
  "diagnosticoTecnico": "Display dañado por golpe. Requiere cambio de módulo.",
  "notasReparacion": "Se cambió el módulo de pantalla y se probó el táctil.",
  "cliente": { "id": 5, "nombreCompleto": "María López", "telefono": "4181234567" },
  "equipo": {
    "id": 12, "tipo": "celular", "marca": "Samsung",
    "modelo": "Galaxy A54", "numeroSerie": "R58T90ABCDE", "color": "Negro"
  },
  "tecnico": { "id": 3, "nombre": "Luis Pérez" },
  "recibidaPor": { "id": 2, "nombre": "Ana Ramírez" },
  "accesorios": [ { "id": 1, "nombre": "Cargador" } ],
  "otrosAccesorios": "",
  "fechaRecepcion": "2026-12-01T10:15:00-06:00",
  "fechaEntregaEstimada": "2026-12-05",
  "fechaEntrega": null,
  "cotizacion": {
    "servicio": { "id": 4, "nombre": "Cambio de pantalla" },
    "costoRefaccion": 850.0,
    "costoManoObra": 400.0,
    "cargoDiagnostico": 150.0,
    "total": 1400.0,
    "aprobada": true,
    "fechaCreacion": "2026-12-02T09:40:00-06:00",
    "fechaRespuesta": "2026-12-02T13:05:00-06:00"
  },
  "costoFinal": 1400.0,
  "metodoPago": null,
  "garantiaDias": 30,
  "enGarantia": false,
  "esDeGarantia": false,
  "ordenOriginal": null,
  "calificacion": null,
  "accionesPermitidas": ["entregar", "subirEvidencia"]
}
```

---

## 10. Módulos CRUD

Dueño: agente CRUD (una instancia por recurso). Todos siguen el mismo patrón: `ModelViewSet` (o `GenericViewSet` con los mixins necesarios), `TienePermiso`, `FilterSet` propio, serializers de lectura y escritura separados si cambian mucho.

| Recurso | Rutas | Búsqueda `q` en | Filtros | Reglas especiales |
|---|---|---|---|---|
| Clientes | `/api/clientes/`, `/api/clientes/{id}/`, `/api/clientes/{id}/ordenes/` (historial) | nombre, teléfono, correo | — | `DELETE` → 409 si tiene equipos registrados, aunque no tengan órdenes; el mensaje pide eliminar primero sus equipos. `DELETE` → 409 también si tiene cuenta **activa** del portal; el mensaje pide desactivar primero la cuenta, porque si no quedaría suelta. Con la cuenta ya desactivada el borrado se permite: la cuenta queda inactiva y no puede entrar, y los usuarios nunca se borran (6.3) |
| Equipos | `/api/equipos/`, `/api/equipos/{id}/`, `/api/equipos/{id}/ordenes/` (historial) | marca, modelo, número de serie | `cliente`, `tipo` | `numeroSerie` único **por cliente**: repetido en el mismo cliente, al crear o al editar, responde 400 con «Este cliente ya tiene un equipo con ese número de serie.»; al cambiar el cliente se revisa contra el nuevo. La misma serie con otro cliente se permite (6.1); `DELETE` → 409 si tiene órdenes. Cambiar el `cliente` de un equipo que ya tiene órdenes → 409: el cliente nuevo vería las órdenes del anterior (defecto QA-14). El mensaje pide dar de alta un equipo nuevo para el otro cliente. Sin órdenes, el cambio se permite |
| Servicios (catálogo) | `/api/servicios/`, `/api/servicios/{id}/`, `/api/servicios/{id}/activar/`, `/desactivar/` | nombre | `tipoEquipo`, `activo` (acepta `true`, `false`, `1` y `0`; otro valor da 400) | Sin `DELETE`: se desactiva. Los técnicos solo ven los activos |
| Accesorios | `/api/accesorios/` (solo lectura, permiso `catalogo:ver`) | — | — | Lista corta, sin paginación |

Campos calculados de los listados, que piden las tablas 7.1 y 7.2 del documento del frontend: el cliente trae `numeroEquipos` y `tieneCuenta` (si tiene usuario para el portal); el equipo trae `numeroOrdenes`. Se calculan en la consulta, sin una consulta extra por fila.

---

## 11. Dashboard y reportes

Dueño: agente de reportes. Sin modelos propios: solo consultas sobre las tablas de órdenes.

### 11.1 Resumen del dashboard

`GET /api/dashboard/resumen/?periodo=7d|30d|mes|anio` (permiso `dashboard:ver`). Sin `periodo`, se usa `mes`, igual que el rango por defecto de los reportes (11.2).

Un solo endpoint con la misma forma para todos; **cada rol recibe solo sus indicadores, series y actividad**. El cliente no tiene dashboard: su inicio es "Mis órdenes".

| Rol | `indicadores` | `series` | `actividadReciente` |
|---|---|---|---|
| Administrador | `ordenesAbiertas`, `ingresos`, `tiempoPromedio`, `calificacionPromedio`, `cotizacionesPendientes` | `ordenesPorDia`, `ingresosPorDia`, `ordenesPorEstado` | Últimos 10 cambios de estado de todo el taller |
| Recepcionista | `listasParaEntregar` (terminadas + rechazadas por devolver), `cotizacionesPendientes`, `fechaVencida` (abiertas con fecha estimada pasada), `recibidasHoy`, `cobradoHoy` | `ordenesPorEstado` | Últimos 10 cambios de estado |
| Técnico | `misAbiertas`, `misUrgentes`, `porDiagnosticar`, `enReparacion`, `terminadasEnPeriodo` | `ordenesPorEstado` (solo las suyas) | Últimos 10 cambios de sus órdenes |

Ejemplo de la respuesta del administrador:

```json
{
  "indicadores": [
    { "id": "ordenesAbiertas", "etiqueta": "Órdenes abiertas", "valor": 18, "unidad": "ordenes", "variacion": null },
    { "id": "ingresos", "etiqueta": "Ingresos", "valor": 24350.0, "unidad": "mxn", "variacion": -0.05 },
    { "id": "tiempoPromedio", "etiqueta": "Tiempo promedio de reparación", "valor": 3.4, "unidad": "dias", "variacion": null },
    { "id": "calificacionPromedio", "etiqueta": "Calificación promedio", "valor": 4.6, "unidad": "estrellas", "variacion": 0.02 },
    { "id": "cotizacionesPendientes", "etiqueta": "Cotizaciones sin respuesta", "valor": 4, "unidad": "ordenes", "variacion": null }
  ],
  "series": {
    "ordenesPorDia": [ { "fecha": "2026-12-01", "valor": 5 } ],
    "ingresosPorDia": [ { "fecha": "2026-12-01", "valor": 3200.0 } ],
    "ordenesPorEstado": [ { "estado": "recibido", "etiqueta": "Recibido", "valor": 6 } ]
  },
  "actividadReciente": [
    { "folio": 1004, "estadoNuevo": "terminado", "usuario": "Luis Pérez", "fecha": "2026-12-03T12:20:00-06:00" }
  ],
  "actualizadoEn": "2026-12-03T12:30:00-06:00"
}
```

`variacion` compara con el periodo anterior de la misma duración (0.12 = +12 %). Es `null` cuando no aplica o no hay datos previos. Es `null` siempre en los ocho indicadores que cuentan existencias del momento y no hechos de un periodo: `ordenesAbiertas`, `cotizacionesPendientes`, `listasParaEntregar`, `fechaVencida`, `misAbiertas`, `misUrgentes`, `porDiagnosticar` y `enReparacion`. Comparar un conteo del momento contra el del inicio del periodo daba variaciones sin sentido, como +1100 %. Solo llevan variación los que cuentan hechos: `ingresos`, `tiempoPromedio`, `calificacionPromedio`, `terminadasEnPeriodo`, y `recibidasHoy` y `cobradoHoy`, que comparan hoy contra ayer.

Reglas de cálculo: `ingresos` y `cobradoHoy` suman `costoFinal` de órdenes entregadas **y devueltas** (el diagnóstico cobrado es ingreso); `tiempoPromedio` usa solo órdenes entregadas (una devuelta no se reparó). `mes` y `anio` son el mes y el año calendario en curso. Los indicadores «de hoy» de recepción (`recibidasHoy`, `cobradoHoy`) no dependen del periodo elegido. Los días se cuentan en hora de México.

Más reglas de cálculo: `porDiagnosticar` suma las órdenes en `recibido` y en `diagnostico`; `ordenesPorEstado` cuenta las órdenes recibidas en el periodo, agrupadas por su estado actual; `calificacionPromedio` usa la fecha de la calificación, no la de la orden. Un conteo o una suma sin datos es `0`.

`valor` puede llegar `null`: es un promedio o una razón sin datos en el periodo, como `tiempoPromedio` o `calificacionPromedio` cuando no hubo órdenes. Es distinto de `0`, que es un dato real. El frontend muestra «Sin datos» en ese caso y no una cifra.

### 11.2 Reportes del documento del caso de estudio

Todos aceptan `?desde=&hasta=` (por defecto, el mes actual; `hasta` no anterior a `desde`, rango máximo de 366 días, 400 si no se cumple) y `?formato=json|xlsx|pdf` (por defecto `json`). Una fecha válida pero fuera del rango que el cálculo puede manejar, como `9999-12-31`, también responde 400 y no 500 (defecto QA-06): una fecha posterior a `9999-12-30` responde 400 `VALIDACION` en `desde` o `hasta` con «Escribe una fecha anterior al 31/12/9999.». El `formato` lo decide siempre ese parámetro: la cabecera `Accept` del navegador no cambia la respuesta, y pedir un reporte con el `Accept` de Excel o de PDF ya no responde 406 (defecto QA-09). Tampoco responde 406 un reporte en `json` pedido con ese `Accept`: sale en JSON (defecto QA-16, corregido). Permiso: `reportes:ver`. La forma JSON de cada reporte la fija `docs/backend/contratos.md` (sección 5.5), alineada con las tablas y gráficas de la sección 8.2 del documento del frontend.

| Ruta | Contenido |
|---|---|
| `GET /api/reportes/ordenes-por-tecnico/` | Por técnico: órdenes recibidas, terminadas, entregadas, abiertas |
| `GET /api/reportes/tiempo-promedio/` | Días promedio de recepción a entrega de órdenes **entregadas**, por tipo de equipo y por técnico |
| `GET /api/reportes/ingresos/` | Suma de `costoFinal` de órdenes entregadas y devueltas, por día, por método de pago y separando reparaciones (órdenes entregadas) de diagnósticos (órdenes devueltas) |
| `GET /api/reportes/fallas-frecuentes/` | Conteo por `categoriaFalla` y tipo de equipo |

Exportación:

- `xlsx` y `pdf` responden con el archivo y `Content-Disposition: attachment; filename="tecnofix-ingresos-2026-12.xlsx"`, con la forma `tecnofix-<reporte>-<periodo>.<ext>`.
- En «órdenes por técnico» aparecen también los técnicos activos sin movimiento en el periodo, con sus valores en ceros.
- **Excel:** cualquier texto que empiece con `=`, `+`, `-` o `@` se escribe con un apóstrofo delante (evita inyección de fórmulas).
- **PDF:** todo texto que venga de usuarios se escapa antes de meterlo en un `Paragraph` de ReportLab, porque ReportLab interpreta etiquetas tipo XML.
- Las agregaciones se hacen en la base (`annotate`, `aggregate`, `TruncDate`), no en Python con ciclos.

---

## 12. Seguridad

Responsables: cada agente en su módulo; el agente de QA y seguridad lo verifica.

| Riesgo | Control |
|---|---|
| Acceso a datos ajenos (IDOR) | Querysets filtrados por usuario (sección 7.3). Respuesta 404 |
| Asignación masiva | Serializers con `fields` explícitos (nunca `"__all__"`) y `read_only_fields` para `estado`, `folio`, montos calculados |
| CSRF | Sesión + `X-CSRFToken`; login protegido a mano. `recuperar/` y `recuperar/confirmar/` no lo piden sin sesión: un formulario trampa no gana nada con ellas (15.7) |
| Fuerza bruta | Bloqueo tras 5 intentos + throttling, también en el panel; un acceso correcto solo reinicia el contador del usuario (8.3) |
| IP del cliente inventada | `X-Forwarded-For` solo se toma en cuenta con `CONFIAR_EN_X_FORWARDED_FOR` encendida y Nginx delante (4.3 y 8.6). Si no, se usa `REMOTE_ADDR` |
| Bloqueo borrado al llenar la caché | `MAX_ENTRIES` y `CULL_FREQUENCY` altos: solo se descartan entradas vencidas (4.2) |
| Cambios de cuentas sin rastro | El panel de administración no da de alta, no borra ni edita cuentas: todo pasa por la API, que registra en la bitácora (6.3 y 8.6) |
| Peticiones mal armadas | Cuerpo que no es JSON, codificación inválida o JSON truncado responden 400, no 500 (4.2) |
| Enumeración de usuarios | Mismo mensaje en login fallido; recuperar contraseña siempre responde 204 |
| Sesión robada por XSS | Cookie de sesión `httpOnly`; el front no guarda nada sensible en `localStorage` |
| Subida de archivos | Solo JPG/PNG validados con Pillow, máximo 5 MB, nombre de archivo aleatorio generado por el servidor. Nginx sirve `/media` sin listado de archivos |
| Inyección en exportaciones | Escape en Excel y PDF (sección 11.2) |
| Fuga de información en errores | `DEBUG=False` en producción; el 500 devuelve mensaje genérico |
| Secretos | Solo en variables de entorno; `.env` fuera de git |
| Dependencias vulnerables | `pip-audit` en la CI |
| Falta de rastro | Bitácora de seguridad (8.6) de logins, bloqueos, cambios de rol y de precios; de solo lectura |
| Configuración de producción | `python manage.py check --deploy --settings=config.settings.prod` sin advertencias, salvo las de HTTPS: la revisión es local por HTTP y esas advertencias se documentan en `deploy/README.md` |

`prod.py` incluye como mínimo: `DEBUG=False`, `SECURE_CONTENT_TYPE_NOSNIFF=True`, `X_FRAME_OPTIONS="DENY"`, `SECURE_REFERRER_POLICY="same-origin"`, `SECURE_PROXY_SSL_HEADER` (detrás de Nginx) y, con `HTTPS=1`, `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE` y HSTS.

**Límite conocido.** Una petición con un `charset` que no es de texto y además parámetros en la dirección sigue respondiendo 500: el fallo ocurre dentro de Django, antes de llegar al código del proyecto. Se deja así a propósito, porque corregirlo pide tocar `config/wsgi.py` y el riesgo es mayor que el beneficio: no expone datos ni se salta ninguna regla, solo devuelve el error equivocado. Queda anotado en el reporte de QA.

**Más límites conocidos,** aceptados para la revisión local y anotados en el reporte de QA:

- **Diferencia de tiempo al pedir la recuperación.** El correo se manda antes de responder, así que una cuenta que existe tarda un poco más que una que no. En la revisión Mailpit responde al instante.
- **Tope del costo final.** El costo final llega a 100,000, pero una cotización puede sumar hasta 300,000 (tres montos de 100,000). Una reparación de más de 100,000 no es un caso real del taller.
- **Enlace «Cambiar contraseña» del panel.** El encabezado de Django lo sigue mostrando y lleva al 404. Es solo estético: quitarlo pide una plantilla propia del panel.
- **Bloqueo por IP con accesos simultáneos.** Cada acceso correcto en curso ocupa un lugar mientras se revisa, así que el bloqueo por IP puede llegar antes de los 20 fallos (con 3 accesos al mismo tiempo, al fallo 17). Nunca deja pasar más de 20, y además está el límite de 10 inicios de sesión por minuto.
- **Búsqueda que distingue acentos.** `q` no encuentra «María» si se escribe «maria». Corregirlo pide la extensión `unaccent` de PostgreSQL y cambiar los filtros; queda para después de la revisión.
- **Espacios en el filtro `activo` de usuarios.** `?activo=%20` responde 200 sin filtrar, mientras que en servicios da 400. No expone datos.

---

## 13. Pruebas

### 13.1 Quién prueba qué

| Agente | Pruebas | Ubicación |
|---|---|---|
| Cada agente constructor | Las de su módulo: casos felices, validaciones, permisos de su recurso | `apps/<app>/tests/` |
| QA y seguridad | Transversales: matriz de permisos completa, IDOR, CSRF, bloqueo, contrato OpenAPI, flujo de punta a punta | `backend/tests/` |

### 13.2 Herramientas y convenciones

- `django.test` + `rest_framework.test.APITestCase` y `APIClient`. Sin pytest (una dependencia menos).
- Para probar CSRF: `APIClient(enforce_csrf_checks=True)`.
- Datos de prueba con las fábricas de `apps/<app>/tests/fabricas.py` (sin factory_boy), que escribe el agente de base de datos y usan todos los demás (3.1).
- Contraseña de usuarios de prueba: `prueba1234`.
- Los tests usan `config.settings.test` (hasher MD5). Con eso, la suite que antes tardaba 90-120 s baja a segundos. En pruebas, `MEDIA_ROOT` apunta a una carpeta temporal, para que las fotos de prueba nunca se escriban en `backend/media/`.
- En local se pueden correr contra SQLite en memoria (`DB_ENGINE=sqlite`) para ir rápido, pero **la CI y la aprobación de fase siempre son contra PostgreSQL**: `select_for_update`, las restricciones y las agregaciones con fechas se comportan distinto en SQLite.

### 13.3 Comandos

Todos dentro de `backend/` con el entorno virtual activo:

```bash
python manage.py test --settings=config.settings.test                 # todo
python manage.py test apps.ordenes --settings=config.settings.test    # una app
coverage run manage.py test --settings=config.settings.test && coverage report
ruff check . && ruff format --check .
python manage.py spectacular --file ../docs/api/openapi.yaml --validate --fail-on-warn
pip-audit -r requirements.lock
bandit -r apps -x "*/tests/*"
```

### 13.4 Mínimos para dar por buena una fase

- Todas las pruebas en verde contra PostgreSQL.
- Cobertura ≥ 80 % en `services.py`, `flujo.py`, `permisos.py` y `selectors.py`.
- `ruff` sin errores.
- `openapi.yaml` regenerado y sin advertencias.

---

## 14. Datos de demo, desarrollo local y despliegue

### 14.1 Datos de demo

`python manage.py seed_demo` (dueño: base de datos). Reinicia y carga:

- Las mismas cuentas de siempre (contraseña `demo1234`): `roberto` (Administrador), `ana` (Recepcionista), `luis` (Técnico, celulares), `jorge` (Técnico, laptops y tablets), `maria`, `joseluis`, `anakaren` (Clientes; `maria` con una cotización pendiente).
- Al menos 25 clientes, 35 equipos y 40 órdenes repartidas en todos los estados y en los últimos 90 días, para que el dashboard y los reportes tengan datos.
- Catálogo con al menos 12 servicios y los accesorios base.
- Datos verosímiles en español de México e inventados: el personal usa correos `@tecnofix.mx`, como los ejemplos de este documento; los clientes, `@example.com`, un dominio reservado para ejemplos.
- Los clientes cuyas órdenes pasaron por aprobación tienen cuenta, aunque sean más que las tres del guion; las cuentas documentadas siguen siendo `maria`, `joseluis` y `anakaren`.
- Se construye con las fábricas de datos de prueba, así que respeta las mismas reglas (historial coherente, folio automático). Al reiniciar borra los datos del negocio, la bitácora de seguridad y sus propias cuentas; conserva a los demás usuarios, como un superusuario creado a mano. Los eventos de auditoría de ejemplo quedan con la fecha de la carga.

**Estas mismas credenciales las usan los datos simulados del frontend**, para que cambiar de mocks a la API real no cambie cómo se entra.

`python manage.py preparar_demo` (dueño: base de datos) deja la base lista justo antes de la revisión: borra todo, migra, crea la tabla de caché, corre `seed_demo` y garantiza estos casos para el guion, con folios fijos del 1001 al 1006. Pide confirmación antes de borrar, salvo con `--no-input`, que es como se corre dentro del contenedor:

| Caso | Para mostrar |
|---|---|
| Orden de `maria` en `revision` con cotización pendiente | Aprobar o rechazar desde el cliente |
| Orden `recibido` asignada a `luis` | Diagnóstico, cotización y "sin reparación" |
| Orden `terminado` | Entrega y cobro |
| Orden `rechazado` | Devolución con cobro de diagnóstico |
| Orden `entregado` hace 5 días sin calificar | Calificación y orden de garantía |
| Orden `entregado` hace 45 días | Garantía vencida (no deja crear otra) |
| Eventos de auditoría de ejemplo | Bitácora de seguridad del administrador |

### 14.2 Desarrollo local

Para programar, la base de datos y Mailpit corren en contenedores y Django corre directo con `runserver` (recarga al guardar). En la raíz del repositorio:

```bash
podman compose -f deploy/compose.yaml up -d db mailpit     # o: docker compose ...
```

Estos dos servicios los deja el agente de despliegue en su **primer tiempo**, antes de B1 (paso 0, sección 15.0), y deben funcionar con Podman en Fedora y con Docker en Windows.

**Fedora / Linux** (en la carpeta `backend/`):

```bash
python3 -m venv venv
source venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env            # ya trae DB_ENGINE=postgres y los datos del compose
python manage.py migrate
python manage.py createcachetable
python manage.py seed_demo
python manage.py runserver
```

**Windows (PowerShell)** (en la carpeta `backend\`):

```powershell
py -3.13 -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
copy .env.example .env
python manage.py migrate
python manage.py createcachetable
python manage.py seed_demo
python manage.py runserver
```

En otra terminal, en `frontend/`: `npm install` y `npm run dev`. Se abre `http://localhost:5173`. Los correos se ven en `http://localhost:8025`.

En desarrollo, `db` publica el puerto 5432 solo en `127.0.0.1`. En el modo de revisión no se publica: solo la API lo alcanza por la red interna del compose.

### 14.3 Despliegue con contenedores

Dueño: agente de despliegue, en su **segundo tiempo** (B5). La revisión es en **una sola computadora con internet, la de Cristian (Fedora con Podman)**: todo se levanta ahí con un comando. Funciona igual con Podman (`podman compose`) y con Docker (`docker compose`).

```bash
podman compose -f deploy/compose.yaml up -d --build
podman compose -f deploy/compose.yaml exec api python manage.py preparar_demo --no-input
```

| URL | Qué es |
|---|---|
| `http://localhost:8080` | La aplicación |
| `http://localhost:8025` | Bandeja de Mailpit (correos de recuperar contraseña) |

Se usa el **8080 y no el 80** porque Podman sin root no puede abrir puertos menores a 1024; así el mismo compose sirve en Fedora con Podman y en Windows con Docker.

| Servicio | Imagen | Qué hace |
|---|---|---|
| `db` | `postgres:16-alpine` | Base de datos con volumen con nombre y healthcheck (`pg_isready`) |
| `mailpit` | `axllent/mailpit` | Recibe por SMTP (1025) los correos que manda Django y los muestra en una bandeja web (8025) |
| `api` | `deploy/Containerfile.api` (base `python:3.13-slim`, usuario no root) | Gunicorn con 3 workers. Arranca cuando `db` está sana; al iniciar corre `migrate`, `createcachetable`, `collectstatic`. Healthcheck contra `/api/salud/` |
| `web` | `deploy/Containerfile.web` (multi-etapa: `node` compila el front, `nginx` lo sirve) | Arranca cuando `api` está sana. Sirve `dist/`, `/static` y `/media`; reenvía `/api` y `/django-admin` a `api:8000`. Publica el 8080 |

Reglas del `compose.yaml`:

- **Volúmenes con nombre** (`datos_db`, `media`, `static`), no carpetas montadas del host. Así no hay problemas de permisos con SELinux en Fedora ni de rutas en Windows.
- El código entra a las imágenes con `COPY` al construir, no montado.
- Todas las variables salen de `deploy/.env` (se versiona solo `deploy/.env.example`). La clave secreta de Django y la contraseña de la base reales se generan aleatorias en la computadora de la revisión al prepararla, y nunca se suben.
- `restart: unless-stopped` en todos los servicios.

Reglas del `nginx.conf`:

- `try_files $uri /index.html;` para que las rutas de React Router funcionen al recargar.
- `client_max_body_size 6m;` (fotos de 5 MB más margen).
- `/media` sin listado de archivos (`autoindex` apagado).
- Cabeceras de seguridad y una CSP para la SPA (las fuentes de Google Fonts deben estar permitidas porque el front carga Montserrat y Material Symbols).
- `proxy_set_header Host $host;` y `X-Forwarded-Proto` para que Django vea el origen correcto.

Plan B sin contenedores (`deploy/iniciar.sh` y `deploy/iniciar.ps1`), por si en la computadora de la revisión fallan Podman o Docker: crea el entorno virtual, instala dependencias, usa SQLite y correo a consola, corre `preparar_demo` y levanta `runserver` y `npm run dev`. Como la revisión es en Fedora, el obligatorio es `iniciar.sh`, probado al menos una vez antes de la revisión; `iniciar.ps1` se prueba si hay tiempo.

**Ensayo general:** un día antes de la revisión, en la computadora de Cristian, desde un clon nuevo del repositorio y sin volúmenes previos: levantar todo, correr `preparar_demo` y recorrer el guion completo. Las imágenes quedan descargadas desde ese día para no depender de internet en la revisión.

Guion de la demo en `deploy/README.md`: qué usuario entra, en qué orden y qué se muestra, para recorrer el flujo completo (recepción → técnico → cliente → entrega → calificación → reportes → auditoría) en unos 5 minutos.

CI en `.github/workflows/ci.yml` en cada push y pull request. La deja el agente de despliegue en su primer tiempo; cada parte (backend, frontend) se revisa en cuanto existe, sin fallar por lo que todavía no existe:

1. Backend: instalar → `ruff` → pruebas con cobertura contra un servicio PostgreSQL 16 → regenerar `openapi.yaml` y fallar si cambió (`git diff --exit-code`) → `pip-audit`.
2. Frontend: `npm ci` → `npm run build`.

---

## 15. Fichas de los agentes del backend

Cada ficha es lo que necesitas para escribir el archivo del agente. El orquestador es uno solo para front y back.

### 15.0 Fases, áreas y orquestador

| Fase | Agente(s) | Empieza cuando |
|---|---|---|
| Paso 0 | Despliegue, primer tiempo: PostgreSQL y Mailpit de desarrollo y la CI | Existe este documento |
| B1 | Arquitecto | El paso 0 está en `main` |
| B2 | Base de datos | El proyecto compila y `contratos.md` está publicado, en `main` |
| B3 | Autenticación, flujo de órdenes, CRUD, reportes **en paralelo** | Existen modelos, migraciones, fábricas y `seed_demo`, en `main` |
| B4 | QA y seguridad | Todos los endpoints de B3 aparecen en `openapi.yaml`, en `main` |
| B5 | Despliegue, segundo tiempo, y pasada final de QA | QA aprobó y el paso 6 del frontend está en `main` |

Relación con el frontend: el arquitecto del front empieza cuando exista `openapi.yaml` de B1 (aunque sea con los endpoints declarados y todavía sin lógica). El integrador API del front empieza después de B4. La tabla completa de pasos conjuntos está en la sección 10.3 del documento del frontend y en el agente `orquestador`.

**Un paso está terminado solo cuando su trabajo está fusionado en `main`.** Quien fusiona es Cristian, después de revisarlo.

**Áreas.** Cada integrante ejecuta los agentes de su área en su computadora, con la herramienta que prefiera, usando el mismo `orquestador`:

| Área | Responsable | Agentes |
|---|---|---|
| Plataforma del backend | Cristian (encargado del proyecto) | `back-despliegue`, `back-arquitecto`, `back-base-datos`, `back-qa-seguridad` |
| Funcionalidades del backend | Bryan | `back-autenticacion`, `back-flujo-ordenes`, `back-crud` (2 instancias), `back-reportes` |
| Frontend | Daniel y su compañero | Los `front-*` de la sección 10.1 del documento del frontend |

**Bitácoras.** Una bitácora de ejecución por área en `docs/bitacoras/`. Solo la escribe el orquestador de esa área; los demás la leen. Sirve para retomar el trabajo en una sesión nueva y como registro de qué hizo cada agente.

**Dudas.** Las dudas del área las decide quien la ejecuta. Las que cambian una regla común o una pieza publicada (contrato, formato de errores, modelos, matriz de permisos) las decide Cristian, y se anotan en la bitácora.

**Agentes faltantes.** Si el archivo de un agente no existe, esa parte del paso no avanza. El orquestador nunca hace el trabajo de otro agente.

---

### 15.1 `back-arquitecto`

**Misión:** dejar un proyecto que compile, con la configuración, las convenciones y los contratos que permiten a los demás trabajar en paralelo sin conocer el código de los otros.

| Puede editar | No puede editar |
|---|---|
| `backend/config/` (salvo `settings/prod.py`), `backend/apps/core/` (salvo `models.py`, `migrations/` y los comandos `seed_demo` y `preparar_demo`), `backend/manage.py`, `backend/pyproject.toml` (configuración de ruff), `requirements*.txt`, `requirements.lock`, `.env.example`, `docs/api/openapi.yaml`, `docs/backend/contratos.md` | `models.py`, `migrations/`, `admin.py`, `services.py`, `views.py` de las apps |

**Consume:** este documento.

**Publica:**
- Proyecto Django con las apps vacías (`cuentas`, `clientes`, `catalogo`, `ordenes`, `reportes`, `core`) registradas.
- `PaginacionTecnoFix`, `manejador_de_errores` y las excepciones de negocio.
- `docs/backend/contratos.md`: para cada endpoint de las secciones 8 a 11, su permiso, cuerpo, respuesta y errores; firma de `puede()`, `TienePermiso`, `cambiar_estado()`, `acciones_permitidas()` y `ordenes_visibles()`.
- Primera versión de `openapi.yaml` con todos los endpoints declarados (las vistas responden `501` mientras los dueños las implementan).
- Los marcadores provisionales (modelo de usuario mínimo y vistas `501`), con la lista de a qué agente pasa cada uno.

**Criterios de aceptación:**
- [ ] `python manage.py check` sin errores con `dev` y `test`. (`prod.py` es del agente de despliegue y se valida en B5.)
- [ ] `GET /api/docs/` muestra Swagger en desarrollo y no existe con `DEBUG=False`.
- [ ] Una excepción de cada tipo de la tabla 5.4 produce exactamente el JSON y el código HTTP indicados (con pruebas).
- [ ] Un listado de prueba devuelve `{ items, total, pagina, porPagina }` y respeta `porPagina` máximo 100.
- [ ] Las claves del JSON salen en camelCase y el OpenAPI también.
- [ ] `/api/salud/` responde 200 con la base arriba y 503 con la base abajo.
- [ ] `registrar_auditoria()` existe, con pruebas, antes de que empiece la fase B3.

---

### 15.2 `back-base-datos`

**Misión:** modelos, restricciones, migraciones y datos de demo fieles a la sección 6.

| Puede editar | No puede editar |
|---|---|
| `apps/*/models.py`, `apps/*/migrations/`, `apps/*/admin.py`, `apps/*/tests/fabricas.py`, `apps/*/tests/test_modelos.py`, `apps/core/management/commands/seed_demo.py` y `preparar_demo.py` | Todo lo demás |

**Consume:** sección 6, `contratos.md`, y además 3.1 (qué es de quién), 8.6 (acciones de auditoría), 9.1 (para que los datos de demostración respeten las transiciones), 13, 14.1 y la sección 6 del documento del frontend (límites de campos).

**Recibe del arquitecto:** el modelo de usuario mínimo, para completarlo con los campos de la sección 6.1.

**Publica:** modelos con sus `TextChoices` (`Estado`, `Prioridad`, `CategoriaFalla`, `MetodoPago`, `TipoEquipo`, `Rol`, `AccionAuditoria`), `RegistroAuditoria`, migración de datos con los 4 grupos, `seed_demo`, `preparar_demo`, función `rol_de(usuario)` en `cuentas/models.py`, folio automático y las fábricas de datos de prueba de cada app.

**Criterios de aceptación:**
- [ ] `migrate` desde cero funciona en SQLite y en PostgreSQL.
- [ ] `makemigrations --check` no detecta cambios pendientes.
- [ ] Las restricciones de la base rechazan datos inválidos aunque se salten los serializers (con pruebas).
- [ ] `seed_demo` se puede correr dos veces seguidas sin errores y deja los volúmenes de 14.1.
- [ ] `preparar_demo` deja exactamente los casos del guion (tabla de 14.1).
- [ ] El estado de una orden, `HistorialEstado` y `RegistroAuditoria` no se pueden editar ni borrar desde `/django-admin/`.
- [ ] Todos los modelos aparecen en `/django-admin/` con búsqueda y filtros útiles.
- [ ] Cada orden nueva recibe un folio único desde 1001, también con creaciones simultáneas (con pruebas).
- [ ] Los cuatro grupos existen en cuanto se migra, sin correr ningún comando aparte.
- [ ] Todas las órdenes de los datos de demostración tienen un historial que respeta la tabla 9.1.
- [ ] Las fábricas crean datos válidos de cada modelo y órdenes en cualquier estado.
- [ ] Ninguna cuenta de demostración tiene acceso al panel de administración.
- [ ] Desde el panel no se puede dar de alta, borrar ni editar una cuenta ni un grupo, ni cambiar el cliente de un equipo con órdenes, ni borrar un cliente con cuenta activa del portal.
- [ ] El inicio de sesión del panel aplica el bloqueo y los eventos de la API (`panel.py` conectado a `admin.site`), y el panel no cambia contraseñas.
- [ ] La restricción del número de serie es por cliente: la misma serie se permite en otro cliente y no en el mismo.
- [ ] `crear_administrador` deja una cuenta en el grupo Administrador, con las validaciones del alta de la API, sin acceso al panel y con su registro en la bitácora de seguridad.

---

### 15.3 `back-autenticacion`

**Misión:** sesión, CSRF, bloqueo, recuperar contraseña, matriz de permisos y gestión de usuarios.

| Puede editar | No puede editar |
|---|---|
| `apps/cuentas/` (salvo `models.py`, `migrations/`, `admin.py`), `docs/backend/permisos.md` | Las demás apps, `core/`, `config/` |

**Consume:** `contratos.md`, modelos de `cuentas`, `manejador_de_errores`.

**Publica:** `puede()`, `TienePermiso`, matriz de permisos (código y `permisos.md`), endpoints de la sección 8 (incluida `/api/auditoria/`).

**Criterios de aceptación:**
- [ ] El flujo CSRF de 8.1 funciona con `APIClient(enforce_csrf_checks=True)`.
- [ ] El sexto intento con contraseña incorrecta responde 429 aunque la contraseña ahora sea correcta; a los 15 minutos vuelve a dejar entrar.
- [ ] `/recuperar/` responde 204 igual con correo existente e inexistente.
- [ ] Un token de recuperación usado o alterado responde 400.
- [ ] El admin no puede desactivarse a sí mismo (409).
- [ ] `permisos.md` y el código tienen exactamente la misma matriz (prueba que la compara).
- [ ] Cada evento de autenticación y de usuarios de la tabla 8.6 deja su registro en la bitácora de seguridad, y ninguno guarda una contraseña.
- [ ] Una cuenta sin exactamente un rol recibe 401 en el login y en `me/`, y un superusuario sin rol sigue entrando al panel (8.2).
- [ ] Un acceso correcto reinicia solo el contador del usuario; el fallo 20 desde una IP responde 429 aunque haya accesos correctos en medio (8.3).

---

### 15.4 `back-flujo-ordenes`

**Misión:** todo el ciclo de vida de la orden: creación, máquina de estados, cotización, aprobación, entrega, calificación, garantía, evidencias y bitácora.

| Puede editar | No puede editar |
|---|---|
| `apps/ordenes/` (salvo `models.py`, `migrations/`, `admin.py`) | Las demás apps, `core/`, `config/` |

**Consume:** `contratos.md`, modelos de `ordenes`, `clientes` y `catalogo`, `puede()`, `TienePermiso`. Recibe del arquitecto las vistas `501` de su módulo y las completa.

**Publica:** `cambiar_estado()`, `acciones_permitidas()`, `ordenes_visibles()`, endpoints de la sección 9.

**Criterios de aceptación:**
- [ ] Cada transición de la tabla 9.1 tiene prueba de éxito, de rol equivocado (403), de usuario equivocado del mismo rol (404) y de estado equivocado (409).
- [ ] Cada cambio de estado deja exactamente un registro en la bitácora con usuario y comentario.
- [ ] `grep -rn "\.estado *=[^=]" apps/ | grep -v -e flujo.py -e fabricas.py -e management/commands` no encuentra nada (los datos de demostración y las fábricas son la excepción de 9.2).
- [ ] `accionesPermitidas` coincide con lo que la API realmente deja hacer (prueba por estado y por rol).
- [ ] Una orden no se puede calificar dos veces ni antes de entregarse o devolverse.
- [ ] La garantía solo se crea dentro de los 30 días, solo para órdenes entregadas, y queda ligada a la orden original.
- [ ] `devolver` fija `costoFinal` igual al cargo de diagnóstico (o 0) y una orden devuelta se puede calificar pero no tiene garantía.
- [ ] `marcar-sin-reparacion` sin comentario responde 400.
- [ ] Una imagen de más de 5 MB o que no sea JPG/PNG se rechaza con 400.

---

### 15.5 `back-crud` (una instancia por recurso)

**Misión:** los recursos de gestión de la sección 10. El orquestador lanza una instancia para `clientes` (clientes y equipos) y otra para `catalogo` (servicios y accesorios).

| Puede editar | No puede editar |
|---|---|
| La app que le asignen: `apps/clientes/` o `apps/catalogo/` (salvo `models.py`, `migrations/`, `admin.py`) | Las demás apps, `core/`, `config/` |

**Consume:** `contratos.md`, modelos de su app, `TienePermiso`, `PaginacionTecnoFix`.

**Publica:** endpoints de la sección 10 para su recurso.

**Criterios de aceptación:**
- [ ] Listado con `q`, filtros, orden y paginación según 5.3.
- [ ] Crear y editar devuelven 400 con un mensaje por campo y la clave en camelCase.
- [ ] Borrar con dependencias responde 409 con un mensaje que explica por qué.
- [ ] Cada acción revisa su permiso (prueba con un rol sin permiso → 403).
- [ ] (Catálogo) Cambiar un precio o activar/desactivar un servicio deja su registro en la bitácora de seguridad con antes y después.

---

### 15.6 `back-reportes`

**Misión:** el resumen del dashboard y los cuatro reportes con exportación.

| Puede editar | No puede editar |
|---|---|
| `apps/reportes/` | Las demás apps, `core/`, `config/` |

**Consume:** `contratos.md`, modelos de `ordenes` (solo lectura), `TienePermiso`.

**Publica:** endpoints de la sección 11 con la forma exacta de 11.1.

**Criterios de aceptación:**
- [ ] Con `seed_demo`, cada indicador coincide con un cálculo manual hecho en la prueba.
- [ ] Cada rol recibe exactamente los indicadores de su fila en 11.1; un técnico nunca ve datos de órdenes ajenas.
- [ ] Cada exportación deja un evento `reporte_exportado`.
- [ ] El número de consultas a la base por petición está acotado (`assertNumQueries`) y no crece con la cantidad de órdenes.
- [ ] `formato=xlsx` y `formato=pdf` descargan un archivo que abre sin errores.
- [ ] Un nombre de cliente como `=HYPERLINK(...)` sale como texto en Excel, y uno con `<b>` sale literal en el PDF.

---

### 15.7 `back-qa-seguridad`

**Misión:** decir con evidencia si el backend está listo. No corrige código: registra defectos y el orquestador los manda al dueño del archivo.

| Puede editar | No puede editar |
|---|---|
| `backend/tests/`, `docs/qa/backend/` | Todo el código de `apps/` y `config/` |

**Consume:** este documento, `contratos.md`, `permisos.md`, `openapi.yaml`, reportes de entrega de los demás agentes.

**Publica:** suite transversal, reporte de defectos (severidad, pasos para reproducir, evidencia, agente dueño) y veredicto.

**Revisa como mínimo:**
- Matriz de permisos completa: cada permiso × cada rol contra un endpoint real.
- IDOR: cliente A contra órdenes del cliente B; técnico contra órdenes no asignadas.
- Anónimo → 401 en todo, salvo `csrf`, `login`, `recuperar` y `/api/salud/` (público, 5.7).
- CSRF obligatorio en todas las escrituras; su falta responde 403 `TOKEN_SEGURIDAD_INVALIDO`, distinto de `SIN_PERMISO`. Excepción: `recuperar/` y `recuperar/confirmar/` sin sesión no lo piden, porque un formulario trampa no gana nada con ellas (pedir un correo de recuperación lo puede hacer cualquiera, y confirmar exige el enlace del correo). El inicio de sesión sí lo pide.
- Bloqueo de login y throttling.
- Asignación masiva: mandar `estado`, `folio` o `costoFinal` donde no corresponde no cambia nada.
- Todas las respuestas de error tienen la forma de 5.4.
- Todas las respuestas reales coinciden con `openapi.yaml`.
- La bitácora de seguridad registra los eventos de 8.6 y no se puede modificar por ningún endpoint ni desde el admin.
- El estado solo cambia por `cambiar_estado` (salvo datos de demostración y fábricas), el folio no se repite y lo histórico no se modifica desde el admin.
- `pip-audit` y `bandit` sin hallazgos altos. `check --deploy` no se revisa en B4 porque `prod.py` se escribe en B5: queda en los criterios de despliegue y QA lo confirma en una pasada final en B5.

**Gravedad de los defectos:**

| Gravedad | Cuándo |
|---|---|
| Crítico | Alguien ve o cambia datos ajenos, o entra sin cuenta |
| Alto | Alguien se salta una regla de negocio o de seguridad (cambiar un precio sin permiso, evitar el bloqueo) |
| Medio | Algo falla sin exponer datos ni saltarse reglas (un error con la forma equivocada) |
| Bajo | Detalles que no afectan el funcionamiento (un texto mal escrito) |

Después de cada corrección, QA comprueba el defecto y vuelve a correr toda la suite.

**Criterios de aceptación:**
- [ ] Reporte en `docs/qa/backend/` con matriz de cobertura y veredicto.
- [ ] Ningún defecto crítico ni alto abierto al aprobar.

---

### 15.8 `back-despliegue`

**Misión:** que cualquiera del equipo levante el sistema completo con un comando y que la CI vigile cada push. Trabaja en **dos tiempos**: el primero en el paso 0, antes de B1 (PostgreSQL y Mailpit de desarrollo, y la CI); el segundo en B5 (API, Nginx, `prod.py`, secretos, plan B, guía y ensayo general). Al terminar `prod.py` avisa al orquestador para la pasada final de QA.

| Puede editar | No puede editar |
|---|---|
| `deploy/`, `.github/workflows/`, `backend/config/settings/prod.py` | El código de las apps y del frontend |

**Consume:** este documento, `.env.example` del backend y del front y, para el segundo tiempo, el reporte aprobado de QA.

**Publica:** `compose.yaml`, Containerfiles, `nginx.conf`, CI y una guía corta en `deploy/README.md`.

**Criterios de aceptación (primer tiempo):**
- [ ] PostgreSQL y Mailpit se levantan con un comando con Podman en Fedora y con Docker en Windows; la base solo es alcanzable desde la propia computadora.
- [ ] La CI corre en cada push y no falla por partes que todavía no existen.

**Criterios de aceptación (segundo tiempo):**
- [ ] `podman compose up -d --build` (o `docker compose`) desde un clon nuevo y sin volúmenes previos deja la app en `http://localhost:8080` y Mailpit en `http://localhost:8025`.
- [ ] Recuperar contraseña de punta a punta funciona usando la bandeja de Mailpit.
- [ ] `api` y `web` esperan a que su dependencia esté sana (healthchecks).
- [ ] El plan B de Linux (`iniciar.sh`) se probó y está documentado.
- [ ] `deploy/README.md` trae el guion de la demo y el ensayo general se hizo en la computadora de Cristian.
- [ ] `/media` no muestra su lista de archivos y ningún secreto real está en el repositorio.
- [ ] Recargar el navegador en una ruta interna de React no da 404.
- [ ] El contenedor de la API corre sin root y sin `DEBUG`.
- [ ] `check --deploy` pasa con `prod.py`, salvo las advertencias de HTTPS documentadas.
- [ ] La CI corre en un pull request y falla si se rompe una prueba o el contrato.

---

### 15.9 `orquestador`

**Misión:** coordinar a todos los agentes del backend y del frontend. Es el único con `mode: primary`. Cada integrante lo ejecuta en su computadora para su área (15.0).

| Puede editar | No puede editar |
|---|---|
| La bitácora de su área en `docs/bitacoras/` | Todo lo demás: código, pruebas, documentos, archivos de agentes y bitácoras de otras áreas |

**Consume:** este documento (15.0 y las fichas), el documento del frontend (10.1 y 10.3), `AGENTS.md`, las tres bitácoras y los reportes de QA.

**Publica:** la bitácora de su área: paso, agentes lanzados, resultado y revisión de cada entrega, dudas con su respuesta y quién decidió, defectos recibidos o enviados y pendientes.

**Lo esencial:**
- Revisa en `main` que el paso esté abierto antes de lanzar un agente; nunca adelanta trabajo.
- Lanza solo los agentes de su área y del paso abierto, en paralelo si son varios.
- Contesta las dudas que los documentos resuelven, citando la sección; las demás las pregunta a la persona, y las que cambian reglas comunes o piezas publicadas van a Cristian.
- Compara cada entrega con los criterios de su ficha y comprueba por su cuenta que las pruebas, el estilo y el contrato pasan.
- Al cerrar un paso se detiene y pide la revisión, los commits y la fusión en `main`.
- No construye nada, no hace commits y nunca hace el trabajo de otro agente.

---

## 16. Cómo escribir el archivo de un agente en OpenCode

### 16.1 Dónde y con qué formato

- Carpeta: `.opencode/agents/` en la raíz del repositorio.
- El nombre del archivo es el ID del agente: `back-crud.md` → `back-crud`.
- El encabezado lleva tres claves **en inglés**, que son las que OpenCode reconoce: `name` (igual al nombre del archivo), `description` y `mode`. Las claves `nombre` y `descripcion` del formato del profe no están en la documentación de OpenCode, y sin `mode` cada agente queda como principal y el orquestador no puede lanzarlo.
- `mode: primary` solo para el orquestador. Todos los demás son `mode: subagent`.
- La `description` es lo que lee el orquestador para decidir a quién lanzar: dice qué hace el agente, en qué fase y qué **no** hace, en una o dos frases.
- **Sin código ni estructura de carpetas** (regla del profesor). El agente explica qué hace y para qué; el cómo, las rutas y los ejemplos están en este documento, y el agente cita la sección.
- Agente modelo: `back-arquitecto`. Los demás siguen sus mismas 10 piezas.

### 16.2 Plantilla (10 piezas)

```markdown
---
name: back-<agente>
description: <Fase>. <Qué construye y para quién, en una o dos frases>. No <lo que no hace>.
mode: subagent
---

# Agente <Nombre>

## Rol
Eres <quién es y de qué es responsable, en una frase>.

## Misión
<El resultado que deja al terminar y para qué les sirve a los demás.>

## Entradas
<Qué documentos lee y qué secciones le importan, con el motivo. «Si algo no está en ellos, no lo inventes.»>

## Espacio de trabajo
**Te pertenece:** <en palabras, sin rutas>.
**No te pertenece:** <en palabras, diciendo de quién es cada cosa>.
Si necesitas un cambio fuera de tu espacio, lo pides al orquestador.

## Responsabilidades
1. **<Nombre corto>.** <Qué construye y para qué.>

## Lo que publicas para los demás
| Quién | Qué recibe de ti |
| --- | --- |

## Reglas
- **<Regla>.** <Por qué.>

## Proceso de trabajo
1. **Lee** las entradas. 2. **Pregunta primero.** 3. **Construye** en el orden que corresponda. 4. **Verifica.** 5. **Entrega** tu reporte.

## Criterios de aceptación
- [ ] <Algo que se contesta con sí o no.>

## Reporte de entrega
<Qué le entrega al orquestador al terminar.>
```

### 16.3 `AGENTS.md` (reglas para todos)

OpenCode carga `AGENTS.md` de la raíz como instrucciones del proyecto. Ahí van las reglas que aplican a todos los agentes, del backend y del frontend, para no copiarlas en cada archivo. **La fuente es el propio `AGENTS.md` de la raíz del repositorio**: este documento ya no repite su contenido, para que no haya dos versiones. Si una regla común cambia, se cambia ahí, con aprobación de Cristian.

---

## 17. Fuera de alcance

Igual que en el documento del caso de estudio. No se programa:

- Pagos en línea.
- Notificaciones por correo, SMS o WhatsApp (el único correo es el de recuperar contraseña).
- Inventario de refacciones.
- App móvil nativa.
- Facturación electrónica.

---

## 18. Decisiones del 4 de diciembre de 2026

| Tema | Decisión | Dónde está |
|---|---|---|
| Equipo rechazado | Nuevo estado final `devuelto`: recepción lo devuelve y cobra el diagnóstico. El técnico puede marcar "sin reparación" desde el diagnóstico | 6.2, 9.1 |
| Dashboard | Por rol: administrador, recepcionista y técnico tienen sus indicadores; el cliente usa "Mis órdenes" | 7.2, 11.1 |
| Revisión final | Local, en una sola computadora con internet, con compose en el puerto 8080 y HTTP | 14.3 |
| Base de datos | PostgreSQL 16 en todos los entornos; SQLite solo como plan B | 0, 4, 13, 14 |
| Extras | Bitácora de seguridad, `/api/salud/`, Mailpit, `preparar_demo`, plan B y guion de la demo | 5.7, 8.6, 14 |

No quedan preguntas abiertas en el backend.

---

## 19. Decisiones del 8 de diciembre de 2026

Tomadas al escribir los agentes de la plataforma, el orquestador y al revisar los agentes de funcionalidades.

| Tema | Decisión | Dónde está |
|---|---|---|
| Fábricas de datos de prueba | Son del agente de base de datos; todos las usan | 3.1, 13.2, 15.2 |
| Folio | Lo asigna el modelo, sin repetirse con creaciones simultáneas | 6.1 |
| Excepción del estado | Los datos de demostración y las fábricas crean órdenes ya en su estado, con historial coherente | 6.3, 9.2, 15.4 |
| Panel de administración | Estado de la orden, historial y bitácora de seguridad de solo lectura; ninguna cuenta de demostración entra | 6.3, 15.2 |
| Fallo de CSRF | Código propio `TOKEN_SEGURIDAD_INVALIDO` (403) | 5.4 |
| Bloqueo de login | 5 fallos por usuario, 20 por IP | 8.3 |
| Dudas de los agentes de funcionalidades | Órdenes abiertas, cliente con equipos, periodos del dashboard, ingresos por tipo, nombres aleatorios de fotos | 8.5, 9.3, 10, 11, 12 |
| QA | Escala de gravedad, regresión completa tras cada corrección, `check --deploy` en la pasada final | 15.7 |
| Despliegue | Dos tiempos (paso 0 y B5), revisión en la computadora de Cristian, secretos generados en la revisión, ensayo general | 14.2, 14.3, 15.8 |
| Coordinación | Orquestador único, tres áreas, una bitácora por área, `main` como puerta entre pasos | 15.0, 15.9 |
| Base de datos (paso 2) | Folio con tabla contador; accesorios y usuarios con `PROTECT`; restricciones y panel ampliados; registro inicial del historial; costo final igual al total; aprobación solo desde el portal; correos y reinicio de la demostración | 6.1, 6.3, 7.2, 9.4, 13.2, 14.1 |

---

## 20. Decisiones del 10 y 11 de diciembre de 2026

Tomadas al cerrar el paso 3 y durante la revisión de QA del paso 4.

| Tema | Decisión | Dónde está |
|---|---|---|
| Método que la ruta no atiende | 405 con el formato único y `codigo: DESCONOCIDO`, si hay sesión; 401 sin sesión; 403 para una acción con ruta y sin permiso | 5.4 |
| IP del cliente | Solo de `X-Forwarded-For` con `CONFIAR_EN_X_FORWARDED_FOR` encendida; si no, `REMOTE_ADDR` | 4.3, 8.6 |
| Caché | `MAX_ENTRIES` 10,000 y `CULL_FREQUENCY` mil millones, para no descartar un bloqueo vigente | 4.2 |
| Cuentas en el panel | De solo lectura, sin alta ni borrado; todo cambia por la API | 6.3 |
| Primer administrador | Comando `crear_administrador` | 6.3 |
| Administrador y su propio rol | No se lo puede cambiar: 409 | 8.5 |
| Equipo que cambia de cliente | 409 si tiene órdenes | 10 |
| Cliente con cuenta activa del portal | 409 al borrarlo; con la cuenta ya desactivada sí se puede borrar | 10 |
| `valor` y `variacion` del dashboard | `valor` admite `null`; `variacion` es `null` en `ordenesAbiertas` y `cotizacionesPendientes` | 11.1 |
| Reportes | Fecha fuera de rango responde 400; el `formato` no depende del `Accept` | 11.2 |
| Orden de los listados | Desempate por `id` | 5.3 |
| Teléfono | Solo dígitos ASCII | 6.1 |
| Peticiones mal armadas | 400 en lugar de 500, con un límite conocido | 4.2, 12 |
| Patrón del grep del estado | `\.estado *=[^=]` | 15.4 |

**Para el paso 7 (despliegue):** `CONFIAR_EN_X_FORWARDED_FOR=1` en el compose; `proxy_set_header X-Forwarded-For $remote_addr;` en `nginx.conf`, que **sobrescribe** la cabecera; el puerto de Gunicorn no se publica al host; `deploy/README.md` documenta `crear_administrador` y que quitar un superusuario solo se puede hacer desde el servidor.

**Avisos al frontend,** que pasan a la versión 1.3 de su documento: la tabla 7.1 debe decir que borrar un cliente da 409 si tiene equipos, y agregar el 409 por cuenta activa del portal; `valor` puede llegar `null` y se muestra como «Sin datos»; `variacion` es `null` en dos indicadores; un método que no existe responde 405; el administrador no hace las acciones de técnico de la tabla 9.1, solo iniciar el diagnóstico.

---

## 21. Decisiones del 11 de diciembre de 2026 (cierre del paso 4)

Tomadas en la vuelta de correcciones y en la segunda revisión de QA. Con ellas, QA del backend **aprobó** el paso 4: cero defectos críticos y cero altos abiertos.

| Tema | Decisión | Dónde está |
|---|---|---|
| Número de serie | Único por cliente, no en todo el taller. Un aparato vendido se da de alta con su dueño nuevo, como equipo aparte | 6.1, 6.3, 10 |
| Cuenta sin exactamente un rol | 401 `CREDENCIALES_INVALIDAS` en el login (cuenta como fallo y registra `login_fallido`); `me/` responde 401 `SESION_EXPIRADA` sin cerrar la sesión; 403 en los endpoints con permiso; `logout` responde 204. Un rol más otro grupo también se rechaza. El panel acepta superusuarios sin rol | 5.4, 8.2 |
| `variacion` del dashboard | `null` en los ocho indicadores que cuentan existencias | 11.1 |
| Reglas de cálculo del dashboard y los reportes | `porDiagnosticar`, `ordenesPorEstado`, fecha de la calificación, hoy contra ayer en recepción, nombre de los archivos y técnicos sin movimiento en ceros | 11.1, 11.2 |
| Contador de la IP | Un acceso correcto reinicia solo el contador del usuario | 8.3 |
| Bitácora | No se registran uno por uno los intentos rechazados durante un bloqueo, ni el cierre de sesión del panel. Una contraseña correcta en el panel sin acceso a él es `login_fallido` con `origen: panel` | 8.3, 8.6 |
| Panel | Usa el bloqueo y los eventos de la API (QA-03); su cambio de contraseña está cerrado; la serie en minúsculas se guarda en mayúsculas | 6.3 |
| Orden de garantía | Fecha estimada de hoy + 5 días, prioridad `normal`, sin técnico y sin límite por orden original | 9.3 |
| Fecha límite de los reportes | Posterior a `9999-12-30`: 400 con «Escribe una fecha anterior al 31/12/9999.» | 11.2 |
| Borrar un cliente | Solo una cuenta **activa** del portal lo impide (sin cambio, se confirma) | 10 |
| Token de seguridad | `recuperar/` y `recuperar/confirmar/` son la excepción | 12, 15.7 |
| Límites conocidos | Diferencia de tiempo de la recuperación, tope del costo final y enlace del panel | 12 |
| `porCategoria` en fallas frecuentes | No se agrega: el contrato no cambia; el frontend arma la gráfica con las filas que ya llegan | 11.2 |

**Defectos abiertos al cerrar el paso 4** (todos corregidos el 12 de diciembre; ver sección 22). Ninguno era crítico ni alto. Sus pruebas en `backend/tests/` llevan `expectedFailure` (salvo QA-19, que no tiene): al corregir un defecto, QA quita la marca en la misma fusión, o la revisión automática queda en rojo con «unexpected success».

| Defecto | Gravedad | Qué falta | Dueño |
|---|---|---|---|
| QA-15 | Bajo | `?activo=x` no válido en servicios y usuarios responde 200 y debe dar 400; en usuarios también se ignoran `1` y `0` | back-crud (catálogo) y back-autenticacion |
| QA-16 | Medio | Un reporte en `json` pedido con el `Accept` de PDF o Excel responde 406 y debe dar 200 | back-reportes |
| QA-17 | Bajo | Un carácter no válido en la petición se explica en inglés | back-arquitecto |
| QA-18 | Medio | Registrar una orden no bloquea el equipo: si al mismo tiempo lo borran, 500; si le cambian el cliente, la orden queda con el cliente nuevo. Es medio porque hacen falta dos personas del personal sobre el mismo equipo en el mismo instante | back-flujo-ordenes |
| QA-19 | Bajo | El panel rechaza sin registro a quien no tiene acceso y escribe bien su contraseña | back-autenticacion |
| QA-20 | Medio | Un acceso correcto reinicia el contador de la IP. Es medio porque lo frena el límite de 10 por minuto y cada cuenta conserva su bloqueo | back-autenticacion |

**Avisos al frontend,** que pasan a la versión 1.3.1 de su documento: el número de serie es único por cliente (tabla 6.5); `variacion` es `null` en ocho indicadores (8.1); una cuenta sin rol recibe el mismo 401 del login y `me/` puede responder 401 a una sesión del panel.

---

## 22. Decisiones del 12 de diciembre de 2026 (defectos cerrados)

QA comprobó las correcciones de QA-15 a QA-20 contra el código anterior y el corregido, quitó todas las marcas `expectedFailure` y agregó la prueba de QA-19. Suite completa contra PostgreSQL: **827 pruebas, 0 fallas y 0 fallas esperadas**, en orden normal y al azar; cobertura de 98 a 100 % en los archivos de 13.4; `pip-audit` sin fallas conocidas; `bandit` sin altos ni medios. **No queda ningún defecto abierto en el backend.**

| Defecto | Corrección |
|---|---|
| QA-15 | El filtro `activo` acepta `true`, `false`, `1` y `0`; otro valor da 400. El contrato lo sigue declarando booleano. El mensaje puede ser distinto en servicios y en usuarios |
| QA-16 | El tipo de archivo de un reporte lo decide solo `formato`; un reporte en JSON con el `Accept` de PDF o Excel sale en JSON |
| QA-17 | Un carácter no válido se explica en español (5.4). De paso se corrigió un 500 con la misma causa en los campos de opciones |
| QA-18 | El alta de una orden bloquea el equipo: si al mismo tiempo lo editan o lo borran, 409; si ya no existe, 400 |
| QA-19 | Quien no tiene acceso al panel y escribe ahí su contraseña correcta queda como `login_fallido` con `origen: panel` |
| QA-20 | Un acceso correcto reinicia solo el contador del usuario y libera su lugar en el de la IP |

| Tema | Decisión | Dónde está |
|---|---|---|
| Mensaje de un carácter no válido | «El texto tiene un carácter que no es válido. Revísalo y escríbelo de nuevo.» | 5.4 |
| Historial de una orden | Del registro más reciente al más antiguo | 9.3 |
| Límites conocidos nuevos | Bloqueo por IP con accesos simultáneos, búsqueda que distingue acentos y espacios en el filtro `activo` de usuarios | 8.3, 12 |
| Dudas del simulado del frontend | Los errores por campo del equipo, el mensaje «Elige Excel o PDF.» de la descarga y el 400 por especialidad o cliente con un rol que no los admite se quedan como están | — |
# Contratos del backend — TecnoFix Dolores

**Dueño:** back-arquitecto (fase B1). **Va junto con:** `docs/api/openapi.yaml` (generado del código) y el documento técnico 1.4.6.

Este documento fija lo que los agentes del backend y del frontend pueden dar por hecho sin conocer el código de los demás: las reglas comunes de la API, las piezas compartidas que ya existen, las funciones compartidas que programan otros agentes y el contrato de cada endpoint. Si algo de aquí y el documento técnico no coinciden, manda el documento técnico y se avisa al orquestador. Nada de lo publicado cambia sin pasar antes por el orquestador.

Donde el código todavía no cumple lo que dice el contrato, se indica el defecto abierto (QA-NN, sección 21 del documento técnico).

---

## 1. Reglas comunes de la API

| Tema | Regla |
|---|---|
| Prefijo y rutas | Todo bajo `/api/`, en plural, en español y con barra final (5.1). |
| Identificador | `id` numérico; las órdenes se buscan por `folio`. |
| Claves JSON | camelCase en español. En Python los serializers usan snake_case; el renderizador y el analizador de `djangorestframework-camel-case` convierten en los dos sentidos. Los parámetros de consulta se escriben ya en camelCase (`porPagina`, `tipoEquipo`). |
| Valores de opciones | Minúsculas sin acentos (`diagnostico`, `laptops_tablets`). Las órdenes traen además `estadoEtiqueta`. |
| Fechas | Fecha y hora: ISO 8601 con zona (`2026-12-03T10:15:00-06:00`). Solo fecha: `2026-12-05`. |
| Dinero | Número con 2 decimales (`1250.0`), nunca texto (`COERCE_DECIMAL_TO_STRING=False`). Cada monto capturado va de 0 a 100,000. |
| Opcionales vacíos | Texto libre opcional: cadena vacía `""` (`direccion`, `color`, `comentario`). Opción o referencia opcional: `null` (`especialidad`, `tecnico`, `metodoPago`, `cotizacion`). Correo opcional y único del cliente: `null`. |
| Listados | **Todos** paginados con `{ items, total, pagina, porPagina }`, salvo `/api/accesorios/`, que es una lista simple. Incluye historiales (`/clientes/{id}/ordenes/`, `/equipos/{id}/ordenes/`, `/ordenes/{folio}/historial/`, `/ordenes/{folio}/evidencias/`), técnicos y bitácoras. |
| Paginación | `pagina` (desde 1) y `porPagina` (20 por defecto, máximo 100; un valor mayor se recorta a 100). Una página que no existe responde 404 `NO_ENCONTRADO`. |
| Búsqueda, filtros y orden | `q` (máximo 100 caracteres), filtros de una palabra o en camelCase, y `orden` con el campo en camelCase; `-` delante es descendente. Todo listado paginado desempata por `id` (5.3). |
| Acciones de negocio | `POST /api/<recurso>/<id>/<accion>/`, con verbo en infinitivo. Las transiciones de una orden y `calificar` responden **200 con la orden completa ya actualizada** (con sus `accionesPermitidas` nuevas). `garantia` responde **201 con la orden nueva**. `activar` y `desactivar` (usuarios y servicios) responden 200 con el recurso actualizado. |
| Edición | Usuarios y órdenes solo con `PATCH`. Clientes, equipos y servicios con `PUT` y `PATCH` (patrón `ModelViewSet` de la sección 10). |
| Borrado | `204` sin cuerpo. Sin `DELETE` en órdenes, servicios ni usuarios. |
| Sesión | Cookie de sesión de Django y token CSRF (`X-CSRFToken`) en toda escritura, incluido el inicio de sesión (8.1). Excepción: `recuperar/` y `recuperar/confirmar/` no lo piden sin sesión (15.7). |
| Throttling | `anon` 60/min y `user` 300/min en toda la API; `login` 10/min y `recuperar` 5/hora en sus vistas. `/api/salud/` no tiene límite. Por eso casi todos los endpoints declaran el 429. |
| Documentación viva | `/api/schema/` y `/api/docs/` solo existen con `DEBUG=True`; sin DEBUG responden 404. |
| Mientras llegan los dueños | Los marcadores responden **501** con `codigo: "DESCONOCIDO"`. El 501 no está en el contrato porque es temporal. |

---

## 2. Formato único de error (5.4)

```json
{ "mensaje": "Revisa los campos marcados.", "codigo": "VALIDACION", "errores": { "telefono": "Teléfono debe tener 10 dígitos." } }
```

- `errores` solo aparece en los 400: un mensaje por campo (el primero), con la clave en camelCase. Lo que no es de un campo va en `errores.general`.
- Un carácter que no se puede guardar (`\u0000` o medio carácter, como `\ud800`) responde 400 en su campo con «El texto tiene un carácter que no es válido. Revísalo y escríbelo de nuevo.», salvo que el campo falle antes por otra regla, como el largo o el formato. En el parámetro `q` pasa lo mismo con `%00`.
- `reintentarEn` (segundos, entero) solo aparece en los 429, junto con la cabecera `Retry-After`.
- En el contrato: componentes `Error`, `ErrorValidacion` y `ErrorDemasiadasSolicitudes`, con la enumeración `CodigoEnum`.

| `codigo` | HTTP | Cuándo | `mensaje` |
|---|---|---|---|
| `VALIDACION` | 400 | Campos inválidos (`ValidationError` de DRF o de Django) o un cuerpo que no se puede leer: JSON mal formado, `null` o demasiado anidado, codificación (`charset`) que no es de texto, o formulario con demasiados campos, archivos o datos | «Revisa los campos marcados.» |
| `CREDENCIALES_INVALIDAS` | 401 | `AuthenticationFailed`. También `POST /api/auth/login/` si la cuenta no tiene exactamente un rol (5.1) | «Usuario o contraseña incorrectos.» |
| `SESION_EXPIRADA` | 401 | `NotAuthenticated` (DRF daría 403; aquí es 401). También `GET /api/auth/me/` si la sesión no tiene exactamente un rol (5.1) | «Tu sesión terminó. Inicia sesión de nuevo.» |
| `SIN_PERMISO` | 403 | `PermissionDenied` y `SinPermiso`. También una sesión sin exactamente un rol en todo endpoint que pide un permiso `entidad:accion` | «No tienes permiso para realizar esta acción.» (o el mensaje de `SinPermiso`) |
| `TOKEN_SEGURIDAD_INVALIDO` | 403 | Falló el CSRF, dentro de DRF o en una vista protegida a mano como el login | «Tu sesión de seguridad caducó. Recarga la página.» |
| `NO_ENCONTRADO` | 404 | `NotFound`, `Http404` o ruta inexistente; también lo que existe pero no es del usuario | «No encontramos lo que buscas.» |
| `CONFLICTO` | 409 | `ErrorDeNegocio`, `Conflicto`, `TransicionInvalida` | El mensaje de la excepción |
| `DEMASIADAS_SOLICITUDES` | 429 | `Throttled`, bloqueo de login | «Demasiados intentos. Espera un momento e intenta de nuevo.» |
| `DESCONOCIDO` | 500 | Cualquier otra excepción. La traza va al registro `apps.core.errores`, nunca al cliente | «Ocurrió un error inesperado. Intenta de nuevo más tarde.» |

Errores del protocolo que la tabla 5.4 no menciona: conservan su código HTTP y usan `codigo: "DESCONOCIDO"` (405 método no permitido, 406 formato no aceptado, 415 tipo de contenido no soportado y el 501 temporal de los marcadores).

Método que la ruta no atiende (5.4 y sección 20):

- Con sesión: 405 `DESCONOCIDO`, sin importar el rol. Por ejemplo, `DELETE /api/usuarios/{id}/`.
- Sin sesión: 401 `SESION_EXPIRADA`. Las rutas públicas no piden sesión y responden 405.
- El 403 `SIN_PERMISO` es para una acción que sí tiene ruta, cuando el usuario no tiene el permiso.

Fuera de las vistas de DRF también se responde con este formato: `CSRF_FAILURE_VIEW` (`apps.core.errores.fallo_csrf`) y los manejadores 400, 403, 404 y 500 de `config/urls.py`.

---

## 3. Piezas compartidas que ya existen (dueño: arquitecto)

### 3.1 Excepciones de negocio — `apps/core/errores.py`

```python
class ErrorDeNegocio(APIException):   # 409, codigo "CONFLICTO"
class Conflicto(ErrorDeNegocio)        # 409; raise Conflicto("Elimina primero sus equipos.")
class TransicionInvalida(Conflicto)    # 409, «La orden no puede pasar a ese estado desde su estado actual.»
class SinPermiso(ErrorDeNegocio)       # 403, codigo "SIN_PERMISO"
```

- Los servicios lanzan estas excepciones; nunca arman respuestas HTTP.
- Para un 404 de negocio se usa `rest_framework.exceptions.NotFound` o `Http404`; para un 400 fuera de un serializer, `rest_framework.exceptions.ValidationError({"campo": "mensaje"})` (o `{"general": ...}`).
- `NoImplementado` (501) solo existe para los marcadores. Cada dueño la quita de sus vistas al implementarlas.
- `Codigo` y `Mensaje` guardan los códigos y los mensajes fijos de la tabla de arriba.

### 3.2 Paginación — `apps/core/paginacion.py`

`PaginacionTecnoFix` es la paginación por defecto (`DEFAULT_PAGINATION_CLASS`). Ninguna vista la declara a mano; solo `/api/accesorios/` la apaga con `pagination_class = None`. En el contrato los listados aparecen como `Paginated<Componente>List` y todos declaran el 404 de la página que no existe: lo agrega `declarar_404_de_los_listados` (`apps/core/esquema.py`), sin que la vista lo declare.

### 3.3 Búsqueda libre — `apps/core/filtros.py`

```python
q = FiltroBusqueda(campos=["nombre_completo", "telefono", "correo"])
```

Filtro de django-filter para el parámetro `q`: busca el texto (sin distinguir mayúsculas) en todos los campos indicados, con máximo de 100 caracteres. El orden se declara en cada `FilterSet` con `django_filters.OrderingFilter` y alias en camelCase (5.3).

### 3.4 Bitácora de seguridad — `apps/core/auditoria.py`

```python
registrar_auditoria(accion, usuario, objeto=None, detalle=None, request=None) -> RegistroAuditoria
obtener_ip(request) -> str | None
```

- `accion`: un valor de la tabla 8.6 (`AccionAuditoria` del agente de base de datos).
- `usuario`: el usuario que hizo la acción (se guarda en `usuario` y su nombre de usuario en `usuario_texto`); `None` si no hay; o **el texto tecleado** en un login fallido (se guarda solo en `usuario_texto`, recortado a 150 caracteres). Un `AnonymousUser` cuenta como sin usuario.
- `objeto`: instancia afectada, opcional. Se guarda `objeto_tipo = "app.modelo"` (por ejemplo `catalogo.servicio`) y `objeto_id = str(pk)`.
- `detalle`: diccionario. Antes de guardarse se quitan, a cualquier profundidad, las claves que contengan `contrasena`, `contraseña` o `password`, y se convierten fechas, decimales y UUID a texto (`DjangoJSONEncoder`). Ejemplo: `{"antes": {"precio_refaccion": "850.00"}, "despues": {...}}`.
- `detalle` de los eventos del panel de administración: `login_correcto`, `login_fallido` y `cuenta_bloqueada` llevan `"origen": "panel"` (8.6). El cierre de sesión del panel no se registra.
- `request`: para la IP. `obtener_ip` devuelve **`REMOTE_ADDR`** y no mira `X-Forwarded-For`, que cualquiera puede inventar (8.6). El bloqueo de login por IP (8.3) debe usar esta misma función.
- **`CONFIAR_EN_X_FORWARDED_FOR`** (variable de entorno, apagada por defecto): con `1`, la IP es la **última** dirección de `X-Forwarded-For` y, si falta o no es válida, `REMOTE_ADDR`. La misma variable gobierna los límites de peticiones de DRF (`NUM_PROXIES`: 0 apagada, 1 encendida), así que la bitácora, el bloqueo y los límites ven la misma IP.
- **Para despliegue (B5):** en el compose se enciende con `CONFIAR_EN_X_FORWARDED_FOR=1`, y `nginx.conf` debe **sobrescribir** la cabecera, sin agregarle valores: `proxy_set_header X-Forwarded-For $remote_addr;` (nunca `$proxy_add_x_forwarded_for`). El puerto de Gunicorn no se publica: quien llegue a él sin pasar por Nginx podría inventar la cabecera. Sin Nginx (desarrollo y plan B) se queda apagada.
- Campos que escribe en `core.RegistroAuditoria` (el modelo es del agente de base de datos, sección 6.1): `accion`, `usuario` (FK opcional), `usuario_texto`, `objeto_tipo`, `objeto_id`, `detalle` (JSON), `ip` (puede ser nulo). `fecha` la pone el modelo. `objeto_tipo` y `objeto_id` deben aceptar cadena vacía.
- Se llama dentro de la transacción del servicio, en el momento del evento.

### 3.5 Salud — `apps/core/salud.py`

`GET /api/salud/`: público, sin sesión, sin CSRF y sin throttling. `200 {"estado": "ok", "baseDatos": "ok"}`; si la base no responde, `503 {"estado": "error", "baseDatos": "error"}` y el detalle va al registro `apps.core.salud`. No revela versiones, rutas ni configuración.

### 3.6 Ayudas para el contrato — `apps/core/esquema.py`

- `errores(*codigos)`, `errores_con_sesion(*codigos)` (agrega siempre 401, 403 y 429) y `errores_publicos(*codigos)` (agrega 429): devuelven las respuestas de error para `extend_schema(responses=...)`. `e409="..."` agrega una explicación; `d401="..."` reemplaza la descripción.
- `descripcion_con_permiso(permiso, texto)`: encabeza la descripción con el permiso. Cada operación lleva además la extensión `x-permiso` (`publico`, `sesion` o el permiso `entidad:accion`), que QA puede leer del contrato.
- `OPCIONES_ESTADO_ORDEN` y `OPCIONES_TIPO_EQUIPO`: valores y etiquetas que dan nombre único a `EstadoOrdenEnum` y `TipoEquipoEnum` (`ENUM_NAME_OVERRIDES` en `base.py`). drf-spectacular compara valores **y etiquetas**: si los `TextChoices` del agente de base de datos usan otras etiquetas, el contrato avisa y el arquitecto ajusta la sustitución.

### 3.7 Configuración

- `config/settings/base.py`, `dev.py` y `test.py`. `prod.py` es del agente de despliegue y hereda de `base.py`.
- Variables en `backend/.env.example` (4.3), incluida `DEFAULT_FROM_EMAIL`, el remitente del correo de recuperar contraseña (`settings.DEFAULT_FROM_EMAIL`). Las variables del sistema mandan; `backend/.env` solo completa las que falten (`config/entorno.py`, sin dependencias nuevas).
- PostgreSQL siempre; SQLite solo con `DB_ENGINE=sqlite` (en `test.py`, en memoria).
- La caché (bloqueo de login y límites) admite 10,000 entradas. Al pasarse borra las vencidas, pero nunca una vigente: `MAX_ENTRIES` 10,000 y `CULL_FREQUENCY` 1,000,000,000.
- El cuerpo JSON lo lee `LectorJson` (`apps/core/lectores.py`) y `RevisarCodificacion` (`apps/core/codificacion.py`) revisa el `charset` de cada petición: lo ilegible responde 400. Límite conocido (sección 12): un `charset` que no es de texto junto con parámetros en la dirección responde 500.
- `test.py`: hasher MD5, sin throttling por defecto y correo en memoria.

---

## 4. Funciones compartidas que programan otros agentes

Firmas fijas. Quien las programa no cambia nombre, módulo ni parámetros sin pasar por el orquestador.

### 4.1 `rol_de(usuario)` — `apps/cuentas/models.py` (base de datos, B2)

Devuelve `"cliente"`, `"recepcionista"`, `"tecnico"` o `"administrador"` según el único grupo del usuario; `None` si no tiene exactamente un grupo de rol o no está autenticado.

### 4.2 `puede(usuario, permiso)` — `apps/cuentas/permisos.py` (autenticación, B3)

```python
def puede(usuario, permiso: str) -> bool
```

`True` solo si el usuario está autenticado, activo y su rol tiene el permiso `entidad:accion` en la matriz 7.2. Nunca lanza excepciones. La matriz se publica en `docs/backend/permisos.md`.

### 4.3 `TienePermiso` — `apps/cuentas/permisos.py` (autenticación, B3)

```python
class MiVista(viewsets.ModelViewSet):
    permission_classes = [TienePermiso]
    permisos = {"list": "clientes:ver", "retrieve": "clientes:ver", "create": "clientes:crear",
                "update": "clientes:editar", "partial_update": "clientes:editar",
                "destroy": "clientes:eliminar", "ordenes": "clientes:ver"}
```

- Sin sesión: `NotAuthenticated` (401 `SESION_EXPIRADA`). Con sesión y sin permiso: 403 `SIN_PERMISO`. Con sesión y un método que la ruta no atiende: 405 `DESCONOCIDO` (sección 2).
- La llave del diccionario es la acción del viewset (`self.action`) o, en un `APIView`, el método HTTP en minúsculas (`"get"`, `"post"`).
- Una acción que no está en `permisos` **se niega** (403): ningún endpoint queda abierto por olvido.
- Es el primer nivel. El segundo (por objeto) son los querysets filtrados por usuario: lo que no es del usuario responde 404.

### 4.4 `cambiar_estado(orden, nuevo_estado, usuario, comentario="")` — `apps/ordenes/flujo.py` (flujo de órdenes, B3)

```python
@transaction.atomic
def cambiar_estado(orden, nuevo_estado, usuario, comentario="") -> OrdenServicio
```

- Único camino para cambiar `orden.estado` (9.2). Valida la transición con `TRANSICIONES` (si no existe: `TransicionInvalida`, 409) y el permiso con `puede()` (si no: `SinPermiso`, 403).
- Fija `fecha_entrega` al pasar a `entregado` o `devuelto` si no la tenía, guarda la orden completa y crea exactamente un `HistorialEstado` con usuario y comentario.
- Quien llama ya abrió la transacción, bloqueó la fila con `select_for_update()`, revisó la propiedad (dueño o técnico asignado; si no, 404) y asignó los campos extra (`costo_final`, `metodo_pago`...).

### 4.5 `acciones_permitidas(orden, usuario)` — `apps/ordenes/flujo.py` (flujo de órdenes, B3)

```python
def acciones_permitidas(orden, usuario) -> list[str]
```

Lista, sin repetidos y en el orden de la tabla 9.2, de las acciones que el usuario puede hacer **ahora** sobre la orden: `editar`, `iniciarDiagnostico`, `cotizar`, `aprobar`, `rechazar`, `terminar`, `entregar`, `marcarSinReparacion`, `devolver`, `calificar`, `registrarGarantia`, `subirEvidencia`. Usa la misma tabla `TRANSICIONES`, `puede()` y las condiciones de propiedad y de estado (orden cerrada, calificación existente, `en_garantia`). Lo que devuelve coincide siempre con lo que la API deja hacer. Va en `accionesPermitidas` del detalle de la orden.

### 4.6 `ordenes_visibles(usuario)` — `apps/ordenes/selectors.py` (flujo de órdenes, B3)

```python
def ordenes_visibles(usuario) -> QuerySet[OrdenServicio]
```

Cliente: solo las de sus equipos. Técnico: solo las asignadas. Recepcionista y administrador: todas. Sin rol: ninguna. Con `select_related("equipo__cliente", "tecnico")`. Toda vista que lee o modifica órdenes, y el agente de reportes cuando filtra por usuario, parten de aquí; nadie usa `OrdenServicio.objects.get(...)` directo.

---

## 5. Endpoints

Columnas: **Permiso** es el de la matriz 7.2 (`publico` = sin sesión; `sesion` = cualquier usuario con sesión). **Errores**: además de los indicados, todo endpoint con sesión puede responder 401, 403 (`SIN_PERMISO`, o `TOKEN_SEGURIDAD_INVALIDO` en escrituras) y 429; los públicos, 429; y cualquiera, 500. El detalle de cada campo (tipos, mínimos, máximos, patrones y enumeraciones) está en `openapi.yaml`, con los límites de la sección 6 del documento del frontend.

### 5.1 Autenticación y usuarios (dueño: back-autenticacion; secciones 8.1 a 8.6)

| Método y ruta | Permiso | Cuerpo | Respuesta | Errores propios |
|---|---|---|---|---|
| `GET /api/auth/csrf/` | publico | — | 204 y cookie `csrftoken` | — |
| `POST /api/auth/login/` | publico (con CSRF) | `Credenciales`: `usuario` (3–150, usuario o correo), `contrasena` (1–128) | 200 `Sesion` | 400; 401 `CREDENCIALES_INVALIDAS`, también si la cuenta no tiene exactamente un rol (mismo mensaje); 403 `TOKEN_SEGURIDAD_INVALIDO`; 429 (bloqueo de 15 minutos tras 5 fallos por usuario o 20 por IP, o 10/min) |
| `POST /api/auth/logout/` | sesion | — | 204, también si la sesión no tiene exactamente un rol | — |
| `GET /api/auth/me/` | sesion | — | 200 `Sesion` | 401 `SESION_EXPIRADA`, también si la sesión no tiene exactamente un rol; no la cierra |
| `POST /api/auth/recuperar/` | publico (sin CSRF) | `correo` (5–254) | **siempre** 204 | 400 (formato) ; 429 (5/hora) |
| `POST /api/auth/recuperar/confirmar/` | publico (sin CSRF) | `uid`, `token`, `contrasena` (8–128), `confirmarContrasena` (8–128) | 204 | 400 (token inválido o usado, no coinciden, contraseña débil) |
| `GET /api/usuarios/` | `usuarios:ver` | Filtros `q`, `rol`, `activo`; `orden`: `nombre`, `usuario`, `rol` | 200 paginado de `Usuario` | 400 (`q` de más de 100 caracteres; `rol`, `activo` u `orden` no válidos). QA-15, abierto: hoy un `activo` no válido responde 200, y se ignoran `1` y `0` |
| `POST /api/usuarios/` | `usuarios:crear` | `UsuarioCrear`: `nombre` (2–60), `apellidos` (2–80), `usuario` (3–30, `^[a-z0-9._]+$`), `correo`, `telefono` (10 dígitos, opcional), `rol`, `especialidad` (obligatoria si técnico), `cliente` (solo rol cliente), `contrasena` (8–128) | 201 `Usuario` | 400 |
| `GET /api/usuarios/{id}/` | `usuarios:ver` | — | 200 `Usuario` | 404 |
| `PATCH /api/usuarios/{id}/` | `usuarios:editar` | `UsuarioEditar`: los de crear sin `usuario` ni `contrasena` | 200 `Usuario` | 400, 404; 409 si el administrador intenta cambiarse su propio rol (mandar su mismo rol no es un cambio) |
| `POST /api/usuarios/{id}/activar/` | `usuarios:editar` | — | 200 `Usuario` | 404 |
| `POST /api/usuarios/{id}/desactivar/` | `usuarios:editar` | — | 200 `Usuario` | 404; 409 si es él mismo |
| `GET /api/tecnicos/` | `tecnicos:ver` | — | 200 paginado de `Tecnico` (`id`, `nombre`, `especialidad`, `ordenesAbiertas`) | — |
| `GET /api/auditoria/` | `auditoria:ver` | Filtros `accion`, `usuario`, `desde`, `hasta`, `q`; más reciente primero | 200 paginado de `RegistroAuditoria` | 400 |

`Sesion`: `{ usuario: { id, nombre, correo, rol }, permisos: [...], expiraEn }`. `Usuario`: `id`, `nombre`, `apellidos`, `usuario`, `correo`, `telefono` (`""` si no tiene), `rol`, `especialidad` (`null` si no es técnico), `cliente` (`id` o `null`), `activo`. La contraseña nunca sale. `RegistroAuditoria`: `id`, `fecha`, `usuario` (`{ id, nombre }` o `null`), `usuarioTexto`, `accion`, `objetoTipo`, `objetoId`, `detalle`, `ip`.

**Cuentas sin exactamente un rol (8.2):** `rol` nunca es `null`. Una cuenta sin rol, o con un rol y otro grupo, no entra por la API: el login responde el 401 de siempre, cuenta como un fallo para el bloqueo y registra `login_fallido`. El panel de administración sí acepta superusuarios sin rol y comparte la cookie; con esa sesión, `GET /api/auth/me/` responde 401 `SESION_EXPIRADA` sin cerrarla, los endpoints que piden un permiso `entidad:accion` responden 403 `SIN_PERMISO` y `logout/` responde 204 y la cierra.

**Bloqueo (8.3):**

- Un acceso correcto reinicia solo el contador de ese usuario. El de la IP no se reinicia, y el acceso correcto no ocupa lugar en él. QA-20, abierto: hoy también reinicia el de la IP.
- Los intentos rechazados durante un bloqueo, o por falta de lugar en el contador, no se registran uno por uno: basta `cuenta_bloqueada`.
- El panel aplica el mismo bloqueo y deja los mismos eventos, con `origen: panel`. Quien no tiene acceso al panel y escribe ahí su contraseña correcta queda como `login_fallido` y su contador se reinicia. QA-19, abierto: hoy ese rechazo no se registra.
- El panel no cambia contraseñas: `password_change/` y `password_change/done/` responden 404, y la ficha de contraseña de un usuario, 403 (6.3).

### 5.2 Clientes y equipos (dueño: back-crud de clientes; sección 10)

| Método y ruta | Permiso | Cuerpo | Respuesta | Errores propios |
|---|---|---|---|---|
| `GET /api/clientes/` | `clientes:ver` | `q` (nombre, teléfono, correo); `orden`: `nombreCompleto` (defecto), `fechaRegistro` | 200 paginado de `Cliente` | 400 (`q` de más de 100 caracteres; `orden` no válido) |
| `POST /api/clientes/` | `clientes:crear` | `nombreCompleto` (3–120, letras, espacios, punto y apóstrofo), `telefono` (10 dígitos), `correo` (opcional, único), `direccion` (≤250) | 201 `Cliente` | 400 |
| `GET /api/clientes/{id}/` | `clientes:ver` | — | 200 `Cliente` | 404 |
| `PUT` / `PATCH /api/clientes/{id}/` | `clientes:editar` | Igual que crear | 200 `Cliente` | 400, 404 |
| `DELETE /api/clientes/{id}/` | `clientes:eliminar` | — | 204 | 404; **409 si tiene equipos registrados, aunque no tengan órdenes**; el mensaje pide eliminar primero sus equipos. **409 también si tiene cuenta activa del portal**; el mensaje pide desactivarla primero. Con la cuenta desactivada se permite |
| `GET /api/clientes/{id}/ordenes/` | `clientes:ver` | — | 200 paginado de `OrdenCorta` | 404 |
| `GET /api/equipos/` | `equipos:ver` | `q` (marca, modelo, serie), `cliente`, `tipo`; `orden`: `marca` | 200 paginado de `Equipo` | 400 (`q` de más de 100 caracteres; `cliente` que no es un número; `tipo` u `orden` no válidos) |
| `POST /api/equipos/` | `equipos:crear` | `cliente` (id), `tipo`, `marca` (2–50), `modelo` (1–80), `numeroSerie` (4–60, letras, dígitos y guiones; único por cliente; se guarda en mayúsculas), `color` (≤30) | 201 `Equipo` | 400 (serie repetida en el mismo cliente) |
| `GET /api/equipos/{id}/` | `equipos:ver` | — | 200 `Equipo` | 404 |
| `PUT` / `PATCH /api/equipos/{id}/` | `equipos:editar` | Igual que crear | 200 `Equipo` | 400 (serie repetida en el mismo cliente), 404; 409 si cambia el `cliente` de un equipo con órdenes; el mensaje pide dar de alta un equipo nuevo para el otro cliente. Sin órdenes se permite, y mandar el mismo cliente no es un cambio |
| `DELETE /api/equipos/{id}/` | `equipos:eliminar` | — | 204 | 404; 409 si tiene órdenes |
| `GET /api/equipos/{id}/ordenes/` | `equipos:ver` | — | 200 paginado de `OrdenCorta` | 404 |

**Número de serie:** es único por cliente, no en todo el taller. Repetido en el mismo cliente, al crear o al editar: 400 en `numeroSerie` con «Este cliente ya tiene un equipo con ese número de serie.». La misma serie con otro cliente se permite: así un aparato vendido se da de alta con su dueño nuevo, que no ve las órdenes del anterior. Al cambiar el cliente de un equipo, la serie se revisa contra el cliente nuevo.

**Cambios al mismo tiempo:** los 409 de `DELETE` y de cambio de `cliente` de un equipo valen también si la orden se está registrando en ese instante. QA-18, abierto: hoy el equipo se puede borrar (y el alta de la orden responde 500) o cambiar de cliente (y la orden queda con el cliente nuevo).

`Cliente`: `id`, `nombreCompleto`, `telefono`, `correo` (`null` si no tiene), `direccion`, `fechaRegistro`, `numeroEquipos`, `tieneCuenta`. `Equipo`: `id`, `cliente` (`{ id, nombreCompleto }`), `tipo`, `marca`, `modelo`, `numeroSerie`, `color`, `numeroOrdenes`. Los historiales de órdenes reutilizan el serializer `OrdenCortaSerializer` de `apps/ordenes/serializers.py` (mismo componente `OrdenCorta`).

### 5.3 Catálogo (dueño: back-crud de catálogo; sección 10)

| Método y ruta | Permiso | Cuerpo | Respuesta | Errores propios |
|---|---|---|---|---|
| `GET /api/servicios/` | `catalogo:ver` | `q` (nombre), `tipoEquipo`, `activo`; `orden`: `nombre` (defecto), `tipoEquipo`, `precioRefaccion`, `precioManoObra`. Los técnicos solo reciben activos | 200 paginado de `Servicio` | 400 (`q` de más de 100 caracteres; `tipoEquipo`, `activo` u `orden` no válidos). QA-15, abierto: hoy un `activo` no válido responde 200 |
| `POST /api/servicios/` | `catalogo:crear` | `nombre` (3–120), `tipoEquipo`, `precioRefaccion` y `precioManoObra` (0–100,000), `activo` (defecto `true`) | 201 `Servicio` | 400 |
| `GET /api/servicios/{id}/` | `catalogo:ver` | — | 200 `Servicio` | 404 |
| `PUT` / `PATCH /api/servicios/{id}/` | `catalogo:editar` | Igual que crear. Un cambio de precio deja `precio_cambiado` | 200 `Servicio` | 400, 404 |
| `POST /api/servicios/{id}/activar/` | `catalogo:editar` | — (deja `servicio_activado`) | 200 `Servicio` | 404 |
| `POST /api/servicios/{id}/desactivar/` | `catalogo:editar` | — (deja `servicio_desactivado`) | 200 `Servicio` | 404 |
| `GET /api/accesorios/` | `catalogo:ver` | — | 200 lista simple de `{ id, nombre }`, **sin paginación** | — |

### 5.4 Órdenes (dueño: back-flujo-ordenes; secciones 9.1 a 9.4)

Todas las rutas con `{folio}` responden 404 si la orden no existe o el usuario no puede verla (`ordenes_visibles`). Las transiciones responden 409 `CONFLICTO` si la orden no está en el estado de origen (tabla 9.1).

| Método y ruta | Permiso | Cuerpo / filtros | Respuesta | Errores propios |
|---|---|---|---|---|
| `GET /api/ordenes/` | `ordenes:ver` | `q`, `folio`, `cliente`, `serie`, `estado` (varios), `tecnico`, `prioridad`, `desde`, `hasta`, `vencidas=1`; `orden`: `fechaRecepcion` (defecto `-fechaRecepcion`), `folio`, `prioridad`, `fechaEntregaEstimada` | 200 paginado de `OrdenCorta` | 400 |
| `POST /api/ordenes/` | `ordenes:crear` | `equipo`, `tecnico` (opcional), `fallaReportada` (10–500), `categoriaFalla`, `accesorios` (ids), `otrosAccesorios` (≤200), `prioridad` (defecto `normal`), `fechaEntregaEstimada` (no anterior a hoy) | 201 `OrdenDetalle` | 400 |
| `GET /api/ordenes/{folio}/` | `ordenes:ver` | — | 200 `OrdenDetalle` | 404 |
| `PATCH /api/ordenes/{folio}/` | `ordenes:editar` | `tecnico`, `prioridad`, `fechaEntregaEstimada` | 200 `OrdenDetalle` | 400, 404; 409 si está cerrada |
| `POST …/iniciar-diagnostico/` | `ordenes:diagnosticar` | `comentario` (≤500, opcional) | 200 `OrdenDetalle` | 400, 404, 409 |
| `POST …/cotizar/` | `ordenes:cotizar` | `diagnosticoTecnico` (10–1000), `servicio` (opcional; activo y del tipo del equipo), `costoRefaccion`, `costoManoObra`, `cargoDiagnostico` (0–100,000; 0 en garantía) | 200 `OrdenDetalle` | 400, 404, 409 |
| `POST …/aprobar/` | `ordenes:aprobar` | — | 200 `OrdenDetalle` | 404, 409 |
| `POST …/rechazar/` | `ordenes:aprobar` | `comentario` (≤500, opcional) | 200 `OrdenDetalle` | 400, 404, 409 |
| `POST …/terminar/` | `ordenes:terminar` | `notasReparacion` (10–1000), `costoFinal` (0–100,000) | 200 `OrdenDetalle` | 400, 404, 409 |
| `POST …/entregar/` | `ordenes:entregar` | `metodoPago` | 200 `OrdenDetalle` | 400, 404, 409 |
| `POST …/marcar-sin-reparacion/` | `ordenes:diagnosticar` | `comentario` (10–500, obligatorio) | 200 `OrdenDetalle` | 400, 404, 409 |
| `POST …/devolver/` | `ordenes:devolver` | `metodoPago` | 200 `OrdenDetalle` (`costoFinal` = cargo de diagnóstico o 0) | 400, 404, 409 |
| `POST …/calificar/` | `ordenes:calificar` | `puntuacion` (1–5), `comentario` (≤500, opcional) | 200 `OrdenDetalle` | 400, 404; 409 si no está entregada ni devuelta o ya tiene calificación |
| `POST …/garantia/` | `ordenes:garantia` | `fallaReportada` (10–500), `categoriaFalla` | 201 `OrdenDetalle` de la orden nueva: `ordenOriginal` = folio original, `fechaEntregaEstimada` de hoy + 5 días (hora de México), `prioridad` `normal` y `tecnico` `null`; recepción los ajusta con `PATCH`. Sin límite de garantías por orden original | 400, 404; 409 si no está entregada o venció la garantía |
| `GET …/historial/` | `ordenes:ver` | — | 200 paginado de `EventoHistorial` | 404 |
| `GET …/evidencias/` | `ordenes:ver` | — | 200 paginado de `Evidencia` | 404 |
| `POST …/evidencias/` | `evidencias:subir` | `multipart/form-data`: `imagen` (JPG/PNG ≤5 MB), `momento` | 201 `Evidencia` | 400, 404 |
| `GET /api/bitacora/` | `bitacora:ver` | `folio`, `usuario`, `estado`, `desde`, `hasta`; más reciente primero | 200 paginado de `EventoBitacora` | 400 |

`OrdenCorta` y `OrdenDetalle` tienen exactamente la forma de 9.4 (`ordenOriginal` es el folio de la orden original o `null`). `EventoHistorial`: `id`, `estadoAnterior` (`null` si no hay), `estadoNuevo`, `usuario` (`{ id, nombre }`), `fecha`, `comentario`; `EventoBitacora` agrega `folio`. `Evidencia`: `id`, `imagen` (URL bajo `/media/`), `momento`, `fecha`. No hay `DELETE` de órdenes.

**Límite conocido (sección 12):** `costoFinal` llega a 100,000, aunque una cotización puede sumar hasta 300,000.

### 5.5 Dashboard y reportes (dueño: back-reportes; sección 11)

| Método y ruta | Permiso | Parámetros | Respuesta | Errores propios |
|---|---|---|---|---|
| `GET /api/dashboard/resumen/` | `dashboard:ver` | `periodo`: `7d`, `30d`, `mes`, `anio`; sin `periodo`, `mes` | 200 `Resumen` (forma de 11.1; cada rol solo sus indicadores) | 400 |
| `GET /api/reportes/ordenes-por-tecnico/` | `reportes:ver` | `desde`, `hasta`, `formato` (`json`, `xlsx`, `pdf`) | 200 JSON, Excel o PDF | 400 (rango o fecha límite) |
| `GET /api/reportes/tiempo-promedio/` | `reportes:ver` | Igual | Igual | 400 |
| `GET /api/reportes/ingresos/` | `reportes:ver` | Igual | Igual | 400 |
| `GET /api/reportes/fallas-frecuentes/` | `reportes:ver` | Igual | Igual | 400 |

`Resumen`: `indicadores` (`id`, `etiqueta`, `valor` o `null`, `unidad` ∈ `ordenes|mxn|dias|estrellas`, `variacion` o `null`), `series` (`ordenesPorDia` e `ingresosPorDia` solo para el administrador; `ordenesPorEstado` siempre), `actividadReciente` (`folio`, `estadoNuevo`, `usuario`, `fecha`) y `actualizadoEn`.

- `valor` es `null` si es un promedio sin datos en el periodo (`tiempoPromedio`, `calificacionPromedio`). Es distinto de `0`, que es un dato real.
- `variacion` es `null` si no aplica o no hay datos previos, y **siempre** en los indicadores que cuentan existencias del momento: `ordenesAbiertas`, `cotizacionesPendientes`, `listasParaEntregar`, `fechaVencida`, `misAbiertas`, `misUrgentes`, `porDiagnosticar` y `enReparacion`. Solo llevan variación `ingresos`, `tiempoPromedio`, `calificacionPromedio`, `terminadasEnPeriodo`, y `recibidasHoy` y `cobradoHoy`, que comparan hoy contra ayer y no dependen del periodo.
- `ingresos` y `cobradoHoy` suman `costoFinal` de órdenes entregadas y devueltas; `tiempoPromedio` usa solo las entregadas; `calificacionPromedio` usa la fecha de la calificación, no la de la orden.
- `porDiagnosticar` suma las órdenes en `recibido` y en `diagnostico`. `ordenesPorEstado` cuenta las órdenes recibidas en el periodo, agrupadas por su estado actual.
- Un conteo o una suma sin datos es `0`. Los días se cuentan en hora de México.

Reglas comunes de los reportes (11.2):

- Sin `desde` ni `hasta`, el mes actual. 400 si `hasta` es anterior a `desde` o el rango pasa de 366 días. Una fecha posterior a `9999-12-30` responde 400 en `desde` o `hasta` con «Escribe una fecha anterior al 31/12/9999.».
- El `formato` lo decide siempre el parámetro, nunca la cabecera `Accept`. QA-16, abierto: hoy un reporte en `json` pedido con el `Accept` de PDF o de Excel responde 406 y debe dar 200.
- `xlsx` y `pdf` se descargan con el nombre `tecnofix-<reporte>-<periodo>.<ext>`, por ejemplo `tecnofix-ingresos-2026-12.xlsx`.
- «Órdenes por técnico» incluye a los técnicos activos sin movimiento en el periodo, con sus valores en ceros.
- «Fallas frecuentes» no trae un `porCategoria`: el frontend arma la gráfica con `filas` (sección 21).

Forma JSON de los reportes (sigue las gráficas y tablas de la sección 8.2 del documento del frontend):

| Reporte | JSON |
|---|---|
| Órdenes por técnico | `{ desde, hasta, filas: [{ tecnico: { id, nombre }, recibidas, terminadas, entregadas, abiertas }] }` |
| Tiempo promedio | `{ desde, hasta, porTipoEquipo: [{ tipoEquipo, diasPromedio, ordenes }], porTecnico: [{ tecnico, diasPromedio, ordenes }] }` |
| Ingresos | `{ desde, hasta, total, reparaciones, diagnosticos, porDia: [{ fecha, reparaciones, diagnosticos, total }], porMetodoPago: [{ metodoPago, valor }] }`. `total`, `reparaciones` (órdenes entregadas) y `diagnosticos` (órdenes devueltas) del periodo; `porDia` alimenta las barras apiladas y la tabla por día |
| Fallas frecuentes | `{ desde, hasta, filas: [{ categoriaFalla, tipoEquipo, total }] }` |

### 5.6 Salud (dueño: arquitecto; sección 5.7)

| Método y ruta | Permiso | Respuesta |
|---|---|---|
| `GET /api/salud/` | publico, sin throttling | 200 `{ estado: "ok", baseDatos: "ok" }` · 503 `{ estado: "error", baseDatos: "error" }` |

---

## 6. Marcadores provisionales de la fase B1

Los dejó el arquitecto para que el proyecto arranque y el contrato salga completo. **No son suyos**: pasan a su dueño en la fase indicada, y el arquitecto no vuelve a tocarlos. Cada dueño reemplaza los serializers de forma (`serializers.Serializer`) por los reales sin cambiar el JSON, y las vistas 501 por las implementadas; si el JSON tiene que cambiar, lo propone antes al orquestador y regenera el contrato.

| Marcador | Pasa a | Fase |
|---|---|---|
| `apps/cuentas/models.py` (`Usuario` mínimo, `AbstractUser` sin campos extra) y `apps/cuentas/migrations/0001_initial.py` | back-base-datos | B2 |
| `apps/cuentas/serializers.py`, `views.py`, `urls.py` | back-autenticacion | B3 |
| `apps/clientes/serializers.py`, `views.py`, `urls.py` | back-crud (clientes) | B3 |
| `apps/catalogo/serializers.py`, `views.py`, `urls.py` | back-crud (catálogo) | B3 |
| `apps/ordenes/serializers.py`, `views.py`, `urls.py` | back-flujo-ordenes | B3 |
| `apps/reportes/serializers.py`, `views.py`, `urls.py` | back-reportes | B3 |
| `apps/core/tests/test_marcadores.py` (comprueba el 501) | arquitecto, a pedido del orquestador, cuando no quede ningún 501 | B3 |

Dependencias entre marcadores que se conservan al implementar: `clientes` importa `OrdenCortaSerializer` de `ordenes`; `ordenes` importa `AccesorioSerializer`, `ServicioResumenSerializer` y `campo_monto` de `catalogo`; `reportes` importa opciones y `PersonaSerializer` de `ordenes`. Las opciones de estado y tipo de equipo vienen de `apps/core/esquema.py` mientras no existan los `TextChoices` del agente de base de datos.

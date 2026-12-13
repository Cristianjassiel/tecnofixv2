# Reporte de QA y seguridad del backend — fase B4

Fecha: 12 de diciembre de 2026, tercera vuelta. Revisión probada: rama `backend-plataforma`, commit `6233bfe`, más esta suite, todavía sin commit. Ese commit contiene `main` y las correcciones de `backend-funcionalidades`, que aún no están en `main`. Documento técnico 1.4.6.

Vueltas anteriores: 10 de diciembre (`e2e245f`), «no aprobado»; 11 de diciembre (`45c5670`), «aprobado» con 6 defectos abiertos, ninguno crítico ni alto; 12 de diciembre (`c6e4310`), solo QA-17.

## 1. Veredicto

**Aprobado.** No queda ningún defecto abierto: los 20 (QA-01 a QA-20) están corregidos y comprobados. Esta vuelta no encontró defectos nuevos.

| Gravedad | Corregidos y comprobados | Abiertos |
|---|---|---|
| Crítico | 1 (QA-14) | 0 |
| Alto | 5 (QA-01 a QA-05) | 0 |
| Medio | 7 (QA-06 a QA-09, QA-16, QA-18 y QA-20) | 0 |
| Bajo | 7 (QA-10 a QA-13, QA-15, QA-17 y QA-19) | 0 |

Hay tres dudas que no impiden aprobar (sección 9). La configuración de producción se revisa en la pasada final de B5.

## 2. Cómo correr la suite

Dentro de `backend/`, con PostgreSQL encendido:

```bash
DB_NAME=tecnofix_qa .venv/bin/python manage.py test --noinput --settings=config.settings.test              # todo
DB_NAME=tecnofix_qa .venv/bin/python manage.py test tests --noinput --settings=config.settings.test        # suite transversal
DB_NAME=tecnofix_qa .venv/bin/python manage.py test tests -k qa14 --noinput --settings=config.settings.test # un defecto
```

Las pruebas con `qaNN` en el nombre son las del defecto QA-NN. Ninguna lleva ya la marca `expectedFailure`: la suite debe terminar con 0 fallas, 0 fallas esperadas y 0 éxitos inesperados. Si un defecto corregido regresa, su prueba falla.

## 3. Plan

Primero lo que expone datos: permisos y datos ajenos; sesión, formularios trampa, bloqueo y datos colados; errores y contrato; reglas de los datos; flujo completo; revisiones automáticas. En la tercera vuelta: QA-15, QA-16, QA-18, QA-19 y QA-20 contra el documento 1.4.6, cada prueba contra el código anterior (`c6e4310`) y el corregido, las regresiones que las correcciones pudieran causar y la suite completa.

`ClienteDeContrato` (`tests/contrato.py`) compara cada respuesta de la suite con `openapi.yaml`, sin aceptar claves que el contrato no menciona, salvo donde se busca a propósito una respuesta de error fuera de él.

## 4. Matriz de cobertura

Evidencia: archivos de `backend/tests/`.

### 4.1 Puntos de la ficha 15.7

| Punto | Resultado | Evidencia |
|---|---|---|
| Cada permiso × cada rol contra un endpoint real | Cumple: los 31 permisos, en todas las operaciones con permiso, por los 4 roles | `test_permisos.py` |
| Copias de la matriz iguales | Cumple: código, `permisos.md`, 7.2 y la copia del frontend, idénticas en los 31 permisos y en sus roles | `test_permisos.py`. La del frontend (`frontend/src/domain/auth/permisos.js`) se comparó con el código en solo lectura el 12 de diciembre |
| Datos ajenos: cliente y técnico | Cumple: 404 idéntico al de un folio inexistente, y sin cambios en la base | `test_datos_ajenos.py`, `test_clientes_y_equipos.py` |
| Anónimo → 401 salvo las públicas | Cumple. También es pública `recuperar/confirmar/` (8.2) | `test_sesion_y_formularios.py` |
| Token de seguridad en las escrituras | Cumple en toda escritura con sesión y en el inicio de sesión. `recuperar/` y `recuperar/confirmar/` son la excepción (decisión de Cristian, sección 9) | `test_sesion_y_formularios.py` |
| Bloqueo y límite de peticiones | Cumple, también con intentos simultáneos y en el panel. Un acceso correcto no reinicia el contador de la IP ni ocupa lugar en él (QA-20) | `test_bloqueo_y_limites.py` |
| Datos colados | Cumple | `test_datos_colados.py` |
| Forma de los errores | Cumple en la API, también con peticiones simultáneas (QA-18). Queda el límite conocido del `charset` (sección 8) | `test_errores.py`, `test_simultaneas.py` |
| Respuestas iguales al contrato | Cumple. El contrato regenerado es idéntico | `test_contrato.py` |
| Bitácora: eventos de 8.6 y solo lectura | Cumple: los 14 eventos por la API; los inicios de sesión, fallos, bloqueos y rechazos sin acceso del panel; nadie la modifica | `test_bitacora_de_seguridad.py`, `test_bloqueo_y_limites.py` (`qa03`, `qa19`), `test_reglas_de_datos.py` |
| El estado solo cambia por el flujo | Cumple | `test_reglas_de_datos.py`, `test_flujo_completo.py` |
| El folio no se repite | Cumple, con 10 altas simultáneas | `test_simultaneas.py` |
| Lo histórico no se modifica desde el panel | Cumple en los 7 modelos históricos | `test_reglas_de_datos.py` |
| Flujo completo | Cumple: entrega, calificación y garantía; rechazo; sin reparación | `test_flujo_completo.py` |
| `pip-audit` y `bandit` sin altos | Cumple | Sección 6 |

### 4.2 Riesgos de la sección 12

Los cuatro marcados con «nuevo» los agregó la 1.4.5.

| Riesgo | Resultado | Evidencia |
|---|---|---|
| Acceso a datos ajenos | Cumple, también si el equipo cambia de cliente mientras se registra una orden (QA-18) | `test_datos_ajenos.py`, `test_clientes_y_equipos.py`, `test_simultaneas.py` |
| Asignación masiva | Cumple | `test_datos_colados.py` |
| CSRF | Cumple | `test_sesion_y_formularios.py` |
| Fuerza bruta | Cumple: bloqueo por cuenta y por IP, y límite de peticiones | `test_bloqueo_y_limites.py` |
| IP del cliente inventada (nuevo) | Cumple con la variable apagada y encendida. Que Nginx sobrescriba la cabecera se revisa en B5 | `test_bloqueo_y_limites.py` (`qa01`) |
| Bloqueo borrado al llenar la caché (nuevo) | Cumple, también al rebasar el máximo de entradas | `test_bloqueo_y_limites.py` (`qa04`) |
| Cambios de cuentas sin rastro (nuevo) | Cumple: el panel no crea, edita ni borra cuentas ni grupos | `test_reglas_de_datos.py` (`qa05`) |
| Peticiones mal armadas (nuevo) | Cumple, salvo el límite conocido de la sección 8 | `test_errores.py` (`qa07`, `qa17`) |
| Enumeración de usuarios | Cumple en mensajes y códigos, también con cuentas sin rol. La diferencia de tiempo es un límite conocido (sección 8) | `test_bloqueo_y_limites.py`, `test_cuentas_sin_rol.py` |
| Sesión robada por XSS | Cumple en el backend: cookie `httpOnly` | `test_sesion_y_formularios.py` |
| Subida de archivos | Cumple. Nginx no existe todavía | `test_archivos.py` |
| Inyección en exportaciones | Cumple | `test_contrato.py` |
| Fuga de información en errores | Cumple | `test_errores.py` |
| Secretos | Cumple: búsqueda en los archivos versionados, sin hallazgos fuera de los valores de desarrollo, integración continua y demostración | Revisión manual |
| Dependencias vulnerables | Cumple | Sección 6 |
| Falta de rastro | Cumple | `test_bitacora_de_seguridad.py`, `test_reglas_de_datos.py` |
| Configuración de producción | No aplica en B4 | Pasada final en B5 |

### 4.3 Reglas de las versiones 1.4.5 y 1.4.6 y decisiones de Cristian

| Punto | Resultado | Evidencia |
|---|---|---|
| Serie única por cliente: mismo cliente 400, otro cliente 201; el dueño nuevo no ve las órdenes del anterior | Cumple, al crear y al editar | `test_clientes_y_equipos.py` |
| Cuenta sin exactamente un rol: 401 en el inicio de sesión, 401 en `me/`, 403 en el resto y 204 al salir | Cumple, sin rol y con dos roles | `test_cuentas_sin_rol.py` |
| Un superusuario sin rol sí entra al panel | Cumple | `test_cuentas_sin_rol.py` |
| `variacion` nula en los 8 indicadores de existencias; `valor` nulo en un promedio sin datos | Cumple en los 4 periodos | `test_contrato.py` |
| Todo listado desempata por `id` o `folio` (5.3) | Cumple en todos los listados, con cada `orden` del contrato | `test_contrato.py` |
| 409 al borrar un cliente con cuenta activa | Cumple en la API y en el panel | `test_clientes_y_equipos.py` |
| El administrador no se quita el rol ni se desactiva | Cumple: 409, sin registro | `test_reglas_de_datos.py` |
| Método que la ruta no atiende: 405, 401 o 403 | Cumple | `test_errores.py` |
| Filtro `activo`: `true`, `false`, `1` y `0` filtran; otro valor da 400 | Cumple en servicios y en usuarios. Los espacios son la duda I (sección 9) | `test_errores.py` (`qa15`) |
| Comando `crear_administrador` | Cumple según las pruebas de su módulo (13). No se corrió a mano en una terminal | `apps/core/tests/test_crear_administrador.py` |

## 5. Defectos

No hay ninguno abierto. Todos están corregidos y comprobados.

### 5.1 Resumen

Las pruebas `qaNN` en rojo de la primera vuelta pasan ahora. Las de QA-13 y QA-14 son nuevas: se corrieron también contra el código de la primera vuelta (`e2e245f`), en una copia temporal, y ahí fallan. Las de QA-15, QA-16, QA-18, QA-19 y QA-20 se corrieron igual contra `c6e4310` (detalle en 5.3).

| Defecto | Gravedad | Dueño | Qué se comprobó | Pruebas |
|---|---|---|---|---|
| QA-01 · Una cabecera falsa evita el bloqueo por IP y los límites | Alto | back-arquitecto | La cabecera inventada no cambia el bloqueo, el límite ni la bitácora. Con la variable encendida vale la última dirección | `qa01` (4) |
| QA-02 · Los intentos simultáneos evitan el bloqueo | Alto | back-autenticacion | De 20 intentos simultáneos a una cuenta se revisan 5 contraseñas como máximo, y la cuenta queda bloqueada. De 30 desde una IP, 20 como máximo | `qa02` (2) |
| QA-03 · El panel no tiene bloqueo ni deja rastro | Alto | back-autenticacion y back-base-datos | El panel respeta el bloqueo, bloquea, registra los fallos y suma los suyos con los de la API. Cambiar la contraseña propia da 404 | `qa03` (5) |
| QA-04 · Llenar la caché borra un bloqueo | Alto | back-arquitecto | El bloqueo sigue tras 300 fallos ajenos y tras rebasar el máximo de entradas con el descarte real | `qa04` (2) |
| QA-05 · El panel borra usuarios y cambia roles sin rastro | Alto | back-base-datos | Alta, edición, contraseña y borrado de cuentas y grupos: 403 y nada cambia | `qa05` (4) |
| QA-06 · Los reportes dan 500 con la última fecha posible | Medio | back-reportes | Los cuatro reportes: 400 con 9999-12-31, en JSON y en PDF; 200 con 9999-12-30 y con 0001-01-01 | `qa06` |
| QA-07 · Las peticiones mal armadas dan 500 | Medio | back-arquitecto | Los cinco casos dan 4xx. Además, ninguna de las codificaciones que conoce Python da 500 en el inicio de sesión, con tres tipos de cuerpo | `qa07` (5) y sondeo |
| QA-08 · Las páginas repiten y saltan órdenes | Medio | back-flujo-ordenes | Con 57 órdenes, cada una sale una vez | `qa08` |
| QA-09 · Pedir un reporte con su tipo de archivo da 406 | Medio | back-reportes | 200 en PDF y Excel. Los errores siguen en JSON. El caso de JSON es QA-16 | `qa09` |
| QA-10 · El contrato no declara el 404 de los listados | Bajo | back-arquitecto | Todos los listados lo declaran | `qa10` |
| QA-11 · El teléfono acepta dígitos de otros alfabetos | Bajo | back-crud y back-autenticacion | 400 en clientes y en usuarios, al crear y al editar | `qa11` |
| QA-12 · Un error sale en inglés | Bajo | back-arquitecto | El cuerpo `null` da un mensaje en español | `qa12` |
| QA-13 · Las fábricas crean nombres que la API rechaza | Bajo | back-base-datos | 30 clientes y 30 cuentas de las fábricas cumplen el contrato y la API acepta de vuelta sus nombres | `qa13` |
| QA-14 · Cambiar el cliente de un equipo con órdenes muestra al nuevo las órdenes del anterior | Crítico | back-crud (clientes) | PATCH y PUT: 409, nada cambia en la base y el otro cliente recibe 404 en la orden, su historial y sus fotos. También con órdenes cerradas y de garantía. Sin órdenes se permite. En el panel el cliente no cambia, aunque se mande en el formulario | `qa14` (5) |
| QA-15 · Un filtro `activo` no válido se ignora | Bajo | back-crud (catálogo) y back-autenticacion | Los cuatro valores válidos filtran; los demás dan 400 en `activo` | `qa15` (2) |
| QA-16 · Pedir un reporte en JSON con el `Accept` de PDF o Excel responde 406 | Medio | back-reportes | Los cuatro reportes dan 200 en JSON con cualquier `Accept` | `qa16` |
| QA-17 · Un carácter no válido se explica en inglés, y en un campo de opciones da 500 | Bajo | back-arquitecto | El medio carácter y el carácter nulo dan 400 en su campo con el texto que fijó Cristian. El detalle está en 5.2 | `qa17` |
| QA-18 · Registrar una orden no protege al equipo de un cambio simultáneo | Medio | back-flujo-ordenes | Borrar el equipo o cambiarle el cliente espera a la orden y responde 409 | `qa18` (2) |
| QA-19 · El panel rechaza sin registro a quien no tiene acceso y escribe bien su contraseña | Bajo | back-autenticacion | Queda un `login_fallido` con origen `panel`, sin la contraseña | `qa19` |
| QA-20 · Un acceso correcto reinicia el contador de fallos de la IP | Medio | back-autenticacion | El fallo 20 bloquea la IP aunque haya accesos correctos en medio, y esos accesos no ocupan lugar | `qa20` (3) |

QA-14 es la duda B de la primera vuelta, registrada como crítica por decisión de Cristian.

### 5.2 Detalle de QA-17, comprobado el 12 de diciembre de 2026

- **Pasos:** `POST /api/clientes/` con `"direccion": "Calle \ud800"` (medio carácter, escrito así en el JSON). **Antes:** 400 con «Surrogate characters are not allowed: U+D800.». **Ahora:** 400 `VALIDACION` en `direccion` con «El texto tiene un carácter que no es válido. Revísalo y escríbelo de nuevo.». El texto es decisión de Cristian del 12 de diciembre de 2026 y vale también para el carácter nulo (`\u0000`).
- **El 500 que no estaba en este reporte.** Lo encontró back-arquitecto al corregir: un medio carácter en un campo de opciones respondía 500, porque el mensaje repetía el valor y la respuesta no se podía escribir. Se reprodujo con la versión anterior de `errores.py` en 12 campos: `tipo` de equipo (alta, PUT y PATCH), `categoriaFalla` y `prioridad` de la orden, `categoriaFalla` de la garantía, `metodoPago` al entregar y al devolver, y `rol` y `especialidad` de usuario (alta y PATCH). Ahora los 12 dan 400 con el mismo texto. Queda corregido dentro de QA-17, sin defecto aparte, por decisión de Cristian. La primera búsqueda de QA con valores raros no lo detectó.
- **Cómo se comprobó:** las mismas 3,290 peticiones contra la versión anterior y la corregida, con PostgreSQL: cada campo de cada escritura con JSON, los parámetros de las consultas y el formulario de fotos. La versión anterior da 36 respuestas 500 y la corregida ninguna. Solo cambian 144 respuestas, todas con un carácter no válido. Los demás errores conservan su código y su mensaje. Ningún mensaje sale en inglés.
- **Si el campo falla por otra regla,** sale el mensaje de esa regla (`contratos.md`): por ejemplo, el teléfono pide 10 dígitos. Por lo mismo, un carácter nulo en un campo de opciones responde 400 con «"…" no es una elección válida.», en español, como antes.
- **Pruebas:** `qa17`, ya sin `expectedFailure`, exige ahora el 400 con la forma única y el error en `direccion`; falla con la versión anterior. El 500 lo cubre la prueba del módulo, `apps/core/tests/test_caracteres_no_validos.py`.

### 5.3 Detalle de los corregidos en la tercera vuelta

«Antes» es `c6e4310`, en una copia temporal fuera del repositorio; «ahora» es `6233bfe`. Las dos se corrieron contra PostgreSQL con las mismas pruebas. Además de la suite se hizo un sondeo temporal, que no se guardó.

#### QA-15 · Bajo · Un filtro `activo` no válido se ignora

- **Pasos:** como administrador, `GET /api/servicios/?activo=x` y `GET /api/usuarios/?activo=x`.
- **Antes:** 200, como si no hubiera filtro; en usuarios también se ignoraban `1` y `0`.
- **Ahora:** 400 `VALIDACION` con el error en `activo`. Igual con `True`, `FALSE`, `2`, `1.0`, `01`, `on`, `null`, un dígito de otro alfabeto, un carácter nulo y medio carácter. `true`, `1`, `false` y `0` filtran; vacío o ausente no filtra.
- **Regresiones:** ninguna. El técnico sigue sin ver los servicios inactivos, ni pidiéndolos con `0`; en usuarios recibe 403 y sin sesión, 401.
- **Pruebas:** `qa15` (2). Ahora prueban los cuatro valores válidos y seis no válidos; antes solo `x`.

#### QA-16 · Medio · Pedir un reporte en JSON con el `Accept` de PDF o Excel responde 406

- **Pasos:** como administrador, `GET /api/reportes/ingresos/` con `Accept: application/pdf`.
- **Antes:** 406 en las 24 combinaciones de la prueba: cuatro reportes, tres `Accept` (PDF, Excel y `text/html`), con y sin `?formato=json`.
- **Ahora:** 200 en las 24, en JSON y con el mismo contenido que sin la cabecera.
- **Regresiones:** ninguna. Con siete `Accept` distintos, incluidos uno vacío y uno mal escrito, `xlsx` y `pdf` siguen dando su archivo, y los 400, 401, 403 y 405 siguen en JSON.
- **Prueba:** `qa16`; antes solo probaba un reporte y un `Accept`.

#### QA-18 · Medio · Registrar una orden no protege al equipo de un cambio simultáneo

- **Pasos:** mandar `POST /api/ordenes/` y, con la orden insertada pero sin confirmar, (a) `DELETE /api/equipos/{id}/` o (b) `PATCH /api/equipos/{id}/` con otro cliente.
- **Antes:** (a) 204 y el alta **500**; (b) 201 y 200, con la orden en el equipo del cliente nuevo.
- **Ahora:** en los dos casos el alta responde 201 y la otra petición espera y responde 409.
- **Regresiones:** ninguna. 200 rondas sin pausas, cada una con dos altas y otra petición sobre el mismo equipo: borrarlo, cambiarle el cliente, el color o la serie, o borrar a su cliente. Ningún 500 ni bloqueo mutuo. Si el borrado llega primero, las altas responden 400; si el cambio de cliente llega primero, se permite y las órdenes nacen con el cliente nuevo. El mismo sondeo da 500 con el código anterior.
- **Pruebas:** `qa18` (2).

#### QA-19 · Bajo · El panel rechaza sin registro a quien no tiene acceso y escribe bien su contraseña

- **Pasos:** en `/django-admin/login/`, escribir el usuario de un técnico y su contraseña **correcta**.
- **Antes:** rechazado, pero la bitácora quedaba vacía.
- **Ahora:** rechazado, sin sesión y con el mismo mensaje que una contraseña equivocada. Queda un `login_fallido` con `origen: panel`, el usuario tecleado y la IP. La contraseña no aparece en ningún campo del registro.
- **También se comprobó** con los cuatro roles, una cuenta sin rol, una desactivada y una con `is_staff`, y escribiendo el correo en lugar del usuario: un registro por intento. Si la cuenta ya está bloqueada no se agrega ninguno (duda D).
- **El contador del usuario se reinicia:** es lo esperado (8.6).
- **Prueba:** `qa19`, nueva; con el código anterior falla porque no hay registro.

#### QA-20 · Medio · Un acceso correcto reinicia el contador de fallos de la IP

- **Pasos:** desde una IP, 10 fallos con usuarios distintos, un acceso correcto y otros 10 fallos.
- **Antes:** los 20 fallos daban 401. Con accesos correctos intercalados y simultáneos se llegaron a revisar 54 contraseñas equivocadas antes del bloqueo.
- **Ahora:** el fallo 20 da 429, con motivo `ip` en la bitácora; otra cuenta no entra desde esa IP y sí desde otra.
- **El acceso correcto libera su lugar:** 25 accesos correctos seguidos no bloquean la IP, y después siguen haciendo falta 20 fallos. En el panel, igual con 50 accesos.
- **El contador del usuario sí se reinicia:** 4 fallos, un acceso correcto y otros 4 fallos sin bloqueo.
- **Duración:** un fallo alarga los anteriores a 15 minutos desde el último; un acceso correcto no los alarga.
- **Nunca pasan más de 20:** 25 rondas de 36 hilos con accesos correctos intercalados. Contraseñas equivocadas revisadas antes del bloqueo: 20 en 24 rondas y 19 en una. La prueba simultánea, repetida 30 veces, pasó las 30.
- **Pruebas:** `qa20` (3). La de los 25 accesos correctos es una guarda: también pasa con el código anterior, porque vigila el error que se podía cometer al corregir. Las otras dos fallan con él.

## 6. Revisiones automáticas

Todo se corrió el 12 de diciembre de 2026, con los archivos definitivos de esta suite.

| Revisión | Resultado |
|---|---|
| Suite completa contra PostgreSQL, orden normal, con cobertura | 827 pruebas, 0 fallas, 0 fallas esperadas y 0 éxitos inesperados |
| Suite completa contra PostgreSQL, orden al azar (`--shuffle 20261212`) | 827 pruebas, 0 fallas, 0 fallas esperadas y 0 éxitos inesperados |
| De ellas, suite transversal | 173 pruebas. En la segunda vuelta eran 170 |
| Antes de cambiar las pruebas, el código tal como se recibió | 824 pruebas, 0 fallas y 6 éxitos inesperados: QA-15 (2), QA-16, QA-18 (2) y QA-20 (corrida del orquestador) |
| `ruff check` y `ruff format --check` | Sin errores; 167 archivos con formato, incluidas estas pruebas |
| `pip-audit -r requirements.lock` | Sin fallas conocidas |
| `bandit -r apps -x "*/tests/*"` | 0 altos, 0 medios, 2 bajos, los mismos de antes: un mensaje confundido con contraseña (`cuentas/services.py:49`) y `escape` de XML (`reportes/exportar.py:17`) |
| `makemigrations --check` | Sin cambios pendientes |
| `check` con `dev` y con `test` | Sin problemas |
| Contrato regenerado con `--validate --fail-on-warn` | Idéntico a `openapi.yaml`, sin advertencias, con `dev` y con `test` |
| Búsqueda de 15.4 (`\.estado *=[^=]`) | Ningún resultado fuera de `flujo.py` |

Cobertura (mínimo 80 %):

| Archivo | Cobertura |
|---|---|
| `catalogo/selectors.py`, `catalogo/services.py` | 100 %, 100 % |
| `clientes/selectors.py`, `clientes/services.py` | 100 %, 100 % |
| `cuentas/permisos.py`, `cuentas/selectors.py`, `cuentas/services.py` | 100 %, 100 %, 99 % |
| `ordenes/flujo.py`, `ordenes/selectors.py`, `ordenes/services.py` | 99 %, 100 %, 99 % |
| `reportes/selectors.py`, `reportes/services.py` | 100 %, 98 % |

Se cumplen todos los mínimos de 13.4.

Las dos clases de esta suite que vacían tablas (`test_bloqueo_y_limites.py` y `test_simultaneas.py`) ya usan `serialized_rollback = True`, para no romper las pruebas que corren después.

## 7. Lo que no se pudo probar

- Nginx, Gunicorn y `prod.py`: se escriben en B5. La pasada final no es parte de esta entrega. Ahí hay que comprobar que Nginx sobrescribe `X-Forwarded-For` y que el puerto de Gunicorn no se publica.
- El bloqueo con varios procesos de Gunicorn: se probó con hilos contra PostgreSQL.
- La diferencia de tiempo al pedir la recuperación: no se midió (límite conocido, sección 8).

## 8. Límites conocidos

Aceptados por Cristian; no son defectos.

- **Bloqueo de la IP con accesos simultáneos** (12 de diciembre de 2026). Mientras se revisa, un acceso correcto ocupa un lugar del contador, así que la IP puede bloquearse con 19 fallos en vez de 20. Nunca deja pasar más de 20 (comprobado en QA-20). Con varios accesos correctos en el mismo instante se adelanta más: es la duda J.
- **Codificación que no es de texto con parámetros en la dirección.** `GET /api/ordenes/?q=a` con `Content-Type: application/json; charset=hex` responde 500, porque falla dentro de Django, antes del código del proyecto. Reproducido: `LookupError: 'hex' is not a text encoding`. No expone datos.
- **Enlace «Cambiar contraseña» del encabezado del panel.** Lleva a un 404, a propósito.
- **Tiempo de la recuperación (duda E).** El correo se manda antes de responder, y la diferencia de tiempo podría revelar si la cuenta existe. Se acepta para la revisión local.
- **Tope del costo final (duda G).** El costo final llega a 100,000, pero una cotización puede sumar 300,000. Una cotización de más de 100,000 no es un caso real del taller.

## 9. Dudas

### 9.1 Abiertas

Ninguna impide aprobar.

- **I. Espacios en el filtro `activo` de usuarios.** `?activo=%20true` filtra y `?activo=%20` responde 200 sin filtrar, porque ese filtro quita los espacios antes de revisar. Servicios responde 400 en los dos casos. La decisión dice que otro valor da 400, pero ningún documento habla de los espacios. Además, si `activo` y `orden` no son válidos a la vez, usuarios solo explica `orden` y servicios explica los dos. ¿Se deja así?
- **J. Cuánto se puede adelantar el bloqueo de la IP.** La decisión habla de 19 fallos. Eso ocurre con un acceso correcto en curso; con varios en el mismo instante se adelanta uno por cada uno. Medido deteniendo los accesos a propósito: con 3 en curso se bloquea al fallo 17; con 10, al 10; con 19, al primero. Cada acceso ocupa su lugar solo mientras se revisa la contraseña, y la API limita a 10 por minuto por IP, así que en el taller es muy poco probable. ¿El límite aceptado cubre también estos casos?
- **K. Documentos que todavía dan por abiertos los defectos.** `contratos.md` (5.1, 5.2, 5.3 y 5.5) y el documento técnico (8.3, 8.6, 11.2 y la tabla de la sección 21) describen QA-15, QA-16, QA-18, QA-19 y QA-20 como abiertos, y el técnico también QA-17. El límite de la IP con accesos simultáneos tampoco está en su sección 12. Le toca a quien lleva cada documento.

### 9.2 Resueltas

Todas las decidió **Cristian**.

| | Duda | Decisión |
|---|---|---|
| A | `recuperar/` y `recuperar/confirmar/` no piden token de seguridad sin sesión | No es defecto: son la excepción, porque un formulario trampa no gana nada con ellas. Está en 12 y 15.7 |
| B | Equipo con órdenes que cambia de cliente | 409. Es QA-14 |
| C | Entrar bien con una cuenta propia reinicia el contador de la IP | Un acceso correcto reinicia solo el contador del usuario. Es QA-20. Está en 8.3 |
| D | Los intentos rechazados durante un bloqueo no quedan en la bitácora | No se registran uno por uno. Tampoco el cierre de sesión del panel |
| E | La recuperación manda el correo antes de responder | Límite conocido (sección 8) |
| F | Superusuario con `rol: null` en `auth/me/` | 401; el panel sí lo acepta |
| G | El tope del costo final es menor que el de una cotización | Límite conocido (sección 8) |
| H | El panel rechaza sin registro a quien no tiene acceso y escribe bien su contraseña | Se registra como `login_fallido` con origen `panel`. Es QA-19 |
| — | Texto del mensaje de QA-17 y registro del 500 (12 de diciembre de 2026) | «El texto tiene un carácter que no es válido. Revísalo y escríbelo de nuevo.», también para el carácter nulo. El 500 queda dentro de QA-17 |
| — | Gravedad de QA-18 | Medio. Corregido en la tercera vuelta |
| — | Valores del filtro `activo` (12 de diciembre de 2026) | Acepta `true`, `false`, `1` y `0`; otro valor da 400. El contrato lo sigue declarando booleano |
| — | Mensaje de error de `activo` (12 de diciembre de 2026) | Puede ser distinto en servicios y en usuarios |
| — | Contador de la IP con accesos simultáneos (12 de diciembre de 2026) | La IP puede bloquearse con 19 fallos en vez de 20, nunca con más de 20. Límite conocido (sección 8) |

El documento técnico 1.4.6 ya recoge las decisiones que faltaban en la 1.4.5; se comprobó una por una: la serie por cliente (6.1 y 10), las cuentas sin rol (8.2), los ocho indicadores (11.1), el contador de la IP (8.3), la excepción del token de seguridad (12 y 15.7) y el resumen (21).

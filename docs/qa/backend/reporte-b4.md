# Reporte de QA y seguridad del backend — fase B4

Fecha: 11 de diciembre de 2026, segunda vuelta. Revisión probada: rama `backend-plataforma`, commit `45c5670` (contiene `main`, `a34ae72`), más esta suite, todavía sin commit. Documento técnico 1.4.5. La primera vuelta (10 de diciembre, `e2e245f`) terminó en «no aprobado».

**Actualización del 12 de diciembre de 2026, solo para QA-17.** Se revisó la corrección de QA-17 sobre `c6e4310`, con los cambios todavía sin commit y el documento técnico 1.4.6. El resto de la revisión no se repitió.

## 1. Veredicto

**Aprobado.** Cero defectos críticos y cero altos abiertos. Los 14 defectos anteriores (QA-01 a QA-14) están corregidos y comprobados. QA-17 también lo está, desde el 12 de diciembre. Quedan abiertos 3 medios y 2 bajos, todos del área de funcionalidades.

| Gravedad | Corregidos y comprobados | Abiertos |
|---|---|---|
| Crítico | 1 (QA-14) | 0 |
| Alto | 5 (QA-01 a QA-05) | 0 |
| Medio | 4 (QA-06 a QA-09) | 3 (QA-16, QA-18, QA-20) |
| Bajo | 5 (QA-10 a QA-13 y QA-17) | 2 (QA-15, QA-19) |

Después de la segunda vuelta, Cristian confirmó la gravedad de QA-18 y resolvió las dudas que quedaban (sección 9). De ahí salen QA-19 y QA-20.

## 2. Cómo correr la suite

Dentro de `backend/`, con PostgreSQL encendido:

```bash
DB_NAME=tecnofix_qa .venv/bin/python manage.py test --noinput --settings=config.settings.test              # todo
DB_NAME=tecnofix_qa .venv/bin/python manage.py test tests --noinput --settings=config.settings.test        # suite transversal
DB_NAME=tecnofix_qa .venv/bin/python manage.py test tests -k qa14 --noinput --settings=config.settings.test # un defecto
```

Las pruebas con `qaNN` en el nombre son las del defecto QA-NN. Las de los defectos **abiertos** (6 pruebas; QA-19 no tiene) exigen el comportamiento correcto y llevan la marca `expectedFailure`: la suite termina en verde y cuenta «expected failures=6». Cuando el dueño corrija el defecto, la suite fallará con «unexpected success» para avisar que hay que quitar la marca, y eso le toca a QA.

## 3. Plan

Primero lo que expone datos: permisos y datos ajenos; sesión, formularios trampa, bloqueo y datos colados; errores y contrato; reglas de los datos; flujo completo; revisiones automáticas. En esta vuelta, además: los 14 defectos uno por uno, las decisiones de Cristian posteriores al documento y las regresiones que las correcciones pudieran causar.

`ClienteDeContrato` (`tests/contrato.py`) compara cada respuesta de la suite con `openapi.yaml`, sin aceptar claves que el contrato no menciona, salvo donde se busca a propósito una respuesta de error fuera de él.

## 4. Matriz de cobertura

Evidencia: archivos de `backend/tests/`.

### 4.1 Puntos de la ficha 15.7

La versión 1.4.5 no agregó puntos a esta ficha.

| Punto | Resultado | Evidencia |
|---|---|---|
| Cada permiso × cada rol contra un endpoint real | Cumple: los 31 permisos, en todas las operaciones con permiso, por los 4 roles | `test_permisos.py` |
| Copias de la matriz iguales | Cumple: código, `permisos.md` y 7.2. Falta la del frontend (sección 7) | `test_permisos.py` |
| Datos ajenos: cliente y técnico | Cumple: 404 idéntico al de un folio inexistente, y sin cambios en la base | `test_datos_ajenos.py`, `test_clientes_y_equipos.py` |
| Anónimo → 401 salvo las públicas | Cumple. También es pública `recuperar/confirmar/` (8.2) | `test_sesion_y_formularios.py` |
| Token de seguridad en las escrituras | Cumple en toda escritura con sesión y en el inicio de sesión. `recuperar/` y `recuperar/confirmar/` son la excepción (decisión de Cristian, sección 9) | `test_sesion_y_formularios.py` |
| Bloqueo y límite de peticiones | Cumple, también con intentos simultáneos y en el panel, salvo el contador de la IP, que se reinicia con un acceso correcto (QA-20) | `test_bloqueo_y_limites.py` |
| Datos colados | Cumple | `test_datos_colados.py` |
| Forma de los errores | Cumple en la API. Queda un caso límite: un 500 con peticiones simultáneas (QA-18) | `test_errores.py` |
| Respuestas iguales al contrato | Cumple, salvo QA-15 y QA-16. El contrato regenerado es idéntico | `test_contrato.py` |
| Bitácora: eventos de 8.6 y solo lectura | Cumple: los 14 eventos por la API; los inicios de sesión, fallos y bloqueos del panel; nadie la modifica. Falta un registro en el panel (QA-19) | `test_bitacora_de_seguridad.py`, `test_reglas_de_datos.py` |
| El estado solo cambia por el flujo | Cumple | `test_reglas_de_datos.py`, `test_flujo_completo.py` |
| El folio no se repite | Cumple, con 10 altas simultáneas | `test_simultaneas.py` |
| Lo histórico no se modifica desde el panel | Cumple en los 7 modelos históricos | `test_reglas_de_datos.py` |
| Flujo completo | Cumple: entrega, calificación y garantía; rechazo; sin reparación | `test_flujo_completo.py` |
| `pip-audit` y `bandit` sin altos | Cumple | Sección 6 |

### 4.2 Riesgos de la sección 12

Los cuatro marcados con «nuevo» los agregó la 1.4.5.

| Riesgo | Resultado | Evidencia |
|---|---|---|
| Acceso a datos ajenos | Cumple. Ver QA-18 | `test_datos_ajenos.py`, `test_clientes_y_equipos.py` |
| Asignación masiva | Cumple | `test_datos_colados.py` |
| CSRF | Cumple | `test_sesion_y_formularios.py` |
| Fuerza bruta | Cumple el bloqueo por cuenta y el límite de peticiones. El bloqueo por IP se puede evitar (QA-20) | `test_bloqueo_y_limites.py` |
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
| Falta de rastro | Cumple, salvo QA-19 | `test_bitacora_de_seguridad.py`, `test_reglas_de_datos.py` |
| Configuración de producción | No aplica en B4 | Pasada final en B5 |

### 4.3 Reglas nuevas de la 1.4.5 y decisiones de Cristian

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
| Comando `crear_administrador` | Cumple según las pruebas de su módulo (13). No se corrió a mano en una terminal | `apps/core/tests/test_crear_administrador.py` |

## 5. Defectos

### 5.1 Corregidos y comprobados

Las pruebas `qaNN` en rojo de la primera vuelta pasan ahora. Las de QA-13 y QA-14 son nuevas: se corrieron también contra el código de la primera vuelta (`e2e245f`), en una copia temporal, y ahí fallan.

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
| QA-17 · Un carácter no válido se explica en inglés, y en un campo de opciones da 500 | Bajo | back-arquitecto | El medio carácter y el carácter nulo dan 400 en su campo con el texto que fijó Cristian. El detalle está abajo | `qa17` |

QA-14 es la duda B de la primera vuelta, registrada como crítica por decisión de Cristian.

**QA-17, comprobado el 12 de diciembre de 2026**

- **Pasos:** `POST /api/clientes/` con `"direccion": "Calle \ud800"` (medio carácter, escrito así en el JSON). **Antes:** 400 con «Surrogate characters are not allowed: U+D800.». **Ahora:** 400 `VALIDACION` en `direccion` con «El texto tiene un carácter que no es válido. Revísalo y escríbelo de nuevo.». El texto es decisión de Cristian del 12 de diciembre de 2026 y vale también para el carácter nulo (`\u0000`).
- **El 500 que no estaba en este reporte.** Lo encontró back-arquitecto al corregir: un medio carácter en un campo de opciones respondía 500, porque el mensaje repetía el valor y la respuesta no se podía escribir. Se reprodujo con la versión anterior de `errores.py` en 12 campos: `tipo` de equipo (alta, PUT y PATCH), `categoriaFalla` y `prioridad` de la orden, `categoriaFalla` de la garantía, `metodoPago` al entregar y al devolver, y `rol` y `especialidad` de usuario (alta y PATCH). Ahora los 12 dan 400 con el mismo texto. Queda corregido dentro de QA-17, sin defecto aparte, por decisión de Cristian. La primera búsqueda de QA con valores raros no lo detectó.
- **Cómo se comprobó:** las mismas 3,290 peticiones contra la versión anterior y la corregida, con PostgreSQL: cada campo de cada escritura con JSON, los parámetros de las consultas y el formulario de fotos. La versión anterior da 36 respuestas 500 y la corregida ninguna. Solo cambian 144 respuestas, todas con un carácter no válido. Los demás errores conservan su código y su mensaje. Ningún mensaje sale en inglés.
- **Si el campo falla por otra regla,** sale el mensaje de esa regla (`contratos.md`): por ejemplo, el teléfono pide 10 dígitos. Por lo mismo, un carácter nulo en un campo de opciones responde 400 con «"…" no es una elección válida.», en español, como antes.
- **Pruebas:** `qa17`, ya sin `expectedFailure`, exige ahora el 400 con la forma única y el error en `direccion`; falla con la versión anterior. El 500 lo cubre la prueba del módulo, `apps/core/tests/test_caracteres_no_validos.py`.

### 5.2 Abiertos

#### QA-15 · Bajo · Un filtro `activo` no válido se ignora

- **Dueño:** back-crud, grupo catálogo (`apps/catalogo/filtros.py`) y back-autenticacion (`apps/cuentas/filtros.py`).
- **Pasos:** como administrador, `GET /api/servicios/?activo=x` y `GET /api/usuarios/?activo=x`.
- **Esperado:** 400 `VALIDACION` (`contratos.md` 5.1 y 5.3; decisión de Cristian).
- **Obtenido:** 200 con todos los elementos, como si no hubiera filtro. En usuarios también se ignoran `activo=1` y `activo=0`, que en servicios sí filtran.
- **Pruebas:** `qa15` (2), con `expectedFailure`.

#### QA-16 · Medio · Pedir un reporte en JSON con el `Accept` de PDF o Excel responde 406

- **Dueño:** back-reportes (`apps/reportes/views.py`, `NegociacionDeReporte`).
- **Pasos:** como administrador, `GET /api/reportes/ingresos/` con `Accept: application/pdf`. Igual con `?formato=json`, y con el tipo de Excel o `text/html`.
- **Esperado:** 200 en JSON: «El `formato` lo decide siempre ese parámetro: la cabecera `Accept` del navegador no cambia la respuesta» (11.2 y 20).
- **Obtenido:** 406 `DESCONOCIDO`.
- **Alcance:** un navegador normal manda también `*/*` y no lo nota. La prueba del módulo `test_el_json_sigue_negociando_con_accept` da por bueno el 406: se ajusta con la corrección.
- **Prueba:** `qa16`, con `expectedFailure`.

#### QA-18 · Medio · Registrar una orden no protege al equipo de un cambio simultáneo

- **Dueño:** back-flujo-ordenes (`apps/ordenes/services.py`, `registrar_orden`). El comentario de `actualizar_equipo` en `apps/clientes/services.py` (back-crud) promete una protección que no ocurre.
- **Causa:** la edición y el borrado del equipo bloquean su fila, pero el alta de la orden no. PostgreSQL revisa la llave foránea hasta el final de la transacción, así que la edición no espera ni ve la orden.
- **Pasos:** con un equipo sin órdenes, mandar `POST /api/ordenes/` para ese equipo y, con la orden insertada pero sin confirmar: (a) `DELETE /api/equipos/{id}/`, o (b) `PATCH /api/equipos/{id}/` con otro cliente. La prueba detiene el alta en ese punto para repetirlo siempre.
- **Esperado:** la segunda petición espera a la orden y responde 409.
- **Obtenido:** (a) el equipo se borra (204) y el alta responde **500**; (b) las dos pasan (201 y 200), y la orden queda en el equipo del cliente nuevo.
- **Gravedad:** medio, confirmado por Cristian. En (b) el cliente nuevo ve una orden, por eso se revisó si era crítico. Es medio porque el resultado es el mismo que si el equipo cambia de cliente primero y la orden se registra después, que está permitido. Un cliente no lo puede provocar: hacen falta dos personas del personal actuando sobre el mismo equipo en el mismo instante. No abre un camino nuevo a órdenes que ya existían: con una orden ya guardada siempre responde 409.
- **Pruebas:** `qa18` (2), con `expectedFailure`.

#### QA-19 · Bajo · El panel rechaza sin registro a quien no tiene acceso y escribe bien su contraseña

- **Dueño:** back-autenticacion (`apps/cuentas/panel.py`, `FormularioDeAccesoAlPanel`).
- **Pasos:** en `/django-admin/login/`, escribir el usuario de un técnico y su contraseña **correcta**. Después consultar la bitácora de seguridad.
- **Esperado:** el panel lo rechaza y queda un `login_fallido` con origen `panel` (decisión de Cristian, duda H).
- **Obtenido:** lo rechaza con el mensaje de siempre y sin abrir sesión, pero la bitácora queda vacía. Con la contraseña equivocada sí queda el `login_fallido`.
- **Además:** ese rechazo reinicia el contador del usuario. Reproducido: 4 fallos en el panel, un rechazo con la contraseña correcta y hacen falta otros 5 fallos para bloquear la cuenta. La decisión solo habla del registro. Quien no sabe la contraseña no lo puede aprovechar.
- **Prueba:** ninguna. Se reprodujo con una prueba temporal, que no se guardó. Ninguna prueba existente contradice lo esperado.

#### QA-20 · Medio · Un acceso correcto reinicia el contador de fallos de la IP

- **Dueño:** back-autenticacion (`apps/cuentas/services.py`, `autenticar` y `reiniciar_bloqueo`).
- **Pasos:** desde una misma IP, 10 inicios de sesión fallidos, cada uno con otro usuario; uno correcto con una cuenta propia; y otros 10 fallidos.
- **Esperado:** el fallo número 20 responde 429 y la IP queda bloqueada: un acceso correcto reinicia solo el contador del usuario (decisión de Cristian, duda C; cambia 8.3).
- **Obtenido:** los 20 fallos responden 401. Quien tiene una cuenta puede seguir probando sin llegar nunca al bloqueo por IP.
- **Gravedad:** medio, decidido por Cristian: lo frena el límite de 10 inicios de sesión por minuto, y cada cuenta conserva su bloqueo a los 5 fallos.
- **Cuidado al corregir:** hoy cada intento aparta su lugar en el contador de la IP antes de revisar la contraseña, también el correcto. Si solo se quita el reinicio, 20 accesos correctos desde la computadora del mostrador bloquearían a todos. El acceso correcto debe liberar su propio lugar; la prueba también lo revisa.
- **Prueba:** `qa20`, con `expectedFailure`. Quita el límite por minuto y usa un usuario distinto en cada fallo, para que el 429 solo pueda salir del bloqueo por IP. Sin la marca falla porque el fallo 20 da 401 en vez de 429; con una corrección simulada, pasa.
- **Otras pruebas:** ninguna, ni de esta suite ni de los módulos, da por bueno el reinicio del contador de la IP. Las que entran bien y vuelven a fallar miden solo el contador del usuario.

## 6. Revisiones automáticas

«Última corrida» es la del 12 de diciembre de 2026, con la corrección de QA-17 y su texto final. Lo demás viene de la segunda vuelta y no se repitió: desde entonces solo cambiaron `apps/core/errores.py`, sus pruebas y las de esta suite.

| Revisión | Resultado |
|---|---|
| Suite completa contra PostgreSQL, orden normal (**última corrida**) | 809 pruebas: 803 pasan, 0 fallan y 6 son fallas esperadas: QA-15 (2), QA-16, QA-18 (2) y QA-20 |
| Suite completa, orden al azar (`--shuffle 20261211`), corrida anterior | 801 pruebas, 0 fallas y 6 esperadas |
| Suite completa, orden inverso (`--reverse`), corrida anterior | 801 pruebas, 0 fallas y 6 esperadas |
| De las 809, suite transversal | 170 pruebas: 164 pasan y 6 son fallas esperadas. En la primera vuelta eran 135 |
| Antes de agregar pruebas, el código tal como se recibió | 767 pruebas, 0 fallas |
| `ruff check` y `ruff format --check` (**última corrida**) | Sin errores; 166 archivos con formato, incluidas estas pruebas |
| `pip-audit -r requirements.lock` | Sin fallas conocidas |
| `bandit -r apps -x "*/tests/*"` | 0 altos, 0 medios, 2 bajos, los mismos de antes: un mensaje confundido con contraseña (`cuentas/services.py:49`) y `escape` de XML (`reportes/exportar.py:17`) |
| `makemigrations --check` (**última corrida**) | Sin cambios pendientes |
| `check` con `dev` y con `test` | Sin problemas |
| Contrato regenerado con `--validate --fail-on-warn` (**última corrida**) | Idéntico a `openapi.yaml`, sin advertencias, con `dev` y con `test` |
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

- La copia de la matriz de permisos del frontend: `frontend/` no existe en esta rama.
- Nginx, Gunicorn y `prod.py`: se escriben en B5. La pasada final no es parte de esta entrega. Ahí hay que comprobar que Nginx sobrescribe `X-Forwarded-For` y que el puerto de Gunicorn no se publica.
- El bloqueo con varios procesos de Gunicorn: se probó con hilos contra PostgreSQL.
- La diferencia de tiempo al pedir la recuperación: no se midió (límite conocido, sección 8).

## 8. Límites conocidos

Aceptados por Cristian; no son defectos.

- **Codificación que no es de texto con parámetros en la dirección.** `GET /api/ordenes/?q=a` con `Content-Type: application/json; charset=hex` responde 500, porque falla dentro de Django, antes del código del proyecto. Reproducido: `LookupError: 'hex' is not a text encoding`. No expone datos.
- **Enlace «Cambiar contraseña» del encabezado del panel.** Lleva a un 404, a propósito.

- **Tiempo de la recuperación (duda E).** El correo se manda antes de responder, y la diferencia de tiempo podría revelar si la cuenta existe. Se acepta para la revisión local.
- **Tope del costo final (duda G).** El costo final llega a 100,000, pero una cotización puede sumar 300,000. Una cotización de más de 100,000 no es un caso real del taller.

## 9. Dudas

No queda ninguna abierta. Todas las decidió **Cristian**.

| | Duda | Decisión |
|---|---|---|
| A | `recuperar/` y `recuperar/confirmar/` no piden token de seguridad sin sesión | No es defecto: son la excepción, porque un formulario trampa no gana nada con ellas. Se aclara en 15.7 |
| B | Equipo con órdenes que cambia de cliente | 409. Es QA-14 |
| C | Entrar bien con una cuenta propia reinicia el contador de la IP | Un acceso correcto reinicia solo el contador del usuario. Es QA-20. Cambia 8.3 |
| D | Los intentos rechazados durante un bloqueo no quedan en la bitácora | No se registran uno por uno. Tampoco el cierre de sesión del panel |
| E | La recuperación manda el correo antes de responder | Límite conocido (sección 8) |
| F | Superusuario con `rol: null` en `auth/me/` | 401; el panel sí lo acepta |
| G | El tope del costo final es menor que el de una cotización | Límite conocido (sección 8) |
| H | El panel rechaza sin registro a quien no tiene acceso y escribe bien su contraseña | Se registra como `login_fallido` con origen `panel`. Es QA-19 |
| — | Texto del mensaje de QA-17 y registro del 500 (12 de diciembre de 2026) | «El texto tiene un carácter que no es válido. Revísalo y escríbelo de nuevo.», también para el carácter nulo. El 500 queda dentro de QA-17 |
| — | Gravedad de QA-18 | Medio. Se corrige en la próxima vuelta de funcionalidades, no hasta el paso 7 |

Diferencia entre documentos: 6.1, 8.2, 10, 11.1 y 20 del documento técnico 1.4.5 todavía no recogen las decisiones sobre la serie por cliente, las cuentas sin rol y los ocho indicadores; `contratos.md` sí. Faltan además las aclaraciones de 8.3 (duda C) y 15.7 (duda A).

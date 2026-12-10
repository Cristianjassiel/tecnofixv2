# Bitácora: funcionalidades del backend

Responsable: Bryan. Solo la escribe el orquestador de esta área.

## Sesión del 9 de diciembre de 2026

**Paso:** 3 (fase B3: autenticación, flujo de órdenes, CRUD y reportes). **Estado:** en preparación. Todavía no se lanza ningún agente.

### Puerta
Abierta en main. La comprobé en 0798249, que es igual a origin/main y a `backend-funcionalidades`. B3 pide que estén en main los modelos, las migraciones, las fábricas y `seed_demo` (15.0), y lo están: paso 2 cerrado en la bitácora de plataforma, documento técnico 1.4.4 y archivos de las cuatro fichas (`back-autenticacion`, `back-flujo-ordenes`, `back-crud` y `back-reportes`). La lista de cambios de la 1.4 ya está integrada y no manda sobre el documento. La bitácora del frontend todavía no existe en main.

### Estado del entorno al empezar
- `tecnofix-db-1` y `tecnofix-mailpit-1` corren con Docker en Windows, sanos y solo en 127.0.0.1 (5432, 1025 y 8025). Es la prueba con Docker en Windows que Cristian pidió antes del paso 3. Falta confirmar la conexión desde Django.
- **Bloqueo:** `py -3.13` no encuentra Python 3.13. Solo está instalado 3.14.3, y el documento pide 3.12 o 3.13. Tampoco existen `backend/.venv` ni `backend/.env`.

### Asuntos detectados antes de lanzar (los decide Cristian)
| Asunto | Detalle | Recomendación | Decisión |
| --- | --- | --- | --- |
| ¿Quién regenera `docs/api/openapi.yaml` en B3? | 15.1 y 3 lo dan al arquitecto, pero AGENTS.md y las cuatro fichas piden que quien cambie un endpoint regenere el contrato. Cuatro agentes lo harían en paralelo sobre el mismo archivo | Cada agente lo regenera con el comando oficial (5.6). Sale igual a partir del código, así que manda la última generación, y el orquestador comprueba al final que sea idéntico y sin advertencias | Pendiente: Cristian |
| `core/tests/test_marcadores.py` (del arquitecto) | Exige que `/api/auth/csrf/` responda 501. En cuanto autenticación lo implemente, la suite queda en rojo y la revisión automática también | Que Cristian lance a back-arquitecto para quitar o reducir la prueba, en su rama, antes de fusionar el paso 3 | Pendiente: Cristian |

### Continuación (misma fecha)
- main sigue en 0798249; la puerta del paso 3 sigue abierta.
- Bryan instaló Python 3.13.17 y creó `backend/.venv` y `backend/.env` (con las mismas claves que `.env.example`; los dos están ignorados por git). El bloqueo de Python queda resuelto. Nota: 14.2 nombra la carpeta `venv`; `.venv` también está ignorada, así que no afecta.
- El orquestador instaló las dependencias en `.venv` con el mismo comando de la revisión automática (`pip install -r requirements.lock -r requirements-dev.txt`). No se agregó ninguna dependencia.
- Línea base en main contra PostgreSQL (Docker): `check` sin problemas, `migrate` y `createcachetable` aplicados, **167 pruebas en verde**, `ruff check` y `ruff format --check` limpios, y el contrato regenerado con `--validate --fail-on-warn` sale idéntico a `docs/api/openapi.yaml`. La conexión desde Django queda confirmada.
- Antes de lanzar se consulta a Bryan si Cristian ya decidió los dos asuntos de arriba.

### Decisiones sobre los asuntos (según Bryan)
| Asunto | Decisión | Quién decidió |
| --- | --- | --- |
| Regenerar `openapi.yaml` en B3 | Cada agente lo regenera con el comando oficial de 13.3 (`--validate --fail-on-warn`). Al cierre, el orquestador comprueba que una regeneración limpia salga idéntica y sin advertencias | Cristian (lo transmitió Bryan) |
| `core/tests/test_marcadores.py` | Todavía sin decisión. Se lanza igual: autenticación no toca `core/`, y la falla de `test_endpoint_publico_sin_implementar_responde_501` se anota como conocida. **El paso no se cierra para fusionar** hasta que Cristian decida y back-arquitecto corrija la prueba | Pendiente: Cristian |

### Agentes lanzados (en paralelo, en la misma copia de trabajo, con espacios separados)
- `back-autenticacion` → `apps/cuentas/` y `docs/backend/permisos.md`
- `back-flujo-ordenes` → `apps/ordenes/`
- `back-crud` instancia **clientes** → `apps/clientes/`
- `back-crud` instancia **catálogo** → `apps/catalogo/`
- `back-reportes` → `apps/reportes/`

Instrucción común: `puede()` y `TienePermiso` (en `apps/cuentas/permisos.py`) los publica autenticación en este mismo paso. Los demás programan contra la firma de `contratos.md` 4.2 y 4.3 y no crean ni editan ese archivo. CRUD hace lo mismo con `ordenes_visibles()`, que publica flujo de órdenes.

### Entregas y revisión

#### `back-crud`, grupo clientes: entregado, revisión aprobada
- **Qué construyó:** CRUD de clientes y de equipos con `q`, filtros, orden estable y paginación. Responde 400 por campo en camelCase y 409 al borrar un cliente con equipos o un equipo con órdenes, también ante cambios simultáneos. El historial de órdenes del cliente y del equipo sale de `ordenes_visibles()`. El listado hace 3 consultas, sin importar cuántas filas tenga. Archivos nuevos: `services.py`, `selectors.py`, `filtros.py` y tres archivos de pruebas.
- **Reporte del agente:** 94 pruebas en verde y 100 % de cobertura en `services.py` y `selectors.py`.
- **Revisión del orquestador:** los cinco criterios de 15.5 están cubiertos. Volví a correr `apps.clientes` (94 pruebas) en una base aislada y quedó en verde. `ruff check` y `ruff format --check` están limpios. La prueba de marcadores que exige 401 en `/api/clientes/` sigue en verde.
- **Decisiones propias del agente:**
  - Guarda el correo en minúsculas.
  - Desempata el orden por `id`.
  - El historial va de la orden más reciente a la más antigua.
  - Un cliente inexistente en el alta de equipo responde 400.
  - Un equipo puede cambiar de cliente al editarse.
  - Agregó al contrato el 400 de los listados.

#### `back-crud`, grupo catálogo: entregado, **se le devuelve**
- **Qué construyó:** listado, alta y edición de servicios, con activar y desactivar. No hay DELETE. Los accesorios son de solo lectura. El técnico solo ve los servicios activos (un inactivo le responde 404). `precio_cambiado`, `servicio_activado` y `servicio_desactivado` se registran en la bitácora de seguridad con antes y después.
- **Reporte del agente:** 67 pruebas en verde y 100 % de cobertura en `services.py` y `selectors.py`.
- **Revisión del orquestador:** ruff está limpio. Al volver a correr las pruebas, **3 fallan** (`test_es_de_solo_lectura` y `test_nadie_puede_borrar_un_servicio` con el administrador y con recepción). Esperan 403 y ahora reciben 405, porque autenticación cambió `TienePermiso` mientras corrían en paralelo. Primero hay que saber qué comportamiento es el definitivo según autenticación; después vuelve al agente de catálogo para que ajuste sus pruebas (vuelta 1 de 2).
- **Decisiones propias del agente:**
  - Activar un servicio ya activo responde 200, sin cambios y sin registro.
  - Mensajes de error con las etiquetas de 6.6 del frontend.
  - Un PUT sin `activo` lo deja en `true`.
  - El detalle de auditoría incluye `nombre`.
  - Agregó al contrato el 400 del listado.

#### `back-flujo-ordenes`: entregado, revisión aprobada (con una observación sobre el grep)
- **Qué construyó:** construyó `flujo.py` con `TRANSICIONES`, `cambiar_estado()`, `acciones_permitidas()`, `validar_accion()` y `registrar_orden()`. En `selectors.py` está `ordenes_visibles()`, que publicó primero. Agregó `services.py` (un servicio por acción, en transacción y con `select_for_update`) y `filtros.py`. También completó `serializers.py` y `views.py`. Las evidencias se validan por su contenido con Pillow, y el servidor les pone el nombre.
- **Reporte del agente:** 122 pruebas en verde. Cobertura: `flujo.py` 99 %, `services.py` 99 % y `selectors.py` 100 %. La parte de órdenes del contrato queda idéntica a B1, y las firmas publicadas no cambiaron.
- **Revisión del orquestador:**
  - Los nueve criterios de 15.4 tienen su prueba.
  - Volví a correr `apps.ordenes` en una base aislada: 122 pruebas, OK.
  - `ruff check` y `ruff format --check` limpios en `apps/ordenes`.
- **Grep de 15.4:** el patrón literal no sale vacío. Encuentra 8 líneas en `apps/reportes/tests/`, y todas son comparaciones `orden.estado == ...`. Si se quitan las comparaciones, no queda ninguna asignación fuera de las excepciones. Ninguna coincidencia está en `apps/ordenes`. Ver la duda de la tabla.
- **Decisiones propias del agente:**
  - Valida por acción y no solo por el par de estados (`rechazar` y `marcarSinReparacion` llegan los dos a `rechazado`).
  - El orden de las respuestas es 403 por rol, después 404, 400, 409 y 403 por propiedad.
  - El POST de evidencias se registra como una acción aparte.
  - La URL de la evidencia es relativa.
  - En la garantía, el cargo de diagnóstico es 0.
  - `PersonaSerializer` acepta un usuario o un diccionario.

#### `back-autenticacion`: entregado, revisión aprobada (falta la decisión sobre 403 o 405)
- **Qué construyó:**
  - `permisos.py`: `MATRIZ` (la 7.2, 31 permisos), `puede()`, `TienePermiso`, `permisos_de()` y `permisos_de_rol()`.
  - Sesión con CSRF y bloqueo: por usuario (al 5.º fallo, 15 minutos), por IP (a los 20 fallos) y un límite de 10 inicios de sesión por minuto.
  - Recuperación de contraseña: 204 siempre, 5 solicitudes por hora, y un token usado o alterado responde 400.
  - Gestión de usuarios: el administrador no puede desactivarse a sí mismo (409).
  - `/api/tecnicos/` y `/api/auditoria/`.
  - `docs/backend/permisos.md`, con una prueba que lo compara con el código.
  - Los eventos de 8.6 se registran sin contraseñas ni tokens.
- **Reporte del agente:** 108 pruebas en verde. Cobertura: `permisos.py` 100 % y `services.py` 98 %.
- **Revisión del orquestador:** los siete criterios de 15.3 tienen su prueba. En la suite completa (abajo), `apps.cuentas` queda en verde. ruff está limpio.
- **Decisiones propias del agente:**
  - El 5.º fallo ya responde 429.
  - El contador va por el nombre de usuario aunque se teclee el correo.
  - Los intentos durante el bloqueo no se registran como `login_fallido`.
  - `usuario_editado` guarda solo los campos que cambiaron.
  - Si falla el envío del correo, la recuperación responde 204 igual.
  - La lista de usuarios solo incluye cuentas con rol.
  - Declaró en el contrato el 400 de `GET /api/usuarios/`.
- **Respuesta sobre 403 o 405:** `TienePermiso` responde 401 sin sesión. Si el método no existe en la ruta, responde 405. Si la acción no está en `permisos`, responde 403 (contratos 4.3). Para el 405 se apoya en contratos §2 («los errores del protocolo conservan su código HTTP»), pero reconoce que ningún documento lo pide de forma explícita.

### Revisión conjunta del paso (suite completa en una base aislada, `DB_NAME=tecnofix_orquestador`)
- **510 pruebas y 4 fallas**, todas conocidas:
  - 3 de catálogo, por el 403 o 405;
  - 1 de `test_marcadores` (el 501 de `/api/auth/csrf/`).
- Las 9 fallas de PDF en reportes que vio autenticación durante su corrida ya no aparecen.
- `ruff check .` y `ruff format --check .` limpios en todo el backend (136 archivos).
- El contrato regenerado con `--validate --fail-on-warn` sale con código 0 y es **idéntico** a `docs/api/openapi.yaml`.
- El grep de 15.4 no encuentra ninguna asignación (solo comparaciones `==` en las pruebas de reportes).

### Dudas nuevas de autenticación
| Duda | Respuesta | Quién decidió |
| --- | --- | --- |
| 403 o 405 para un método que la ruta no atiende | Es una pieza publicada (`TienePermiso`, contratos 4.3) | **Pendiente: Cristian**. Según lo que decida, se devuelve a catálogo para que ajuste sus 3 pruebas, o a autenticación para que quite el bloque del 405 |
| ¿El administrador puede quitarse a sí mismo el rol de administrador? Hoy se permite, y el sistema podría quedarse sin administradores | Los documentos solo prohíben que se desactive (8.4 y 15.3) | **Pendiente: Bryan** (si se agrega como regla, consultarlo con Cristian) |
| ¿Los intentos durante un bloqueo se registran como `login_fallido`? | Los documentos no lo resuelven | **Pendiente: Bryan** |

### Estado al terminar esta parte de la sesión
Los cinco agentes entregaron. **El paso 3 no se puede cerrar para fusionar** hasta que Cristian decida:
1. `test_marcadores.py`, que back-arquitecto tiene que corregir;
2. 403 o 405 en `TienePermiso`, para devolver el trabajo a catálogo o a autenticación;
3. `Indicador.valor` nullable;
4. contratos.md 5.3 y el 400 de los listados;
5. el patrón del grep de 15.4;
6. `porCategoria`.

Bryan tiene pendientes las dudas de flujo, reportes y autenticación que están marcadas en las tablas.

**Commits:** los hace Bryan a mano, como dice AGENTS.md. El orquestador no hace commits ni push.

### Decisión de Cristian: 403 o 405 (la transmitió Bryan)
- Un método que no existe en el endpoint, con sesión (por ejemplo, DELETE en servicios o en usuarios), responde **405** en el formato único, con `codigo: "DESCONOCIDO"` y su código HTTP real.
- Sin sesión responde **401**, como antes.
- Una acción que sí tiene ruta y no está en `permisos` sigue respondiendo **403** `SIN_PERMISO`.

**Devoluciones (vuelta 1 de 2):**
- `back-crud`, grupo catálogo: corregir sus 3 pruebas fallidas para que esperen 405, y cubrir la regla.
- `back-autenticacion`: comprobar que `TienePermiso` cumple la regla y cubrirla con pruebas en usuarios.

#### Incidencia: la base de pruebas es compartida
Todos los agentes creaban `test_tecnofix` en el mismo PostgreSQL y se bloqueaban esperando la pregunta de borrar la base. Catálogo la evitó con `DB_NAME=tecnofix_catalogo`. El orquestador pidió a autenticación, flujo de órdenes y reportes que usen `DB_NAME=tecnofix_<agente>` y `--noinput`, sin tocar `config/`. El orquestador revisa con `DB_NAME=tecnofix_orquestador`.

#### Dudas recibidas
| De | Duda | Respuesta | Quién decidió |
| --- | --- | --- | --- |
| clientes | El frontend 7.1 dice «409 si tiene órdenes» y el técnico 10 / contratos 5.2 dicen «si tiene equipos» | Para el backend manda el documento técnico (7.2, nota de `clientes:eliminar`: «409 si tiene equipos registrados»). Hay que avisar al frontend para que corrija su tabla | Orquestador, citando 7.2. El aviso lo da Bryan |
| clientes | El técnico ve todos los equipos | 7.2 le da `equipos:ver` al técnico sin filtro por objeto; es lo esperado | Orquestador, citando 7.2 |
| clientes | Al eliminar un cliente sin equipos que tiene cuenta del portal, el usuario queda huérfano | Los documentos no lo resuelven. Toca a `cuentas` y a una regla común | **Pendiente: Bryan y Cristian** |
| catálogo | contratos.md 5.3 debería registrar el 400 del listado (y quizá el 403 o 405) | Es lo publicado y pertenece al arquitecto | **Pendiente: Cristian** |
| flujo | ¿El administrador cotiza, termina y marca sin reparación? Hoy recibe 403, aunque 7.2 le da el permiso | 9.1 solo pone «(o admin)» en `iniciar-diagnostico`; en las demás pide «ser el técnico asignado». La implementación sigue 9.1. Hay que avisar a QA | Orquestador, citando 9.1 |
| flujo | Fecha estimada de una orden de garantía (el cuerpo no la trae y el modelo la exige): hoy + 5 días, prioridad normal y sin técnico | Los documentos no lo resuelven | **Pendiente: Bryan** |
| flujo | El administrador puede iniciar el diagnóstico sin técnico asignado, y nadie puede cotizar hasta que se asigne uno | 9.1 no lo prohíbe. Se queda así | Orquestador, citando 9.1 (Bryan puede pedir otra cosa) |
| flujo | ¿Se permiten varias garantías de la misma orden original? No se limitó | Los documentos no lo resuelven | **Pendiente: Bryan** |
| flujo | El grep de 15.4 encuentra comparaciones `==` en las pruebas de reportes | El criterio busca asignaciones, y no hay ninguna. Para corregir el patrón del documento (`\.estado *=[^=]`) hay que cambiar el documento técnico | **Pendiente: Cristian** |
| reportes (lo notó catálogo) | `apps/reportes/tests/test_exploracion_temporal.py` imprime en consola y no pasa ruff | Reportes lo borró: era una prueba de exploración | Orquestador |
| reportes | Cambió `Indicador.valor` a `nullable` en el contrato para que un promedio sin datos no se confunda con 0. El ejemplo de 11.1 no muestra `valor: null`, y es una pieza publicada que el frontend ya consume | El orquestador no lo aprueba. **Mientras no lo apruebe Cristian, el paso no se cierra para fusionar.** Si lo rechaza, se devuelve a reportes | **Pendiente: Cristian** (avisar al frontend) |
| reportes | La variación de `ordenesAbiertas` compara contra las abiertas al inicio del periodo (con `seed_demo` y `30d` da 11.0, o sea +1100 %) | Los documentos no fijan la regla (11.1 solo define `variacion` en general) | **Pendiente: Bryan** |
| reportes | Reglas de cálculo que fijó el propio agente: `porDiagnosticar` = recibido + diagnóstico; `ordenesPorEstado` cuenta las recibidas en el periodo; la calificación usa su propia fecha; recepción compara hoy contra ayer; nombres de archivo; técnicos sin movimiento en ceros | Los documentos no las fijan | **Pendiente: Bryan** (revisarlas) |
| reportes | ¿Agregar `porCategoria` a fallas frecuentes? | Sería un cambio del contrato; no se hace sin aprobación | **Pendiente: Cristian** |

#### `back-reportes`: entregado, revisión aprobada en lo técnico; pendiente de que Cristian decida sobre `valor: null`
- **Qué construyó:** el resumen del dashboard por rol (administrador, recepción y técnico) con indicadores, variación, series y actividad reciente, más los cuatro reportes (órdenes por técnico, tiempo promedio, ingresos y fallas frecuentes). Se exportan a Excel con openpyxl y a PDF con ReportLab, sin dependencias nuevas. Todo parte de `ordenes_visibles()`. El Excel neutraliza las fórmulas y el PDF escapa el texto.
- **Reporte del agente:** 39 pruebas en verde. Cobertura: `selectors.py` 100 % y `services.py` 98 %. El número de consultas es fijo (9, 6 y 7 en el resumen) y es el mismo con 4 órdenes que con 44.
- **Revisión del orquestador:**
  - Los seis criterios de 15.6 tienen su prueba.
  - Volví a correr `apps.reportes` en una base aislada: 39 pruebas, OK.
  - `ruff check` y `ruff format --check` limpios.
  - Se borró `test_exploracion_temporal.py`.
- **Observación:** como reportes no muestra nombres de clientes, el escape se probó con nombres de técnicos y con un cliente pasado directo al exportador.

### Resultado de las devoluciones (vuelta 1 de 2)
- **`back-crud`, grupo catálogo:** corrigió las 3 pruebas fallidas para que esperen 405 `DESCONOCIDO` en el formato único, y comprueban que el dato no cambia. Agregó pruebas de 401 sin sesión y de 403 con ruta pero sin permiso. Solo cambió pruebas; ningún endpoint cambió. Resultado: 71 pruebas, OK. **Aprobado.**
- **`back-autenticacion`:** `TienePermiso` ya cumplía la regla, así que no cambió el código. Agregó pruebas para el 405 de PUT y DELETE en usuarios, el 401 sin sesión y una clase de punta a punta para el orden 401 → 405 → 403 → `puede()`. Documentó la regla en `permisos.md`. Resultado: 113 pruebas, OK. **Aprobado.**

### Aprobación de Cristian y vueltas finales (las transmitió Bryan)
Cristian aprobó el paso 3, pero antes de los commits pidió dos vueltas más. Además, decidió:
- `Indicador.valor` nullable: **aprobado** como quedó.
- contratos.md: lo actualiza Cristian en la rama de plataforma. Desde aquí no se toca.

Devoluciones:
- **`back-autenticacion`:** el administrador no puede cambiarse a sí mismo el rol; responde 409 y lleva su prueba.
- **`back-reportes`:** `variacion` debe salir `null` en `ordenesAbiertas` y en `cotizacionesPendientes`, con su prueba.

## Reporte de entrega del paso 3

**Paso y área:** paso 3 (fase B3), funcionalidades del backend.

**Estado:** **aprobado por Cristian** después de las vueltas finales. Los cinco agentes entregaron y pasaron la revisión. La suite completa está en verde. Listo para que Bryan revise y haga los commits en `backend-funcionalidades`.

### Qué construyó cada agente
| Agente | Qué construyó | Revisión |
| --- | --- | --- |
| `back-autenticacion` | Sesión con CSRF; bloqueo por usuario (5 fallos, 15 minutos) y por IP (20 fallos); límite de inicios de sesión; recuperación de contraseña; matriz de permisos 7.2 con `puede()` y `TienePermiso`; `permisos.md` comparado por prueba; gestión de usuarios (el administrador no puede desactivarse ni cambiarse el rol a sí mismo: 409); `/api/tecnicos/` y `/api/auditoria/`; eventos de 8.6 sin contraseñas | Aprobado en 3 entregas: la inicial, la regla 403/405 y el 409 de rol. 116 pruebas |
| `back-flujo-ordenes` | Máquina de estados con `cambiar_estado()` único, `acciones_permitidas()`, `ordenes_visibles()`, alta, cotización, aprobación y rechazo, entrega, devolución, sin reparación, calificación, garantía, evidencias validadas por contenido y bitácora de estados | Aprobado. 122 pruebas |
| `back-crud` clientes | CRUD de clientes y de equipos con búsqueda, filtros, orden y paginación; 400 por campo; 409 al borrar con dependencias; historial de órdenes con `ordenes_visibles()` | Aprobado. 94 pruebas |
| `back-crud` catálogo | Servicios (alta, edición, activar y desactivar, sin borrado) y accesorios (solo lectura); auditoría de precios y de activación con antes y después; 405, 401 y 403 según la regla de Cristian | Aprobado en la vuelta 1. 71 pruebas |
| `back-reportes` | Resumen del dashboard por rol y los 4 reportes, con exportación a Excel (fórmulas neutralizadas) y a PDF (texto escapado); consultas acotadas; evento `reporte_exportado`; `valor` nullable; `variacion: null` en `ordenesAbiertas` y `cotizacionesPendientes` | Aprobado en 2 entregas: la inicial y la de `variacion`. 40 pruebas |

### Vueltas finales pedidas por Cristian
- **Autenticación:** el administrador no puede cambiarse a sí mismo el rol: responde 409 `CONFLICTO` y no cambia nada ni deja un registro `usuario_editado`. Mandar su mismo rol no cuenta como cambio. Tiene 3 pruebas nuevas. El contrato ahora declara el 409 en `PATCH /api/usuarios/{id}/` (regenerado con el comando oficial). Se actualizó `permisos.md`.
- **Reportes:** `ordenesAbiertas` ya no compara contra las abiertas al inicio del periodo y sale con `variacion: null`. `cotizacionesPendientes` ya salía con `null`. Hay una prueba nueva que lo revisa en los 4 periodos, para el administrador y para recepción. El número de consultas no cambió (9, 6 y 7). El contrato tampoco cambió.

### Comprobación final del orquestador (suite completa, PostgreSQL, base aislada `tecnofix_orquestador`)
- **522 pruebas, OK, sin fallas.** La falla conocida de `test_marcadores.py` desapareció, porque el arquitecto ya quitó la prueba del 501 en main (23597bc y 179f452), y esa versión ya está en esta rama.
- **Cobertura (13.4, mínimo 80 %):**

  | Módulo | `services.py` | `selectors.py` | Otro |
  | --- | --- | --- | --- |
  | catálogo | 100 % | 100 % | |
  | clientes | 100 % | 100 % | |
  | cuentas | 98 % | 100 % | `permisos.py` 100 % |
  | órdenes | 99 % | 100 % | `flujo.py` 99 % |
  | reportes | 98 % | 100 % | |

  En total, 99 %.
- `ruff check .` y `ruff format --check .`: limpios (136 archivos).
- El contrato se regenera con `--validate --fail-on-warn` con código 0 y sale **idéntico** a `docs/api/openapi.yaml`.
- El grep de 15.4 no encuentra ninguna asignación del estado fuera de las excepciones (solo comparaciones `==` en las pruebas de reportes).
- Ningún archivo fuera de los espacios de los agentes cambió: ni modelos, ni migraciones, ni `admin.py`, ni `core/`, ni `config/`, ni `contratos.md`.

### Dudas y decisiones
| Duda | Respuesta | Quién decidió |
| --- | --- | --- |
| Quién regenera `openapi.yaml` | Cada agente, con el comando oficial; el orquestador comprueba al final | Cristian |
| `test_marcadores.py` | El arquitecto quitó la prueba del 501 en main | Cristian |
| 403 o 405 para un método que no existe en la ruta | 405 `DESCONOCIDO` con sesión; 401 sin sesión; 403 para una acción con ruta y sin permiso | Cristian |
| `Indicador.valor` nullable | Aprobado como quedó | Cristian |
| ¿El administrador puede cambiarse a sí mismo el rol? | No: 409 | Cristian |
| Variación de `ordenesAbiertas` y `cotizacionesPendientes` | `null` | Cristian |
| contratos.md (el 400 de los listados y los nuevos 409 o 405) | Lo actualiza Cristian en la rama de plataforma; desde aquí no se toca | Cristian |
| Borrar un cliente: «si tiene equipos» o «si tiene órdenes» | Si tiene equipos (técnico 7.2 y 10). El frontend debe corregir su tabla 7.1 | Orquestador, citando 7.2 |
| El técnico ve todos los equipos | Sí, según 7.2 | Orquestador, citando 7.2 |
| El administrador no cotiza, no termina ni marca sin reparación | Así lo dice 9.1 («ser el técnico asignado»). Avisar a QA | Orquestador, citando 9.1 |
| Iniciar diagnóstico sin técnico asignado | 9.1 no lo prohíbe | Orquestador, citando 9.1 |

### Pendientes que quedan abiertos (no bloquean el commit)
- **Cristian:**
  - Actualizar contratos.md en la rama de plataforma: el 400 de los listados (clientes, equipos, servicios y usuarios), el 409 de rol en `PATCH /api/usuarios/{id}/` y la regla del 405.
  - El patrón del grep de 15.4 (`\.estado *=[^=]`).
  - `porCategoria` en fallas frecuentes (opcional).
  - `misAbiertas` del técnico, que sigue comparando contra las abiertas al inicio del periodo.
- **Bryan con Cristian:** qué pasa con la cuenta del portal al eliminar un cliente.
- **Bryan:**
  - Garantía: fecha estimada de hoy + 5 días, prioridad normal y sin técnico; hoy no hay límite de garantías por orden original.
  - Las reglas de cálculo que fijó reportes.
  - Si los intentos durante un bloqueo se registran como `login_fallido`.

### Avisos a otras áreas
- **Frontend:**
  - tabla 7.1: borrar un cliente da 409 si tiene equipos;
  - `valor` puede llegar `null`;
  - `variacion` es `null` en `ordenesAbiertas` y `cotizacionesPendientes`;
  - 405 `DESCONOCIDO` para métodos que no existen;
  - 409 si el administrador intenta cambiarse su propio rol.
- **Plataforma (QA):**
  - el administrador no hace las acciones de técnico de 9.1;
  - los agentes en paralelo deben usar un `DB_NAME` propio para no chocar en `test_tecnofix`.

### Qué revisa Bryan antes del commit
- El código de `backend/apps/{cuentas,ordenes,clientes,catalogo,reportes}/` (sin modelos, migraciones ni `admin.py`) y sus pruebas.
- `docs/backend/permisos.md` y el diff de `docs/api/openapi.yaml`: el 400 de los listados, `Indicador.valor` nullable y el 409 de `PATCH /api/usuarios/{id}/`.
- Esta bitácora.

Los commits los hace Bryan a mano en `backend-funcionalidades`. Después avisa a Cristian para que fusione. El paso 4 no se abre hasta que el paso 3 esté en main.

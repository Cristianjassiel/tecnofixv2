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

## Sesión del 11 de diciembre de 2026: Vuelta de QA B4

**Paso:** 3, devolución de defectos de QA (responsabilidad 6). **Origen:** `docs/qa/backend/reporte-b4.md` (fase B4, veredicto «no aprobado», revisión sobre `e2e245f`).

### Puerta
`backend-funcionalidades` = `origin/main` = `e2e245f`; el paso 3 está en main y QA (paso 4, plataforma) devolvió defectos de esta área. La suite de QA (`backend/tests/`) y `docs/qa/` son de Cristian: están ignoradas en esta copia y no se modifican ni se suben.

### Asignación (la transmitió Bryan con las decisiones de Cristian)
| Defecto | Gravedad | Agente | Decisión |
| --- | --- | --- | --- |
| QA-14 (duda B del reporte): cambiar el cliente de un equipo con órdenes expone las órdenes del anterior | Crítico | `back-crud` clientes | 409 `CONFLICTO` si el equipo tiene órdenes, con mensaje que pida dar de alta un equipo nuevo; sin órdenes se permite. Prueba propia en `apps/clientes/tests/` (Cristian) |
| Borrar un cliente con cuenta del portal | — | `back-crud` clientes | 409 `CONFLICTO` con mensaje que pida desactivar primero la cuenta (Cristian; cierra el pendiente «Bryan con Cristian» del paso 3) |
| QA-02: contador de `_contar_fallo` no atómico | Alto | `back-autenticacion` | Incremento atómico |
| QA-03: el panel no pasa por el bloqueo ni deja eventos; `/django-admin/password_change/` sin rastro | Alto | `back-autenticacion` | El panel usa el mismo bloqueo y registra los eventos de 8.6; cerrar `password_change` (Cristian). Si hay que tocar fuera de las cinco apps, se consulta antes |
| QA-06: fecha 9999-12-31 da 500 | Medio | `back-reportes` | Debe ser 400 |
| QA-09: `Accept` de PDF o Excel da 406 | Medio | `back-reportes` | Debe ser 200 |
| QA-08: paginación repite y salta filas al ordenar | Medio | `back-flujo-ordenes` | Desempate por id o folio |
| QA-11: teléfono con dígitos de otros alfabetos | Bajo | `back-crud` clientes y `back-autenticacion` | Solo dígitos ASCII |
| `test_la_ip_sale_de_x_forwarded_for` | — | `back-autenticacion` | Agregar `@override_settings(CONFIAR_EN_X_FORWARDED_FOR=True)` |

No son de esta área: QA-01, QA-04, QA-07, QA-10 y QA-12 (back-arquitecto; QA-10 ya resuelto en core), QA-05 y QA-13 (back-base-datos).

### Agentes lanzados (en paralelo, una sola vuelta, `DB_NAME` propio cada uno)
- `back-crud` clientes, `back-autenticacion`, `back-reportes`, `back-flujo-ordenes`.

### Incidencia: PostgreSQL del proyecto apagado
Docker Desktop no corre, así que `tecnofix-db-1` y `tecnofix-mailpit-1` están abajo. En los puertos 5432 y 5433 escuchan dos servicios nativos de PostgreSQL de Windows (16 y 18) que rechazan las credenciales del `.env`. Los agentes probaron con SQLite (`DB_ENGINE=sqlite`), y eso **no cuenta para aprobar** (AGENTS.md). Se le pidió a Bryan que levante el compose (y que detenga el servicio nativo que ocupa el 5432). Cuando esté arriba, cada entrega se vuelve a correr en PostgreSQL.

### Entregas (pendientes de correr en PostgreSQL)
- **`back-crud` clientes:** cambió `services.py`, `serializers.py`, `views.py`, dos archivos de pruebas y `openapi.yaml`.
  - QA-14: con `select_for_update` sobre el equipo, responde 409 si tiene órdenes y llega otro cliente. El mismo cliente, o no mandar el campo, no cuenta como cambio.
  - Borrar un cliente con una cuenta del portal **activa** responde 409. El 409 por equipos se revisa antes.
  - QA-11: el teléfono pasa a `^[0-9]{10}$`.
  - En SQLite: 102 pruebas OK, `qa11` OK y ruff limpio.
- **`back-flujo-ordenes`:** en `filtros.py` agregó `OrdenDeOrdenesEstable`, que desempata por `id` en la misma dirección que el primer campo. Sin `orden`, usa `-fecha_recepcion, -folio, -id`. Agregó la clase de pruebas `PruebaDePaginacionEstable`, que también cubre el panel del técnico. En SQLite: 126 pruebas OK. El agente advierte que SQLite no reproduce el salto de filas. El contrato no cambió. Ruff está limpio.

- **`back-reportes`:** cambió `services.py`, `serializers.py`, `views.py`, `test_reportes.py`, `test_exportar.py` y `openapi.yaml`.
  - QA-06: la causa era un `OverflowError` al calcular el día siguiente a 9999-12-31. Ahora una fecha posterior a 9999-12-30 da 400 `VALIDACION` en el campo `desde` o `hasta`, con el mensaje «Escribe una fecha anterior al 31/12/9999.».
  - QA-09: con un `formato` de archivo se salta la negociación de DRF, y el PDF o el Excel salen con 200. Los errores siguen saliendo como JSON. `formato=json` con `Accept: application/pdf` sigue dando 406.
  - En SQLite: 45 pruebas OK, y `qa06` y `qa09` OK. Ruff está limpio en su app.

- **`back-autenticacion`:** cambió `services.py`, `serializers.py` y `tests/test_sesion.py` y `tests/test_usuarios.py`; agregó `panel.py`, `tests/test_bloqueo_simultaneo.py` y `tests/test_panel.py`.
  - QA-02: la caché es `DatabaseCache`, así que `incr` tampoco es atómico. Ahora cada intento aparta un lugar con `cache.add` (decide la llave primaria) **antes** de revisar la contraseña: como máximo se revisan 5 por usuario y 20 por IP. Las pruebas de concurrencia solo corren en PostgreSQL, así que **todavía no se han ejecutado**.
  - QA-03: agregó `services.autenticar()`, que comparten la API y el panel; `FormularioDeAccesoAlPanel`, con el mismo bloqueo y los eventos con `origen: panel`; y `cambio_de_contrasena_cerrado`, que responde 404. **No está conectado**: hace falta que `admin.site` use esas piezas. Propuso tres líneas en `apps/cuentas/admin.py` (de back-base-datos), en `config/urls.py` (del arquitecto) o en `CuentasConfig.ready()` (suyo). No lo hizo, y **espera la decisión de Bryan con Cristian**. En SQLite, `qa03` falla mientras no se conecte (en una simulación fuera del repositorio pasa).
  - QA-11: `re.ASCII`. La prueba de la IP ya tiene `@override_settings`.
  - En SQLite: 127 pruebas OK y 2 omitidas. Ruff está limpio. El contrato no cambió.

### Decisión de Cristian sobre QA-03 (la transmitió Bryan)
**QA-03 dividido. La pieza (`panel.py`) es de back-autenticacion y está entregada. La conexión al panel es de back-base-datos (plataforma) y está pendiente. Decidió Cristian.**
- La conexión va en `backend/apps/cuentas/admin.py` (opción 1). Esta área no toca `admin.py`, `config/urls.py` ni `apps.py`.
- `panel.py` se queda como está. Si cambian sus nombres o sus firmas, se avisa antes a Bryan, porque `admin.py` los va a importar.
- Las pruebas propias de `apps/cuentas` comprueban `panel.py` directamente, sin pasar por `admin.site`.
- Las 3 pruebas `qa03` de `backend/tests/` quedan en rojo, como se espera, y no cuentan como pendiente de esta área.
- QA-05 ya está corregido en `backend-plataforma`; no es de esta área.
- PostgreSQL ya está arriba (`db` y `mailpit` sanos).

### Verificación final en PostgreSQL (en curso)
- **Suite completa** (`DB_NAME=tecnofix_qa`, `check` sin problemas): 684 pruebas, 17 fallas y 2 errores.
  - **Rojas esperadas de esta área:** `qa03` (3).
  - **De otras áreas** (estaban en el reporte B4 y no se corrigen aquí): `qa01` (3), `qa04`, `qa07` (5), `qa10` y `qa12` (back-arquitecto); `qa05` (3, ya corregido en `backend-plataforma`).
  - **Dos errores que no son de QA:**
    - `apps.ordenes.tests.test_modelos.FolioConCreacionesSimultaneasTests` (de back-base-datos, con `serialized_rollback=True`) truena en `setUpClass` con `UniqueViolation` en `django_content_type` (`admin.logentry`).
    - `apps.cuentas.tests.test_auditoria.EventosTests.test_recuperacion_solicitada_y_contrasena_cambiada`: no encuentra el registro `contrasena_cambiada` (`DoesNotExist`).
- **Solo los módulos** (`manage.py test apps`): 549 pruebas, los mismos 2 errores.
- **Cada módulo por separado:** `apps.cuentas` 127 OK; `apps.ordenes` 126 OK. **No fallan solos.**
- **`apps.cuentas` y `apps.ordenes` juntos:** 252 pruebas, se reproduce el error de folios. El de recuperación no aparece, así que depende de otro módulo que corre antes.
- **Diagnóstico probable, sin confirmar:** la clase nueva de esta vuelta `IntentosSimultaneosTests` (`apps/cuentas/tests/test_bloqueo_simultaneo.py`, un `TransactionTestCase` de QA-02) deja estado sin limpiar: las llaves de caché, según su propio comentario, y las tablas que vacía el `TransactionTestCase`. Eso choca con las pruebas que corren después. Antes de esta vuelta, las 522 pruebas de los módulos estaban en verde. Si se confirma, le toca a back-autenticacion.
- **Devolución a `back-autenticacion` (vuelta 1 de 2), por decisión de Bryan:** confirmar la causa de los dos errores y dejar limpias en PostgreSQL sus pruebas de concurrencia. Si la causa está en el código de QA-02, lo corrige; si está en la prueba, la ajusta. No toca las pruebas de base de datos, `backend/tests/` ni `docs/qa/`, y no cambia los nombres ni las firmas de `panel.py`.
- **Resultado de la devolución:** solo cambió dos archivos de pruebas (`test_bloqueo_simultaneo.py` y `test_auditoria.py`). El código de QA-02 no cambió.
  - **Error 1 (folios):** confirmado. `IntentosSimultaneosTests` no tenía `serialized_rollback`. Su vaciado emitía `post_migrate`, que recreaba `django_content_type`, y la restauración serializada de la prueba de folios chocaba con esos datos. Se le agregó `serialized_rollback = True`.
  - **Error 2 (recuperación):** confirmado, y no tenía que ver con QA-02. La fábrica nombra a la usuaria `recepcionista<N>`, con un contador global. En la corrida completa salió N=179, y el validador de parecido de Django rechazó la contraseña nueva (0.706 > 0.7). Ahora la prueba usa datos fijos (`ana`).
  - El agente reportó: `apps.cuentas` 127 OK; `apps.cuentas apps.ordenes` 253 OK; `apps` 550 OK; `qa02` OK. Ruff está limpio.
  - **Avisos para otras áreas (sugeridos por el agente):** las pruebas que validan contraseñas con usuarios de la fábrica tienen el mismo riesgo (back-base-datos podría fijar la fábrica). Además, cualquier `TransactionTestCase` nuevo debe usar `serialized_rollback` para no romper la prueba de folios.
- **Comprobación del orquestador:**
  - `ruff check .`: limpio.
  - `ruff format --check .`: 139 archivos con formato.
  - Contrato: se regeneró con `--validate --fail-on-warn` (código 0, sin advertencias), con la configuración por defecto y con `test`. Sale **idéntico** a `docs/api/openapi.yaml` (solo cambian los finales de línea).
  - **Suite completa** (`DB_NAME=tecnofix_qa`, PostgreSQL, módulos y `backend/tests/`): **685 pruebas, 17 fallas y 0 errores**. Los dos errores desaparecieron.
    - **Rojas esperadas de esta área:** `qa03` (3), hasta que back-base-datos conecte el panel en `admin.py`.
    - **Rojas de otras áreas** (no se corrigen en esta rama): `qa01` (3), `qa04`, `qa07` (5), `qa10` y `qa12` son de back-arquitecto. `qa05` (3) es de back-base-datos y ya está corregido en `backend-plataforma`. La corrección de QA-10 tampoco está en esta rama.
    - **Otras fallas:** ninguna. Los 550 tests de los módulos están en verde. `qa02`, `qa06`, `qa08`, `qa09` y `qa11` ahora pasan.
  - Todos los archivos cambiados están dentro de `apps/{clientes,cuentas,ordenes,reportes}/`, más `docs/api/openapi.yaml` y esta bitácora. No se tocaron modelos, migraciones, `admin.py`, `core/`, `config/`, `backend/tests/`, `docs/qa/` ni `contratos.md`.

### Cierre de la vuelta de QA B4
**Estado:** la vuelta queda cerrada para esta área y lista para que Bryan revise y haga los commits en `backend-funcionalidades`. Después avisa a Cristian.

| Defecto | Resultado |
| --- | --- |
| QA-14 (cambiar el cliente de un equipo con órdenes) | Corregido: 409 `CONFLICTO`. Con sus pruebas en `apps/clientes/tests/` |
| Borrar un cliente con cuenta del portal | Corregido: 409 si la cuenta está activa |
| QA-02 | Corregido. `qa02` pasa |
| QA-03 | Dividido. La pieza (`panel.py`) está entregada y probada; la conexión queda pendiente de back-base-datos |
| QA-06 / QA-09 | Corregidos. `qa06` y `qa09` pasan |
| QA-08 | Corregido. `qa08` pasa |
| QA-11 | Corregido en clientes y en cuentas. `qa11` pasa |
| `test_la_ip_sale_de_x_forwarded_for` | Ajustada. Pasa |

**Pendientes que quedan abiertos:**
- **Plataforma (Cristian):**
  - conectar `panel.py` en `apps/cuentas/admin.py` (QA-03);
  - el cambio de contraseña desde la ficha de un usuario en el panel, que no deja rastro;
  - las dos recomendaciones de pruebas: el nombre de la fábrica y `serialized_rollback`.
- **Bryan con Cristian:**
  - si solo una cuenta activa impide borrar un cliente;
  - el número de serie único cuando un equipo cambia de dueño;
  - la duda F (`rol: null`).
- **Bryan:**
  - si el cierre de sesión del panel se registra;
  - si los intentos rechazados por bloqueo o por falta de lugar se registran (duda D);
  - la redacción del mensaje de la fecha límite de reportes.

### Respuestas de Cristian a los pendientes de la vuelta B4 (las transmitió Bryan)
Numeración del grupo «Decide Cristian» del reporte final:

| # | Asunto | Estado | Quién decidió |
| --- | --- | --- | --- |
| 1 | Conectar `panel.py` en `apps/cuentas/admin.py` (QA-03) | Decidido: lo conecta back-base-datos en plataforma | Cristian |
| 2 | Cambio de contraseña desde la ficha de un usuario en el panel | **Cerrado** | Cristian |
| 3 | Solo una cuenta del portal activa impide borrar un cliente | Decidido: no se pidió ningún cambio, así que se queda como está | Cristian |
| 4 | Número de serie | Decidido: es único **por cliente**. La restricción `(cliente, numero_serie)` y su migración las hace back-base-datos en plataforma. Aquí solo cambian la validación y su mensaje | Cristian |
| 5 | Duda F (`rol: null`) | Decidido: el login de la API rechaza las cuentas que no tienen exactamente un rol, con 401 `CREDENCIALES_INVALIDAS`. Va en la vista o el flujo del login, no en `services.autenticar()`. `/api/auth/me/` sin rol responde 401 `SESION_EXPIRADA` | Cristian |
| — | `misAbiertas` | Decidido: `variacion` es `null` en todo indicador que cuente existencias del momento. No se agrega `porCategoria` | Cristian |

### Vuelta corta (agentes lanzados en paralelo)
- `back-crud` clientes: serie única por cliente (`_revisar_serie_libre`, mensaje y `help_text`).
- `back-autenticacion`: duda F.
- `back-reportes`: `variacion: null` en los indicadores que cuentan existencias.

#### Entregas de la vuelta corta
- **`back-reportes`:** entregado.
  - Solo `misAbiertas` cambió a `null`: los otros 7 indicadores de existencias ya salían así.
  - Con variación quedan `ingresos`, `tiempoPromedio`, `calificacionPromedio`, `recibidasHoy`, `cobradoHoy` y `terminadasEnPeriodo`. Los 14 indicadores están clasificados, sin dudosos.
  - Quitó `contar_abiertas_en` de `selectors.py`.
  - La descripción de `variacion` en el contrato cambió (solo el texto) y se regeneró `openapi.yaml`.
  - Agregó pruebas en los 4 periodos, con el administrador, recepción y dos técnicos.
  - El número de consultas sigue igual (9, 6 y 7).
  - En PostgreSQL: 47 pruebas, OK. Ruff está limpio.
- **`back-crud` clientes:** entregado.
  - `_revisar_serie_libre(numero_serie, *, cliente, excepto=None)` busca solo entre los equipos de ese cliente. En la edición revisa contra el cliente con el que queda el equipo, y el 409 de QA-14 se sigue revisando antes.
  - Mensaje: «Este cliente ya tiene un equipo con ese número de serie.». `help_text`: «Único por cliente: un cliente no repite número de serie entre sus equipos. Se guarda en mayúsculas.».
  - Agregó `validators = ()` en `EquipoEscrituraSerializer.Meta`, para que el validador automático de DRF no saque un error general cuando entre la restricción `(cliente, numero_serie)`. Así el error sigue en `numeroSerie`.
  - Renombró y ajustó dos pruebas suyas que suponían una serie global. **No** agregó la prueba «otro cliente da 201». Comprobó que, mientras la restricción siga siendo global, sale 400 y no 500.
  - En PostgreSQL: 106 pruebas, OK. Ruff está limpio. Contrato regenerado.
  - **Aviso para plataforma:** ver más abajo.
- **`back-autenticacion` (duda F):** entregado.
  - El rechazo va en `services.iniciar_sesion()`, que solo usa la vista del login, con `tiene_un_solo_rol()`.
  - `autenticar()` recibe un parámetro opcional nuevo, solo por nombre: `cuenta_admitida=None`. Es compatible con `panel.py`, que no lo pasa. Así, una cuenta sin rol sigue el mismo camino que una contraseña incorrecta: `login_fallido`, el contador, `cuenta_bloqueada` y el 401 con el mismo cuerpo. El contador no se reinicia.
  - `me/` usa `SesionConRol` y responde 401 `SESION_EXPIRADA`. `logout/` acepta cualquier sesión.
  - `permisos.md` está actualizado. El contrato solo cambió en texto.
  - `test_cuentas_sin_rol.py` tiene 9 pruebas: incluye la de dos roles, el bloqueo al quinto intento y el superusuario que entra al panel.
  - En PostgreSQL: 136 pruebas, OK. Ruff está limpio.
  - **Dudas que deja abiertas:**
    - ¿Se cierra la sesión sin rol cuando `me/` responde 401?
    - Los demás endpoints responden 403 a una sesión sin rol, y esa sesión solo se abre por el panel.
    - Un rol más otro grupo que no es de rol se rechaza, porque `rol_de` exige exactamente un grupo.
- **Comprobación del orquestador:** `ruff check` está limpio y `ruff format --check` pasa en 140 archivos. El contrato se regeneró con `--validate --fail-on-warn` (código 0) y sale **idéntico** a `openapi.yaml`.
  - **Suite completa** (`DB_NAME=tecnofix_qa`, PostgreSQL, módulos y `backend/tests/`): **700 pruebas: 683 pasan, 17 fallan y 0 errores**.
    - **Rojas esperadas de esta área:** `qa03` (3).
    - **Rojas de otras áreas:** de back-arquitecto, `qa01` (3), `qa04`, `qa07` (5), `qa10` y `qa12`; de back-base-datos, `qa05` (3).
    - **Otras fallas:** ninguna.
  - Los cambios están dentro de `apps/{clientes,cuentas,reportes}/`, más `openapi.yaml`, `permisos.md` y esta bitácora. La rama estaba al día con `origin/backend-funcionalidades`: la vuelta anterior ya tenía commit.
  - **Vuelta corta cerrada**, lista para que Bryan revise y haga el commit.

### Decisiones de Cristian sobre las dudas de autenticación (las transmitió Bryan)
| Duda | Decisión | ¿El código ya lo cumple? |
| --- | --- | --- |
| ¿Se cierra la sesión sin rol cuando `me/` responde 401? | `me/` con una sesión sin rol responde 401 `SESION_EXPIRADA` y **no** cierra la sesión | Sí. `SesionConRol.has_permission` (`permisos.py`) solo lanza `NotAuthenticated`, que `core/errores.py` convierte en 401 `SESION_EXPIRADA`. No llama `logout()`, que solo usa `cerrar_sesion()`. No hubo que cambiar código |
| ¿Qué responden los demás endpoints a una sesión sin rol? | 403 `SIN_PERMISO` | Sí. `TienePermiso` deja pasar la sesión autenticada, `puede()` devuelve `False` porque `rol_de()` es `None`, y DRF responde 403 `SIN_PERMISO` |
| ¿Se rechaza un rol más otro grupo que no es de rol? | Se rechaza (6.1) | Sí. `rol_de()` (`models.py`) devuelve `None` si la cuenta no tiene exactamente un grupo, así que el login da 401 y `me/` da 401 |

Revisé las tres por lectura del código, sin cambiarlo. Las pruebas de `test_cuentas_sin_rol.py` cubren el 401 de `me/`. No cubren de forma explícita que la sesión siga abierta, el 403 de otros endpoints ni el caso de un rol más otro grupo. Se puede pedir esa cobertura en una vuelta futura.

### Pendiente para después de la segunda vuelta de QA (no se hace todavía)
| Defecto | Esperado | Dueños | Estado |
| --- | --- | --- | --- |
| `?activo=x` (un valor no válido) en los listados de servicios y de usuarios responde 200 | 400 con el formato único, como dice el contrato | `back-crud` catálogo (servicios) y `back-autenticacion` (usuarios) | **Pendiente.** Se lanza después de la segunda vuelta de QA. Lo pidió Bryan |
- **Aviso para plataforma (serie):** `apps/clientes/tests/test_modelos.py::test_el_numero_de_serie_es_unico` (de back-base-datos) supone una serie global, así que fallará cuando cambie la restricción. Mientras tanto, el mensaje «Este cliente ya tiene…» no es exacto si la serie la tiene otro cliente.

### Dudas nuevas
| De | Duda | Respuesta | Quién decidió |
| --- | --- | --- | --- |
| autenticación | Dónde conectar el panel (QA-03): `admin.py`, `config/urls.py` o `CuentasConfig.ready()` | En `apps/cuentas/admin.py`, y la conexión la hace back-base-datos | Cristian |
| autenticación | `/django-admin/cuentas/usuario/<id>/password/` cambia la contraseña de otro usuario sin dejar rastro | Le toca a `admin.py` (back-base-datos), igual que QA-05 | **Pendiente: Cristian** (avisar a plataforma) |
| autenticación | ¿El cierre de sesión del panel se registra en la bitácora? | Los documentos no lo resuelven | **Pendiente: Bryan** |
| autenticación | Duda F: un superusuario sin rol recibe `rol: null` | Los documentos no lo resuelven | **Pendiente: Bryan con Cristian** |
| autenticación | Los intentos rechazados por falta de lugar no se registran, igual que en la duda D | Va junto con la duda D | **Pendiente: Bryan** |
| reportes | Redacción del mensaje de la fecha límite, que los documentos no fijan | Se queda como propuso el agente, salvo que Bryan pida otra | Agente; **Bryan** puede cambiarla |
| clientes | Solo una cuenta **activa** impide borrar al cliente; si está desactivada, se borra el cliente y el usuario se conserva (6.3), con rol de cliente y sin cliente detrás | Decisión del agente | **Pendiente: Bryan con Cristian** |
| clientes | El número de serie es único: si un equipo con órdenes cambia de dueño, dar de alta un equipo nuevo con la misma serie responde 400 | Los documentos no lo resuelven | **Pendiente: Bryan con Cristian** |

## Sesión del 12 de diciembre de 2026: Vuelta de QA B4 (segunda)

**Paso:** 3, nueva vuelta por los defectos abiertos del reporte de QA B4 (aprobado). La pidió Bryan.

### Puerta
QA B4 está aprobada y en main (`50265b7`). La rama `backend-funcionalidades` incluye `origin/main` (`e9fc19d`, documento técnico 1.4.6). Los defectos abiertos de esta área están en el reporte (5.2) y en el documento técnico (8.3, 8.6, 11.2 y la tabla de defectos abiertos).

**Incidencia del entorno:** en la copia de trabajo faltan `backend/tests/` y `docs/qa/` (están en `HEAD`, pero borrados del disco y excluidos en `.git/info/exclude`). Leí el reporte desde `HEAD` con `git show`. Para correr la suite completa hacen falta en disco: se consulta a Bryan.

### Asignación
| Defecto | Gravedad | Agente | Archivo | Referencia |
| --- | --- | --- | --- | --- |
| QA-18 | Medio | `back-flujo-ordenes` | `apps/ordenes/services.py` (`registrar_orden`) | Reporte 5.2 |
| QA-20 | Medio | `back-autenticacion` | `apps/cuentas/services.py` | 8.3 |
| QA-16 | Medio | `back-reportes` | `apps/reportes/views.py` | 11.2 |
| QA-15 | Bajo | `back-crud` catálogo y `back-autenticacion` | `apps/catalogo/filtros.py`, `apps/cuentas/filtros.py` | contratos.md 5.1 y 5.3 |
| QA-19 | Bajo | `back-autenticacion` | `apps/cuentas/panel.py` | 8.6 |

Las pruebas `qa15`, `qa16`, `qa18` y `qa20` de `backend/tests/` llevan `expectedFailure`. Al corregir saldrán como «unexpected success». No se tocan: Cristian quita las marcas en la fusión.

### Dudas y decisiones
| De | Duda | Respuesta | Quién decidió |
| --- | --- | --- | --- |
| Orquestador | QA-15: ¿qué valores de `activo` son válidos? El contrato solo dice `type: boolean` | `true`, `false`, `1` y `0`, en servicios y en usuarios. Cualquier otro (también `True` o `FALSE`) da 400 | Bryan |
| Orquestador | ¿Se restauran `backend/tests/` y `docs/qa/` en el disco para correr la suite completa? | Sí, con `git restore` a la versión de `HEAD`, sin cambiar su contenido | Bryan |
| autenticación | QA-15: el contrato sigue con `activo` como `boolean`, y un booleano de OpenAPI no anuncia `1` ni `0`. Para anunciarlos habría que pasarlo a texto con `enum` | No se cambia: sería tocar lo publicado | **Pendiente: Bryan con Cristian** (si se cambia, hay que avisar al frontend) |
| autenticación | QA-20: una contraseña correcta rechazada por el panel no cuenta como fallo de la IP, ni ocupa lugar | Coincide con 8.3 y 8.6 (el panel usa `autenticar()`) | Orquestador, citando 8.3 y 8.6 |
| autenticación | QA-20: con intentos simultáneos, la IP puede bloquearse con 19 fallos reales si un acceso correcto aún tiene su lugar apartado | Nunca deja pasar más de 20. Se acepta | Agente; **Bryan** puede pedir otra cosa |

### Entregas y revisión
- **`back-flujo-ordenes` (QA-18): aprobado.**
  - `registrar_orden` bloquea el equipo con `select_for_update` antes de crear la orden. Si el equipo ya no existe, responde 400 en `errores.equipo` (antes daba 500).
  - Prueba nueva: `apps/ordenes/tests/test_alta_simultanea.py`, 3 pruebas con hilos que comprueban la espera en `pg_stat_activity`, con `serialized_rollback`. Sin el arreglo fallan las tres.
  - Resultado: 129 pruebas, OK.
- **`back-autenticacion`: aprobado.**
  - **QA-20:** `reiniciar_bloqueo` ya no toca la IP. El acceso correcto libera su propio lugar (`_liberar_intento_de_la_ip`), y los fallos anteriores solo se alargan cuando el intento ya fue un fallo. 3 pruebas nuevas en `test_sesion.py`: el fallo 20 da 429 aunque haya un acceso correcto en medio; 25 accesos correctos no bloquean la IP; el contador del usuario sí se reinicia.
  - **QA-19:** en `panel.py`, quien no tiene acceso al panel y escribe su contraseña correcta queda como `login_fallido` con `origen: panel`, sin la contraseña. Los nombres y las firmas públicas no cambiaron. 2 pruebas nuevas en `test_panel.py`.
  - **QA-15 (usuarios):** `filtros.py` cambió a un `CharFilter` con su método. El mensaje es «Elige un estado válido: activos (true o 1) o inactivos (false o 0).». La descripción del parámetro cambió (solo el texto del contrato). 2 pruebas nuevas.
  - Resultado: 154 pruebas, OK.
- **`back-crud` catálogo (QA-15): aprobado.** `FiltroActivo` usa un campo propio con un widget de texto. El error sale por el FilterSet, igual que `tipoEquipo`, con el mensaje «Activo debe ser verdadero o falso.». El técnico sigue viendo solo los activos. 3 pruebas nuevas y 2 líneas más en una existente. Resultado: 74 pruebas, OK.
- **`back-reportes` (QA-16): aprobado.** `NegociacionDeReporte` ya nunca negocia con `Accept`: el formato lo decide solo `formato`. Reemplazó la prueba que daba por bueno el 406 y agregó pruebas de los 4 reportes con 4 `Accept` distintos, con y sin `formato=json`. Los errores siguen en JSON. Resultado: 49 pruebas, OK.
- **Observación:** los mensajes del 400 de `activo` no son iguales en servicios y en usuarios. Los dos están en español. Unificarlos queda para Bryan, si lo quiere.

### Verificación final del orquestador
- **Suite completa** (PostgreSQL, `DB_NAME=tecnofix_qa`, módulos y `backend/tests/`): **817 pruebas, 0 fallas y 0 errores.** El resultado es «FAILED» solo por los éxitos inesperados.
  - **Éxitos inesperados (6), todos esperados:** `qa15` (2), `qa16`, `qa18` (2) y `qa20`. Confirman los arreglos. Las marcas `expectedFailure` las quita Cristian en la fusión.
  - **Falla esperada de otra área (1):** `qa17`, de back-arquitecto (`core/errores.py`).
  - **Otras fallas:** ninguna.
- `ruff check` está limpio y `ruff format --check` pasa en 149 archivos.
- El contrato se regeneró con `--validate --fail-on-warn` (código 0) y sale **idéntico** a `openapi.yaml`. Solo cambió el texto del parámetro `activo` de usuarios.
- Los cambios quedaron dentro de `apps/{catalogo,cuentas,ordenes,reportes}/`, `openapi.yaml` y esta bitácora. `backend/tests/` y `docs/qa/` se restauraron sin cambios.

### Cierre
**Vuelta cerrada.** Bryan revisa y hace el commit en `backend-funcionalidades`, la sube y avisa a Cristian para que quite las marcas `expectedFailure` y fusione. QA-19 no tiene prueba en la suite de QA: tiene las suyas en `apps/cuentas/tests/test_panel.py`. El documento técnico (8.3, 8.6, 11.2 y la tabla de defectos) todavía marca QA-15, 16, 18, 19 y 20 como abiertos: le toca a quien lleva el documento.

## Sesión del 14 de diciembre de 2026: QA-21 y QA-24 de la pasada final

**Sesión ejecutada por Cristian, como encargado, no por Bryan.** Por tiempos se corrigen ya los defectos abiertos de esta área en la pasada final (`docs/qa/backend/reporte-b5.md`). Rama `qa-21-24`, desde main.

### Puerta
Abierta. main y `origin/main` están en `881ce87`, con el paso 7 fusionado, y la rama sale de ahí sin cambios. No se abre ningún paso nuevo: es una vuelta de corrección. La base de datos de desarrollo está sana.

### Asignación
| Defecto | Gravedad | Agente | Esperado |
| --- | --- | --- | --- |
| QA-21 | Medio, confirmado por **Cristian** | `back-autenticacion` | Contar y decidir es atómico en los límites `login` (10 por minuto) y `recuperar` (5 por hora) |
| QA-24 | Bajo | `back-flujo-ordenes` | «El archivo enviado está vacío.» |

Después, `back-qa-seguridad` comprueba los dos. Es del área de plataforma: se lanza desde esta sesión porque **Cristian** lo pidió de forma expresa.

### Decisiones
| Asunto | Decisión | Quién decidió |
| --- | --- | --- |
| QA-21 | Sin dependencias ni contenedores nuevos (nada de Redis). Debe servir con PostgreSQL y con el plan B en SQLite. El agente elige el mecanismo; una opción válida es una transacción con `pg_advisory_xact_lock` por clave | Cristian |
| `DEFAULT_THROTTLE_CLASSES` en `config/settings/base.py` | Autorizado el cambio de una línea, por `back-arquitecto`, solo si hace falta | Cristian |
| Prueba de QA-21 | Peticiones simultáneas con hilos contra PostgreSQL, que falle sin el arreglo | Cristian |
| Alcance de QA-21 | Los límites `login` y `recuperar`, que son los del defecto. Los generales (`anon` y `user`) tienen la misma carrera: el agente dice en su reporte si conviene tocarlos, sin hacerlo por su cuenta | Orquestador, por lo que dice el reporte de QA |
| Entorno | No se borra ningún volumen ni se toca el frontend | Cristian |

### Agentes lanzados
1. `back-autenticacion` (QA-21) y `back-flujo-ordenes` (QA-24), en paralelo, cada uno con su propia base de pruebas.

### Entregas y revisión
- **`back-flujo-ordenes` (QA-24): aceptado.** El campo `imagen` de las evidencias lleva su propio mensaje para el archivo vacío. Es el único campo de archivo de la API. Prueba nueva por el endpoint, que según el agente falla sin el arreglo. Reporta 130 pruebas de `apps.ordenes` sin fallas, Ruff limpio y contrato idéntico. Leí las diferencias: solo tocó `serializers.py` y su prueba. Sin dudas.
- **`back-autenticacion` (QA-21): aceptado.** Clase propia `LimiteDeAlcanceExacto` (`apps/cuentas/limites.py`), que usan `login` y `recuperar`: la cuenta de DRF corre dentro de una transacción corta. En PostgreSQL, con `pg_advisory_xact_lock` por clave; en SQLite, la transacción empieza con una escritura para que las demás esperen, porque sin ningún turno el defecto seguía. No hizo falta cambiar `config/`, así que `back-arquitecto` no se lanzó.
  - Según el agente, sin el arreglo pasan 30 de 30 accesos y 20 de 20 recuperaciones en 10 corridas; con él, siempre 10 y 5 en 20 corridas. En SQLite, sin errores 500.
  - 3 pruebas nuevas en `test_limites_simultaneos.py`. Leí el código y las pruebas: el candado dura hasta el commit y se suelta antes de revisar la contraseña.
- **Comprobación del orquestador con las dos entregas:** suite completa contra PostgreSQL, **832 pruebas, 0 fallas**. `ruff check` y `ruff format --check` limpios. Contrato regenerado con `--validate --fail-on-warn`, idéntico a `openapi.yaml`.

### Dudas
| De | Duda | Respuesta | Quién decidió |
| --- | --- | --- | --- |
| autenticación | En SQLite (plan B), de los accesos correctos que llegan en el mismo instante, algunos reciben 429 por el contador de 8.3. Ya pasaba antes de QA-21. Causa probable: `cache.add` devuelve falso si la base está ocupada. No queda ningún bloqueo guardado | Sin corregir por ahora | **Pendiente: Cristian** |
| autenticación | Los límites generales `anon` y `user` tienen la misma carrera | El agente recomienda no tocarlos: no protegen contraseñas ni correos, y habría un candado en casi todas las peticiones. Quedan igual | **Pendiente de confirmar: Cristian** |
| autenticación | Si la petición ya trae sesión, `login` y `recuperar` cuentan por usuario y no por IP, como hace DRF. 8.3 dice «por IP». Ya era así | Sin cambiar. QA lo comprueba | **Pendiente: Cristian** |
| autenticación | Con más de 10,000 entradas en la caché, dos limpiezas simultáneas podrían bloquearse entre sí y dar un 500 aislado. Es un análisis, no se probó | Se anota | **Pendiente: Cristian** |

### Agentes lanzados (segundo tiempo)
2. `back-qa-seguridad`: comprueba QA-21 y QA-24 y actualiza `reporte-b5.md`.

### Comprobación de `back-qa-seguridad`
**Entrega aceptada. Veredicto: aprobado**, sin defectos críticos ni altos. Actualizó `docs/qa/backend/reporte-b5.md`; leí las diferencias y cumplen lo pedido. No repetí sus pruebas contra el 8080.

| Defecto | Estado final | Evidencia de QA |
| --- | --- | --- |
| QA-21 (medio, confirmado por Cristian) | **Corregido y comprobado** | En el 8080 recién construido, con 15 y 30 accesos a la vez pasan 10 (antes 15 y 21); con 20 recuperaciones a la vez pasan 5 (antes 8). Sin errores 500 ni candados colgados. El bloqueo de 5 por usuario y 20 por IP sigue exacto |
| QA-22 y QA-23 (bajos) | **Cerrados por la guía**; el comportamiento no cambió | Comprobados en el 8080, incluido quitar el bloqueo por IP, que faltaba |
| QA-24 (bajo) | **Corregido y comprobado** | 0 bytes: 400 con el mensaje exacto. Una foto válida entra |
| **QA-25 (medio, por confirmar), nuevo** | **Abierto, sin corregir.** Dueño: `back-autenticacion` | Con sesión iniciada, `login` y `recuperar` cuentan por usuario y no por IP, como pide 8.3 para `login`. Ya era así antes. Con 10 cuentas, 110 accesos en 16 segundos desde una IP. No permite probar más contraseñas |

- Suite completa de QA contra PostgreSQL: 832 pruebas, 0 fallas. Las pruebas simultáneas de QA-21 y la de QA-24 fallan sin el arreglo.
- QA usó una copia del repositorio y el puerto 18025 para su bandeja, para no detener el Mailpit de desarrollo.

### Pendiente
| Asunto | Quién decide |
| --- | --- |
| QA-25: ¿se queda en medio? Si fuera alto, el veredicto pasa a no aprobado | **Cristian** |
| QA-25: ¿se corrige el código (contar siempre por IP) o se ajusta 8.3? Hay que definir también `recuperar`: los documentos solo dicen «5 por hora» | **Cristian** |
| SQLite (plan B): 429 a algunos accesos correctos simultáneos. QA no probó el plan B | **Cristian** |
| Dejar igual los límites generales `anon` y `user`, y el caso de más de 10,000 entradas en la caché | **Cristian** |

### Cierre
**Vuelta cerrada: QA-21 y QA-24 corregidos y comprobados.** Falta la revisión de Cristian, su commit en `qa-21-24` y la fusión en main; Bryan debe enterarse de esta sesión. No se borró ningún volumen ni se tocó el frontend. `tecnofix-qa` quedó apagado; la base y el Mailpit de desarrollo, sanos. Sin commits ni push.

### Continuación: decisiones de Cristian y QA-25 (misma sesión, ejecutada por Cristian)
| Asunto | Decisión de **Cristian** |
| --- | --- |
| QA-25 | Se corrige ya. `login` y `recuperar` cuentan siempre por IP, con o sin sesión; `recuperar`, 5 por hora por IP. Lo hace `back-autenticacion` en `LimiteDeAlcanceExacto`, con una prueba que falle sin el arreglo |
| Verificación de QA-25 | Suite completa contra PostgreSQL, Ruff y contrato. No se reconstruye el 8080. `back-qa-seguridad` actualiza `reporte-b5.md` |
| 429 de más en SQLite | Límite conocido del plan B. `back-despliegue` lo anota en una línea de `deploy/README.md`; lo lanza esta sesión porque Cristian lo pidió |
| Límites generales `anon` y `user` | Se quedan igual |
| Más de 10,000 entradas en la caché | **Límite conocido:** dos limpiezas simultáneas podrían bloquearse entre sí y dar un 500 aislado. Es un análisis, no se probó |

Con esto quedan resueltas todas las dudas marcadas «Pendiente: Cristian» de esta sesión.

**Agentes lanzados:** `back-autenticacion` (QA-25) y `back-despliegue` (guía), en paralelo; después, `back-qa-seguridad`.

- **`back-despliegue` (guía): aceptado.** Agregó una línea en la sección 3 de `deploy/README.md`, con el límite conocido del plan B. Leí la diferencia: no cambió nada más en `deploy/`.
- **`back-autenticacion` (QA-25): aceptado.** `LimiteDeAlcanceExacto` define su propia clave con la IP de DRF (respeta `NUM_PROXIES`), igual con y sin sesión; `login` y `recuperar` siguen aparte. 6 pruebas nuevas en `test_limites_por_ip.py`, que según el agente fallan las 6 sin el arreglo. No tocó `config/` ni el contrato. Leí el código y las pruebas.
  - Aviso del agente: en la revisión todos comparten la misma IP, así que los 10 accesos por minuto y las 5 recuperaciones por hora son para todo el grupo, aunque alguien ya tenga sesión.
- **Comprobación del orquestador:** suite completa contra PostgreSQL, **838 pruebas, 0 fallas**. Ruff limpio (171 archivos) y contrato idéntico a `openapi.yaml`.
- **Siguiente:** `back-qa-seguridad` comprueba QA-25 y actualiza `reporte-b5.md`.

### Segunda comprobación de `back-qa-seguridad`
**Entrega aceptada. Veredicto: aprobado, sin ningún defecto del backend abierto** (QA-21 a QA-25 cerrados) y sin defectos nuevos. Leí el reporte actualizado.
- QA-25 se comprobó con la suite contra PostgreSQL, no en el 8080, como decidió Cristian: 838 pruebas, 0 fallas; Ruff limpio y contrato idéntico.
- En copias fuera del repositorio, sin el arreglo fallan las 6 pruebas de QA-25 y con él pasan. QA probó además accesos simultáneos con sesión: pasan 10 de 30 y 5 de 20.

### Pendiente
- **Documentos, a cargo de Cristian:** el documento técnico y `docs/backend/contratos.md` dicen «5 por hora» para `recuperar`; falta anotar que es por IP. También se pueden anotar ahí los límites conocidos: SQLite y más de 10,000 entradas en la caché.
- Bryan debe enterarse de esta sesión.

### Cierre definitivo
**Vuelta cerrada: QA-21, QA-24 y QA-25 corregidos y comprobados.** Espera la revisión de Cristian, su commit en `qa-21-24` y la fusión en main. No se borró ningún volumen ni se tocó el frontend. Sin commits ni push. Sesión cerrada.

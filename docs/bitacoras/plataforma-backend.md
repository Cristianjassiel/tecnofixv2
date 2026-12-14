# Bitácora: plataforma del backend

Responsable: Cristian. Solo la escribe el orquestador de esta área.

## Sesión del 8 de diciembre de 2026

**Paso:** 0 (despliegue, primer tiempo). **Estado:** cerrado por el orquestador; el paso se da por terminado cuando Cristian fusione `backend-plataforma` en main.

### Puerta
Abierta: los documentos del backend y del frontend están en main (revisado en el commit 13f41b2, igual a origin/main). No había bitácoras de ninguna área.

### Agentes lanzados
| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| back-despliegue | PostgreSQL y Mailpit de desarrollo, y revisión automática del repositorio | Entregó contenedores, ejemplo de variables, guía y revisión automática. Reporta pruebas con Podman y Docker en Fedora usando el puerto temporal 55432 (y un socket temporal en Podman), y simulaciones locales de la revisión automática | Sin correcciones que devolver. Leí los cuatro archivos contra 14.2, 14.3 y 15.8, validé la definición de contenedores y comprobé que no quedaron contenedores ni volúmenes de prueba. No repetí sus pruebas de arranque ni sus simulaciones |

### Dudas y decisiones
Las que siguen pendientes esperan la decisión de Cristian.

| Duda | Recomendación | Decisión |
| --- | --- | --- |
| Django REST Framework 3.17 (secciones 0 y 1.1) tiene fallas conocidas que solo se corrigen desde 3.18.2 (CVE-2026-114136, 114137 y 114138; confirmado por el orquestador en PyPI). La revisión automática saldría en rojo desde el paso 1 | Cambiar el documento a `>=3.18.2,<3.19` antes del paso 1 | **Decidió Cristian:** sube a `>=3.18.2,<3.19`. Cristian preparó el documento técnico 1.4.1 y lo sube él |
| Esta computadora solo tiene Python 3.14 y el documento pide 3.12 o 3.13 | Instalar Python 3.13 antes del paso 1 | **Decidió Cristian:** instala Python 3.13 |
| Puerto 5432 ocupado por `guia-postgres` | Que Cristian lo detenga mientras trabaja en TecnoFix | Pendiente |
| Socket de Podman apagado | Que Cristian lo encienda con el comando de la guía | Pendiente |
| Versión de Node en la revisión automática: se usó la 22, el documento no la fija | Confirmarla con el frontend | **Cristian** la confirma con Daniel; pendiente |
| Versión de Mailpit sin fijar | Fijarla a más tardar en el paso 7 | Pendiente |
| Cómo publicar el puerto de la base en desarrollo y no en la revisión con el mismo archivo | Resolverla antes del paso 7 | Pendiente |

Decisiones del agente que Cristian debe revisar: Mailpit solo en la propia computadora y con comprobación de salud; proyecto llamado `tecnofix`; la revisión automática exige todo lo de una parte desde su primer archivo versionado, y comprueba además que las pruebas usen PostgreSQL y que el contrato esté versionado.

### Defectos
Ninguno.

### Comprobaciones y pendientes del paso
- ~~Ejecutar el comando oficial con Podman en la computadora de Cristian.~~ **Hecho por Cristian:** pasó; `db` y `mailpit` quedaron `healthy` y la base escucha en 127.0.0.1:5432.
- Probar PostgreSQL y Mailpit con Docker en Windows. **Decidió Cristian:** la hace Bryan; no frena el paso 1, pero debe pasar antes de abrir el paso 3.
- ~~Ver la primera ejecución de la revisión automática en GitHub.~~ **Comprobado por Cristian:** la ejecución #1 en `backend-plataforma` salió en verde, con backend y frontend omitidos. No se usó un validador de flujos de GitHub: el control de permisos rechazó el comando del agente que incluía la descarga.
- Fusión de `backend-plataforma` en main, a cargo de Cristian.

### Cierre
- Criterios del primer tiempo (15.8): los contenedores se levantan con Podman en Fedora y la base solo se alcanza desde la propia computadora (comprobado por Cristian). La revisión automática corre en cada subida y no falla por lo que todavía no existe (ejecución #1 en GitHub). Falta la prueba con Docker en Windows: la hace Bryan antes del paso 3, según decidió Cristian.
- El paso 1 (arquitecto) se abre en otra sesión, cuando el paso 0 y el documento técnico 1.4.1 estén en main. No se abrió en esta sesión.

### Para el arquitecto (paso 1)
- Los datos de conexión del ejemplo de variables del backend deben coincidir con los de `deploy/.env.example`.
- Las dependencias fijadas y el contrato se suben junto con el backend, o la revisión automática falla. Conviene que las dependencias fijadas incluyan las herramientas de desarrollo.

## Sesión del 8 de diciembre de 2026 (segunda)

**Paso:** 1 (arquitecto, fase B1). **Estado:** cerrado por el orquestador; el paso termina cuando Cristian fusione `backend-plataforma` en main.

### Puerta
Abierta: el paso 0 y el documento técnico 1.4.1 están en main (b70e9c4, igual a origin/main). Las bitácoras de funcionalidades del backend y del frontend todavía no existen en main ni en sus ramas.

### Estado del entorno al empezar
- Python 3.13.18 disponible como `python3.13`; `python3` es la 3.14. El entorno virtual del backend se crea con `python3.13` (**decidió Cristian**).
- `tecnofix-db-1` y `tecnofix-mailpit-1` arriba y sanos, solo en 127.0.0.1 (5432, 1025 y 8025), con los datos de `deploy/.env.example`. Con esto se resuelven dos pendientes de la sesión anterior: el puerto 5432 ocupado y el socket de Podman.

### Indicaciones al arquitecto, además de su ficha (15.1)
- **Decidió Cristian:** el manejador de errores incluye `TOKEN_SEGURIDAD_INVALIDO` (403) para el fallo de CSRF, distinto de `SIN_PERMISO`, con su prueba (5.4).
- **Decidió Cristian:** el contrato declara los endpoints con las reglas de la 1.4, por ejemplo el 409 al eliminar un cliente con equipos (sección 10) y las respuestas 200 y 503 de `/api/salud/` (5.7).
- **Decidió Cristian:** en la revisión se comprueba que el modelo de usuario mínimo tenga su primera migración (excepción de 3.1 y regla de 6.3).

### Dudas y decisiones
| Duda | Respuesta | Decisión |
| --- | --- | --- |
| Inconsistencia en el documento: la sección 10 dice que eliminar un cliente da 409 si tiene equipos, pero la matriz 7.2 (`clientes:eliminar`) y la tabla 5.2 dicen «si tiene órdenes» | El arquitecto sigue la sección 10, que es la decisión de la 1.4 (sección 19) y la que indicó Cristian. Hay que corregir 7.2 y 5.2 en el documento | Lo que manda: **Cristian**. Al cerrar el paso el documento ya estaba corregido como 1.4.2 (5.2 y 7.2), sin subir. No lo hicieron ni el orquestador ni el arquitecto; se asume que es de Cristian y debe confirmarlo |

### Agentes lanzados
| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| back-arquitecto | Ficha 15.1 más las indicaciones de arriba | Entregó el proyecto Django con las seis apps, la configuración (base, dev y test), el manejador de errores con la tabla 5.4 completa y `TOKEN_SEGURIDAD_INVALIDO`, la paginación, `registrar_auditoria()`, `/api/salud/`, `contratos.md`, `openapi.yaml`, las dependencias fijadas y `backend/.env.example`. Dejó los marcadores (usuario mínimo con `0001_initial` y vistas 501) con la lista de a quién pasa cada uno. Reporta 56 pruebas (1 saltada hasta B2), 93 % de cobertura, y pip-audit y bandit limpios | **Aceptada, sin devolver.** Comprobé por mi cuenta: `check` sin problemas con dev y test; 56 pruebas en verde contra PostgreSQL (`DB_ENGINE` sin definir, motor postgres por defecto); `ruff check` y `ruff format --check` limpios; el contrato se regenera sin advertencias y queda idéntico al versionado; `makemigrations --check` sin cambios, y existe `cuentas/migrations/0001_initial.py`. Con `DEBUG=0`, `/api/docs/` y `/api/schema/` dan 404 en el formato de error. `/api/salud/` da 200. `DELETE /api/clientes/{id}/` declara 409 y `/api/salud/` declara 200 y 503. Las rutas del contrato cubren todas las de las secciones 8 a 11 y 5.7 (44 rutas; el reporte decía 45, una diferencia de conteo sin rutas faltantes). Solo tocó `models.py` y `migrations/` de `cuentas`, la excepción de 3.1. No repetí pip-audit ni bandit |

### Dudas del arquitecto (todas tocan el contrato o piezas publicadas: las decide Cristian)
| Duda | Lo que hizo el agente | Decisión |
| --- | --- | --- |
| `backend/pyproject.toml` está fuera de la lista de su ficha; solo exime a las migraciones de la regla RUF012 de ruff | Lo creó | Pendiente: Cristian |
| Forma JSON de los cuatro reportes de 11.2, que el documento no define | Propuesta en `contratos.md` 5.5 y en el contrato | Pendiente: Cristian (afecta a back-reportes y al frontend) |
| Campos `numeroEquipos` y `tieneCuenta` del cliente y `numeroOrdenes` del equipo, que pide el frontend (7.1 y 7.2) y el documento técnico no nombra | Declarados en el contrato | Pendiente: Cristian |
| Permiso de `GET /api/accesorios/`, que no está en la matriz 7.2 | Cualquier usuario con sesión | Pendiente: Cristian |
| Valor por defecto de `periodo` en `/api/dashboard/resumen/` | Sin definir | Pendiente: Cristian |
| Código de error para 405, 406, 415 y el 501 de los marcadores | `DESCONOCIDO` con su código HTTP | Pendiente: Cristian |
| `DEFAULT_FROM_EMAIL`, que no está en las variables de 4.3 y que necesitará back-autenticacion | No lo agregó | Pendiente: Cristian, antes del paso 3 |
| Lectura propia de `backend/.env` en `config/entorno.py`, porque ninguna dependencia aprobada lo hace | La escribió sin dependencias nuevas | Para que Cristian la revise |
| Exención puntual `# nosec B105` en dos líneas de `errores.py`: bandit confunde el código del token con una contraseña | Exención por línea, con su motivo; la regla no se apagó | Para que Cristian la revise |
| Mensajes que el documento no fija (`SESION_EXPIRADA`, `NO_ENCONTRADO`, `DEMASIADAS_SOLICITUDES`, `DESCONOCIDO`) y detalles del contrato (códigos de respuesta de las acciones, listados paginados, PUT y PATCH, vacíos como `""` o `null`) | Los decidió y los documentó en `contratos.md` | Para que Cristian los revise |

### Defectos
Ninguno.

### Pendientes
- La base de desarrollo ya tiene aplicadas la `0001` de cuentas y la tabla de caché (lo hizo el arquitecto, según 14.2). No afecta a B2.
- Cuando no quede ningún marcador 501 hay que quitar `core/tests/test_marcadores.py`. Es del arquitecto.
- Siguen abiertos de la sesión anterior: la versión de Node (Cristian con Daniel), la versión de Mailpit, el puerto en la revisión automática y la prueba con Docker en Windows (Bryan, antes del paso 3).

### Cierre
Paso 1 cerrado por el orquestador. Falta que Cristian revise, haga el commit en `backend-plataforma` y lo fusione en main. El paso 2 (base de datos) no se abrió en esta sesión. Al fusionar se abre además el paso 2 del frontend, que empieza cuando el contrato está en main: hay que avisar a Daniel.

### Decisiones de Cristian sobre las dudas del arquitecto (misma sesión)
Cristian dice que las incluye en el documento técnico 1.4.3, que sube él. Al anotarlas, la copia de trabajo seguía en la 1.4.2.

| Duda | Decisión de **Cristian** | ¿Se devuelve al arquitecto? |
| --- | --- | --- |
| 1. `backend/pyproject.toml` | Aceptado; es del arquitecto | No |
| 2. Forma JSON de los reportes | Aceptada la propuesta de `contratos.md` 5.5, siempre que coincida con la sección 8.2 del documento del frontend; la comprueba el orquestador | Ver abajo |
| 3. `numeroEquipos`, `tieneCuenta` y `numeroOrdenes` | Aceptados | No |
| 4. Permiso de `GET /api/accesorios/` | `catalogo:ver` | Sí: contrato y `contratos.md` |
| 5. Periodo por defecto del dashboard | `mes` | Sí: contrato y `contratos.md` |
| 6. 405, 406, 415 y 501 | `DESCONOCIDO` con su código HTTP real: aceptado | No |
| 7. `DEFAULT_FROM_EMAIL` | Se agrega, con el valor de ejemplo `TecnoFix Dolores <no-responder@tecnofix.local>` | Sí: configuración y `backend/.env.example` |
| 8. Lectura propia de `.env`, exención de bandit en dos líneas y mensajes de `contratos.md` | Aceptados | No |

**Comprobación del punto 2 (orquestador), contra la sección 8.2 del frontend y el contrato:**
- Órdenes por técnico: coincide. Las filas traen técnico, recibidas, terminadas, entregadas y abiertas.
- Tiempo promedio: coincide. Trae una lista por tipo de equipo y otra por técnico, con días promedio y órdenes contadas.
- Fallas frecuentes: coincide. Trae categoría, tipo de equipo y total.
- **Ingresos: no coincide.** El frontend pide barras apiladas por día (reparaciones más diagnósticos) y una tabla con día, reparaciones, diagnósticos y total. El contrato solo da `porDia: [{ fecha, valor }]`, y reparaciones y diagnósticos solamente como totales del periodo. El subtotal por método de pago sí coincide. Se pregunta a Cristian.

**Decidió Cristian (punto 2, Ingresos):** `porDia` pasa a `[{ fecha, reparaciones, diagnosticos, total }]` en el contrato y en `contratos.md` 5.5. Se conservan `total`, `reparaciones`, `diagnosticos` y `porMetodoPago` del periodo. Se devuelve al arquitecto en la misma vuelta que los puntos 4, 5 y 7. El documento 1.4.3 (en la copia de trabajo de Cristian, todavía no en main) ya pide que la forma de los reportes esté alineada con la sección 8.2 del frontend.

### Segunda vuelta de back-arquitecto
| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| back-arquitecto | Permiso `catalogo:ver` en accesorios, `periodo` por defecto `mes`, `DEFAULT_FROM_EMAIL` en la configuración y en `.env.example`, `porDia` de Ingresos, y regenerar el contrato | Aplicó los cuatro cambios en las vistas y los serializers marcadores, `base.py`, `.env.example`, `contratos.md` (ya sin la marca de propuesta) y el contrato regenerado. Agregó `core/tests/test_contrato.py`, con cuatro pruebas de estos cambios. `DEFAULT_FROM_EMAIL` tiene valor por defecto porque no es un secreto | **Aceptada.** Comprobé por mi cuenta: `check` sin problemas con dev y test; 60 pruebas en verde contra PostgreSQL (1 saltada hasta B2); `ruff` limpio en reglas y formato; `makemigrations --check` sin cambios; el contrato se regenera sin advertencias e idéntico al versionado. En el contrato: accesorios con `x-permiso: catalogo:ver`; `periodo` con valor por defecto `mes`; `IngresoPorDia` = `fecha`, `reparaciones`, `diagnosticos` y `total`, todos obligatorios; `ReporteIngresos` conserva los totales y `porMetodoPago`. Con esto los cuatro reportes coinciden con la sección 8.2 del frontend |

### Cierre (actualizado)
Paso 1 cerrado otra vez por el orquestador, después de la segunda vuelta. Quedan resueltas todas las dudas del arquitecto. Falta que Cristian revise, haga el commit en `backend-plataforma`, junto con el documento técnico 1.4.3, y lo fusione en main. El paso 2 no se abrió en esta sesión. Al fusionar hay que avisar a Daniel (se abre el paso 2 del frontend) y a Bryan (las vistas 501 pasan a sus agentes en el paso 3, y tiene pendiente la prueba con Docker en Windows).

## Sesión del 9 de diciembre de 2026

**Paso:** 2 (base de datos, fase B2). **Estado:** en curso.

### Puerta
Abierta. El paso 1 y el documento técnico 1.4.3 están en main (4cc094e, igual a origin/main y a `backend-plataforma`). B2 pide que el proyecto compile y que `contratos.md` esté publicado (15.0). Lo comprobé: `manage.py check` con dev no da problemas (`backend/.venv`, Python 3.13.18), y `contratos.md` y `openapi.yaml` están en main. El archivo del agente existe. La lista de cambios de la 1.4 ya está integrada en el documento. Las bitácoras de funcionalidades del backend y del frontend todavía no existen en main ni en sus ramas.

### Estado del entorno al empezar
- Cristian trabaja en `backend-plataforma`.
- `tecnofix-db-1` y `tecnofix-mailpit-1` arriba y sanos, solo en 127.0.0.1.

### Indicaciones a back-base-datos, además de su ficha (15.2)
- El entorno virtual es `backend/.venv`, con `python3.13`. PostgreSQL y Mailpit ya están arriba y no se tocan los contenedores.
- La `0001_initial` de cuentas no se edita: el usuario se completa con migraciones nuevas. Los eventos de ejemplo de `seed_demo` se crean con `registrar_auditoria()`.
- **Pidió Cristian que se le recuerde lo que agregó la 1.4:** el folio lo asigna el modelo y no se repite con creaciones simultáneas (6.1). Las fábricas son suyas y crean órdenes en cualquier estado con un historial coherente (3.1, 9.2 y 13.2). En el panel son de solo lectura el estado, el historial y la bitácora de seguridad, y ninguna cuenta de demostración entra al panel (6.3).
- Primero entrega su lista de dudas, antes de escribir nada.

### Primera vuelta de back-base-datos: dudas
| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| back-base-datos | Leer las entradas y entregar su lista de dudas, sin escribir nada | Entregó 14 dudas que el documento no resuelve (A1 a A14) y 15 puntos para confirmar (B1 a B15). No escribió ningún archivo | Revisé las citas en el documento. A1 coincide con 7.2 y 9.1: solo el cliente dueño aprueba o rechaza, y la demostración solo tiene 3 clientes con cuenta. A6 coincide con 9.4 (total 1400 y `costoFinal` 1250) y con 6.13 del frontend (se precarga con el total). A12: `MEDIA_ROOT` solo está en `base.py`. B14: la prueba saltada es `RegistrarAuditoriaEnLaBaseTests` de `test_auditoria.py`. B11 no coincide: los ejemplos del documento usan correos `@tecnofix.mx` y el agente proponía `@tecnofix.local` |

Todas las dudas de la sección A tocan modelos, la demostración que copia el frontend o archivos de otros agentes. Las decide **Cristian**. Las decisiones se anotan abajo cuando lleguen.

### Decisiones de Cristian sobre las dudas de back-base-datos
| Duda | Decisión de **Cristian** |
| --- | --- |
| A1. Solo el cliente dueño aprueba o rechaza | Se mantiene la regla: si el cliente no tiene cuenta, el administrador se la crea (8.5). En la demostración tienen cuenta todos los clientes con órdenes que pasaron por aprobación, aunque sean más de tres. `maria`, `joseluis` y `anakaren` siguen siendo las cuentas del guion |
| B11. Correos de demostración | El personal usa `@tecnofix.mx`, como los documentos; los clientes, `@example.com` |
| A6. `costo_final` de las entregadas | Igual al total de la cotización, salvo unas pocas con ajuste explicado en las notas. El ejemplo de 9.4 lo corrige Cristian en el documento |
| A12. `MEDIA_ROOT` en las pruebas | En esta misma sesión, después de back-base-datos, se lanza a back-arquitecto solo para aislar `MEDIA_ROOT` en `test.py` con una carpeta temporal. Mientras, la fábrica genera la imagen en memoria |
| B1. Registro inicial del historial (sin estado → `recibido`) | Sí. En el sistema lo crea el código del flujo de órdenes. Las fábricas y la demostración lo crean como parte de su excepción |
| A2, A4, A7, A8, A9, A10, A13, A14 y B2 a B15 | Aceptadas las recomendaciones del agente |
| A3 (reinicio de `seed_demo` y `preparar_demo`), A5 (`seed_demo` usa las fábricas) y A11 (fecha de los eventos de auditoría de ejemplo) | No vienen en la lista de aceptadas: pendientes de confirmar con Cristian. El agente se detiene antes de los comandos de demostración |
| A3, A5 y A11, confirmadas después | **Decidió Cristian:** aceptadas las recomendaciones del agente. Además, para A3: en la revisión `preparar_demo` corre dentro del contenedor, así que debe funcionar con `--no-input`, y eso queda documentado en la ayuda del comando |

Avisos para otras áreas, que Cristian debe pasar a Bryan:
- A1: no hay aprobación desde recepción.
- B1: back-flujo-ordenes crea el registro inicial del historial al crear la orden.
- A6: los reportes de ingresos cuentan el costo final con el diagnóstico.

### Segunda vuelta de back-base-datos: construcción
| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| back-base-datos | Las seis capas de 15.2 con las decisiones de Cristian | Entregó: modelos y listas de opciones de las cinco apps; `rol_de()`; contador de folio (A2); tabla intermedia de accesorios con `PROTECT` (A9); migraciones nuevas encima de la `0001` de cuentas, con la de grupos y la del contador; panel; fábricas en `apps/*/tests/fabricas.py`; `seed_demo` y `preparar_demo` con `--no-input` documentado. Reporta 162 pruebas en verde contra PostgreSQL, con `RegistrarAuditoriaEnLaBaseTests` ya corriendo y pasando | **Devuelta (vuelta 1 de 2).** Lo que comprobé por mi cuenta pasa: todos los archivos están en su espacio (15.2 y A14); `check` en dev y test; `makemigrations --check`; `ruff` en reglas y formato; el contrato se regenera sin advertencias e idéntico; el grep de 15.4 no encuentra nada; 162 pruebas en PostgreSQL y en SQLite 161 con 1 saltada (concurrencia); `migrate` y `preparar_demo --no-input` desde cero en SQLite; `seed_demo` dos veces en desarrollo (13 cuentas, 26 clientes, 36 equipos, 44 órdenes en los 8 estados, folios de 1001 a 1044); 4 grupos; ninguna cuenta con `is_staff` ni superusuario; casos del guion de 1001 a 1006 con sus dueños; panel de solo lectura en orden, cotización, historial, evidencia, calificación, contador y auditoría. **Se devuelve:** `save()` acepta un folio dado al crear, sin avanzar el contador, y eso contradice 6.1. Se pide asignarlo siempre al crear, con su prueba, y corregir un comentario |

Cuentas de demostración que publica el agente (el frontend las copia). La contraseña es `demo1234` y ninguna entra al panel:
- **Personal:** `roberto` (Administrador), `ana` (Recepcionista), `luis` (Técnico, celulares) y `jorge` (Técnico, laptops y tablets), con correo `@tecnofix.mx`.
- **Clientes del guion:** `maria`, `joseluis` y `anakaren`, con correo `@example.com`.
- **Clientes extra (A1):** `carlos.mendoza`, `fernanda.ruiz`, `miguel.ortega`, `guadalupe.vega`, `ricardo.campos` y `veronica.salas`, con correo `@example.com`.

Folios del guion:
- 1001: `maria`, en revisión con cotización pendiente.
- 1002: recibida y asignada a `luis`.
- 1003: terminada.
- 1004: rechazada, con cargo de diagnóstico de $150.
- 1005: entregada hace 5 días, sin calificar.
- 1006: entregada hace 45 días.

Avisos del agente para Cristian:
- `preparar_demo --no-input` usa `flush` y borra también los superusuarios. Hay que crearlo después de preparar la base (despliegue, B5).
- Cambiar el precio de un servicio desde el panel no deja el evento `precio_cambiado`. ¿Precios de solo lectura en el panel?
- Para back-flujo-ordenes, por las restricciones de coherencia: los campos de cobro y de entrega se asignan antes del `save()` de `cambiar_estado`.

### Tercera vuelta de back-base-datos: corrección del folio
| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| back-base-datos | Asignar siempre el folio al crear y corregir el comentario | Al crear, `save()` toma siempre el folio del contador. Al guardar una orden existente, el folio se quita de los campos que se escriben. Renombró la prueba y agregó otra para la orden existente | **Aceptada.** Leí el nuevo `save()`. Comprobé por mi cuenta: 163 pruebas en verde contra PostgreSQL; `makemigrations --check` sin cambios; `ruff` limpio; el contrato idéntico y sin advertencias; el grep de 15.4 sin resultados. Solo cambió `ordenes/models.py` y sus pruebas |

### back-arquitecto: `MEDIA_ROOT` en las pruebas (A12, decidió Cristian)
| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| back-arquitecto | Aislar `MEDIA_ROOT` en `test.py` | `MEDIA_ROOT` de las pruebas apunta a un `TemporaryDirectory` del sistema (`/tmp/tecnofix-pruebas-*`), que se borra solo al terminar el proceso. Agregó `core/tests/test_archivos_de_pruebas.py`, con 2 pruebas. Sin dependencias nuevas | **Aceptada.** Leí el diff de `test.py`. Comprobé por mi cuenta: `check` con test; 165 pruebas en verde contra PostgreSQL; `ruff` limpio; no quedan carpetas `/tmp/tecnofix-pruebas-*`; la suite no agregó archivos a `backend/media/`. Solo tocó `test.py` y su prueba nueva |

Aviso del arquitecto: `backend/media/evidencias/` ya tenía 10 PNG de hoy, de las 00:51 a las 01:00, de corridas anteriores de pruebas. La carpeta está en `.gitignore` y no llega al repositorio. Nadie la borró: lo decide Cristian. `ENUM_NAME_OVERRIDES` no se tocó; queda para cuando haga falta regenerar el contrato.

### Defectos
Ninguno recibido ni enviado a otras áreas.

### Pendientes
- **Cristian avisa a Bryan:**
  - A1: solo el dueño aprueba.
  - B1: el registro inicial del historial lo crea el flujo.
  - A6: el costo final incluye el diagnóstico.
  - Los campos de cobro y de entrega se asignan antes del `save()` de `cambiar_estado`, por las restricciones de coherencia.
  - Sigue pendiente su prueba con Docker en Windows, antes del paso 3.
- **Cristian avisa a Daniel:** son 13 cuentas de demostración (lista arriba).
- **Para el paso 7 (despliegue):** `preparar_demo --no-input` borra los superusuarios; hay que crearlo después.
- Siguen abiertos: la versión de Node, la versión de Mailpit y el puerto en la revisión automática.

### Cierre
Paso 2 cerrado por el orquestador (ver el cierre actualizado al final). Falta que Cristian revise, haga el commit en `backend-plataforma` y lo fusione en main. El paso 3 no se abrió en esta sesión. Al fusionar se abre el paso 3 del backend, que es de Bryan.

### Decisiones de Cristian al cerrar
| Duda | Decisión de **Cristian** |
| --- | --- |
| Precios del servicio en el panel | Los precios (`precio_refaccion` y `precio_mano_obra`) y `activo` del servicio quedan de solo lectura en el panel: cambiar el precio y activar o desactivar se registran en la bitácora de seguridad (8.6) y el panel no deja ese rastro. Se devuelve a back-base-datos con su prueba |
| Imágenes viejas de `backend/media/evidencias/` | Las borra Cristian |
| Ejemplo de 9.4 (A6) | Cristian lo corrigió en el documento técnico 1.4.4, que sube junto con este paso. Al anotarlo, la copia de trabajo seguía en la 1.4.3 |

### Cuarta vuelta de back-base-datos: precios de solo lectura en el panel
| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| back-base-datos | Precios y `activo` del servicio de solo lectura en el panel, con su prueba | `ServicioAdmin.get_readonly_fields` los marca de solo lectura al editar; al dar de alta se siguen capturando. Dos pruebas nuevas en `catalogo/tests/test_modelos.py`. Sin cambios en los modelos | **Aceptada.** Leí el cambio. Comprobé por mi cuenta: 167 pruebas en verde contra PostgreSQL; `makemigrations --check` sin cambios; `ruff` limpio; el contrato idéntico y sin advertencias. No tocó archivos fuera de su espacio |

### Cierre (actualizado)
Paso 2 cerrado por el orquestador, sin decisiones pendientes. Se cumplen los criterios de 15.2. Los agentes entregaron y quedaron revisados: back-base-datos en cuatro vueltas (dudas, construcción, folio y panel), con una devolución, y back-arquitecto en una (`MEDIA_ROOT`).

Falta que Cristian:
- borre las imágenes viejas de `backend/media/evidencias/`;
- revise y haga el commit en `backend-plataforma`, junto con el documento técnico 1.4.4;
- lo fusione en main.

El paso 3 no se abrió en esta sesión. Al fusionar, Cristian avisa a Bryan y a Daniel según la lista de pendientes.

## Sesión del 10 de diciembre de 2026

**Paso:** 4 (QA y seguridad, fase B4). **Estado:** abierto: QA no aprobó. Faltan correcciones y una nueva revisión.

### Puerta
Abierta. El paso 3 está en main: ad0a78e es parte de e2e245f, que es igual a origin/main y a `backend-plataforma`. B4 pide que todos los endpoints de B3 aparezcan en `openapi.yaml` (15.0): están las 44 rutas y ya no queda ninguna vista que responda 501. El archivo del agente existe. La bitácora de funcionalidades cierra el paso 3; la del frontend todavía no existe en main.

### Línea base antes de lanzar
Comprobada por el orquestador en e2e245f: `check` sin problemas con test; **522 pruebas en verde** contra PostgreSQL (`DB_NAME=tecnofix_orquestador`); `ruff check` y `ruff format --check` limpios (136 archivos); el contrato se regenera sin advertencias e idéntico al versionado. PostgreSQL y Mailpit arriba con Podman y sanos.

### Indicaciones a back-qa-seguridad, además de su ficha (15.7)
Las cinco primeras vienen de la bitácora de Bryan y **las confirmó Cristian** al abrir esta sesión:
- El administrador no hace las acciones de técnico de 9.1 (cotizar, terminar, marcar sin reparación): solo inicia diagnóstico. Es lo esperado, no un defecto.
- Un método que no existe en la ruta responde 405 `DESCONOCIDO` con sesión y 401 sin sesión; una acción con ruta y sin permiso, 403. Decisión de Cristian.
- `Indicador.valor` puede ser `null`; `variacion` es `null` en `ordenesAbiertas` y `cotizacionesPendientes`.
- El administrador no puede desactivarse ni cambiarse el rol a sí mismo: 409.
- Las pruebas en paralelo usan un `DB_NAME` propio. `check --deploy` no se revisa en este paso (paso 7).
- `contratos.md` todavía no recoge las decisiones del paso 3 (su actualización está pendiente de Cristian): esa diferencia ya es conocida y no es un defecto del código.
- La carpeta `frontend/` todavía no existe en main: la tercera copia de la matriz de permisos no se puede comparar en esta sesión.

### Agentes lanzados
| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| back-qa-seguridad | Ficha 15.7 completa, menos la pasada final | Entregó la suite transversal (`backend/tests/`, 135 pruebas) y el reporte (`docs/qa/backend/reporte-b4.md`). **Veredicto: no aprobado**: 0 críticos, 5 altos, 4 medios y 4 bajos | **Entrega aceptada, sin devolver.** Solo escribió en su espacio. Repetí la suite completa en PostgreSQL: 657 pruebas y 28 fallos en 22 pruebas, todas `qaNN`; las 522 de los módulos siguen en verde. También repetí ruff (limpio, 151 archivos), el contrato (idéntico), pip-audit (sin fallas) y bandit (0 altos, 0 medios, 2 bajos). Leí en el código la causa de QA-01 (`obtener_ip`), QA-02 (contador leído y escrito en dos pasos), QA-04 (caché sin `MAX_ENTRIES`) y QA-05 (`UsuarioAdmin` sin restricciones). No repetí la cobertura ni los pasos a mano de los demás defectos |

### Defectos
Todos abiertos; los pasos están en el reporte de QA. No se ha lanzado a ningún agente para corregirlos: Cristian pidió lanzar solo a QA en esta sesión.

| N.º | Gravedad | Defecto | Dueño | Área |
| --- | --- | --- | --- | --- |
| QA-01 | Alto | `X-Forwarded-For` falsa evita el bloqueo por IP y los límites, sin Nginx delante | back-arquitecto | Plataforma |
| QA-02 | Alto | Los intentos simultáneos evitan el bloqueo de la cuenta | back-autenticacion | Funcionalidades |
| QA-03 | Alto | El inicio de sesión del panel no tiene bloqueo ni bitácora | back-autenticacion; quizá back-base-datos y back-arquitecto | Funcionalidades y plataforma |
| QA-04 | Alto | Llenar la caché borra el bloqueo de una cuenta | back-arquitecto | Plataforma |
| QA-05 | Alto | El panel borra usuarios y cambia roles sin rastro | back-base-datos | Plataforma |
| QA-06 | Medio | Reportes: 500 con `9999-12-31` | back-reportes | Funcionalidades |
| QA-07 | Medio | Peticiones mal armadas: 500 en vez de 4xx | back-arquitecto | Plataforma |
| QA-08 | Medio | Páginas de órdenes que repiten y saltan | back-flujo-ordenes | Funcionalidades |
| QA-09 | Medio | Reporte con el `Accept` de PDF o Excel: 406 | back-reportes | Funcionalidades |
| QA-10 | Bajo | El contrato no declara el 404 de 8 listados | back-arquitecto, con los dueños de las vistas | Ambas |
| QA-11 | Bajo | El teléfono acepta dígitos de otros alfabetos | back-crud (clientes) y back-autenticacion | Funcionalidades |
| QA-12 | Bajo | «No data provided» en inglés | back-arquitecto | Plataforma |
| QA-13 | Bajo | La fábrica de clientes pone dígitos en el nombre | back-base-datos | Plataforma |

Aviso para Bryan, que le pasa Cristian: QA-02, QA-03, QA-06, QA-08, QA-09, QA-11 y su parte de QA-10.

### Dudas de QA
| Duda | Recomendación | Decisión |
| --- | --- | --- |
| B. Al cambiar el cliente de un equipo con órdenes, el nuevo ve las órdenes del anterior | 409 si el equipo tiene órdenes. Si se decide que no debe pasar, sería un defecto crítico | Pendiente: **Cristian** |
| QA-01: 8.6 y `contratos.md` 3.4 no coinciden | Manda 8.6; corregir `contratos.md` y `obtener_ip` | Pendiente: **Cristian** (pieza publicada) |
| QA-04: la configuración sale de 4.2 | Ampliar 4.2 al corregir | Pendiente: **Cristian** |
| QA-03: cómo se protege el panel y quién lo corrige | — | Pendiente: **Cristian** |
| A. `recuperar/` y `recuperar/confirmar/` sin CSRF cuando no hay sesión | Aclararlo en 15.7 como excepción | Pendiente: **Cristian** |
| C. Un inicio de sesión correcto reinicia el contador de la IP | Reiniciar solo el del usuario (cambia 8.3) | Pendiente: **Cristian** |
| D. Los intentos durante un bloqueo no se registran | — | Pendiente: **Bryan** |
| E, F y G (tiempo de la recuperación, `rol: null` del superusuario y tope del costo final) | E y G: dejarlas; F: con QA-03 | Pendiente: **Cristian** |

### Pendientes del paso
- Si la suite se sube antes de corregir, la revisión automática queda en rojo por las 22 pruebas `qaNN`.
- La copia de la matriz de permisos del frontend no se pudo comparar: `frontend/` no está en main.
- El paso 4 no se cierra y el paso 6 del frontend sigue sin abrirse hasta que QA apruebe.

### Decisiones de Cristian sobre el paso 4
| Asunto | Decisión de **Cristian** |
| --- | --- |
| Duda B: equipo que cambia de cliente | No debe pasar. PATCH o PUT que cambie el cliente de un equipo con órdenes responde 409 `CONFLICTO`, con un mensaje que explique que hay que dar de alta un equipo nuevo para el otro cliente. Sin órdenes, se permite. Se registra como defecto **QA-14** |
| QA-01 | Manda 8.6. `X-Forwarded-For` solo cuenta si una variable de entorno nueva lo habilita, apagada por defecto; sin ella, siempre `REMOTE_ADDR`. En el compose se enciende y `nginx.conf` sobrescribe la cabecera (paso 7, despliegue). back-arquitecto corrige `obtener_ip` y `contratos.md` 3.4; Cristian lo lleva al documento 1.4.5 |
| QA-03 | Lo hace back-autenticacion: el panel pasa por el mismo bloqueo y deja los eventos de 8.6. Va a la lista de Bryan |
| QA-04 | `MAX_ENTRIES` a 10000 y `CULL_FREQUENCY` ajustado para que llenar la caché no borre un bloqueo vigente. Cambia 4.2, que Cristian lleva a la 1.4.5 |
| QA-05 | Los usuarios no se borran desde el panel y los cambios de rol no se hacen ahí: el rol se cambia por la API |
| Suite de QA | No se sube hasta que estén corregidos también los defectos de Bryan |

**Defecto nuevo, registrado por decisión de Cristian:** QA-14, **crítico**, cambiar el cliente de un equipo con órdenes muestra al cliente nuevo las órdenes del anterior. Dueño: back-crud, grupo clientes. Área: funcionalidades. Con él hay 1 crítico y 5 altos abiertos.

**Lista de Bryan:** QA-14 (crítico); QA-02 y QA-03 (altos); QA-06, QA-08 y QA-09 (medios); QA-11 y su parte de QA-10 (bajos).

Siguen pendientes las dudas A, C, D, E, F y G.

### Correcciones de plataforma
| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| back-arquitecto | QA-01, QA-04, QA-07, QA-10 y QA-12 | QA-01: variable `CONFIAR_EN_X_FORWARDED_FOR`, apagada por defecto, que gobierna `obtener_ip` y `NUM_PROXIES`. QA-04: `MAX_ENTRIES` 10,000 y `CULL_FREQUENCY` 1,000,000,000: solo se borran entradas vencidas. QA-07: los cinco casos responden 400. QA-10: el 404 se declara desde `core` en los 8 listados. QA-12: mensaje en español | **Aceptada.** Leí el diff completo: está en su espacio y cumple las decisiones |
| back-base-datos | QA-05 y QA-13 | Usuarios sin borrado en el panel; grupo y «activo» de solo lectura; grupos de roles de solo lectura. Las fábricas de clientes y de usuarios crean nombres sin dígitos. Sin migraciones | **Aceptada.** Leí el cambio de `admin.py` y de las fábricas: está en su espacio y cumple la decisión |

### Dudas de back-base-datos (pendientes de **Cristian**)
| Duda | Recomendación del agente |
| --- | --- |
| Primer administrador: `createsuperuser` no asigna rol y el panel ya no puede darlo, así que una instalación sin datos de demostración no puede crear su primer administrador | Definir un camino, por ejemplo un comando, y avisar a despliegue |
| El alta de usuarios en el panel deja cuentas sin rol ni rastro que la API no muestra | Quitar el alta del panel |
| Otras acciones del panel sin rastro: `is_staff`, `is_superuser`, permisos sueltos, contraseña, usuario, correo y la cuenta ligada a un cliente; y nadie puede desactivar a un superusuario | Decidir cuáles se cierran; no hace falta migración |

### Resultado de las correcciones de plataforma
Comprobación del orquestador con los dos cambios juntos, contra PostgreSQL:
- **Suite completa: 687 pruebas; 9 fallan** (15 fallos con subcasos), ninguna de un defecto de plataforma: QA-02 (1), QA-03 (3), QA-06 (1), QA-08 (1), QA-09 (1), QA-11 (1) y `test_la_ip_sale_de_x_forwarded_for`.
- Las 14 pruebas de QA-01, QA-04, QA-05, QA-07, QA-10 y QA-12 pasan por separado.
- Cobertura de 98 % o más en cada archivo de 13.4; ruff limpio (156 archivos); `check` en dev y test sin problemas; `makemigrations --check` sin cambios; contrato regenerado idéntico y sin advertencias; pip-audit sin fallas; bandit con 0 altos, 0 medios y 2 bajos.

**Corregidos y en verde:** QA-01, QA-04, QA-05, QA-07, QA-10, QA-12 y QA-13 (QA-13 sin prueba de QA; la cubren las de back-base-datos). QA los confirma en su reporte en la revisión final, junto con los de Bryan.

**Siguen abiertos, todos del área de Bryan:** QA-14 (crítico); QA-02 y QA-03 (altos); QA-06, QA-08 y QA-09 (medios); QA-11 (bajo). QA-10 ya no le toca. Además, back-autenticacion ajusta `test_la_ip_sale_de_x_forwarded_for` con `@override_settings(CONFIAR_EN_X_FORWARDED_FOR=True)`, por la decisión de QA-01. Mientras no lo haga, subir los cambios de plataforma deja la revisión automática en rojo. QA-14 todavía no tiene prueba de QA.

Para el documento 1.4.5 (Cristian): 4.2 (`CACHES` con los valores de QA-04, `NUM_PROXIES`, `LectorJson` en lugar de `CamelCaseJSONParser` y `declarar_404_de_los_listados` entre los dos hooks) y 4.3 (la variable nueva). `MIDDLEWARE` gana `RevisarCodificacion`.

Para despliegue (paso 7): `CONFIAR_EN_X_FORWARDED_FOR=1` en el compose; `proxy_set_header X-Forwarded-For $remote_addr;` en `nginx.conf`; no publicar el puerto de Gunicorn.

Límite conocido (informado por back-arquitecto, sin comprobar): una petición con `charset` que no es de texto y parámetros en la dirección sigue dando 500, porque falla dentro de Django. Pendiente: **Cristian** decide si se corrige en `config/wsgi.py`.

### Segunda tanda de decisiones de Cristian
| Asunto | Decisión de **Cristian** |
| --- | --- |
| Primer administrador | Comando nuevo de back-base-datos: pide usuario, correo y contraseña, con los validadores de Django, y pone la cuenta en el grupo Administrador. Es el único camino fuera de los datos de demostración. Cristian corrige 6.3 |
| Alta de usuarios en el panel | Se quita |
| Otros cambios de cuentas en el panel | De solo lectura: contraseña, usuario, correo, `is_staff`, `is_superuser`, permisos sueltos y la cuenta ligada a un cliente. La contraseña se cambia con «¿Olvidaste tu contraseña?»; el comando es la salida de emergencia |
| 500 por `charset` que no es de texto con parámetros en la dirección | Límite conocido: no se toca `config/wsgi.py`. QA lo anota en su reporte en la revisión final y Cristian lo pone en la 1.4.5 |
| Orden para subir | Cuando Bryan termine: primero se fusiona su rama y después la de plataforma con la suite de QA. Por ahora no se sube nada |

Aviso para **despliegue** (paso 7): documentar en `deploy/README.md` el comando del primer administrador.

| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| back-base-datos | Comando del primer administrador y panel de cuentas de solo lectura | Comando `crear_administrador`, interactivo, con las mismas validaciones que el alta de la API, sin acceso al panel y con `usuario_creado` en la bitácora; la cuenta nace como «Administrador Principal» porque la API exige nombre. Usuarios y grupos del panel, de solo lectura, sin alta. Cuenta ligada a un cliente, de solo lectura. El cliente de un equipo con órdenes, de solo lectura (vía del panel de QA-14, indicada por el orquestador). 17 pruebas nuevas | **Aceptada.** Leí el comando y los dos paneles: cumplen las decisiones. No probé el comando a mano en una terminal |

**Comprobación del orquestador tras la segunda vuelta:** 704 pruebas contra PostgreSQL; fallan las mismas 9 de antes, todas del área de Bryan, y las 695 restantes pasan. Cobertura de 98 % o más en cada archivo de 13.4; ruff limpio (158 archivos); `check` en dev y test y `makemigrations --check` sin problemas; contrato idéntico; pip-audit sin fallas; bandit con 0 altos, 0 medios y 2 bajos.

Dudas nuevas, pendientes de **Cristian**:
- La contraseña propia del panel (`/django-admin/password_change/`) se cambia sin rastro. Recomendación: que back-autenticacion la cierre junto con QA-03.
- Desde el panel se puede borrar un cliente con cuenta y sin equipos, y su cuenta queda suelta. Va con el pendiente de Bryan y Cristian sobre la cuenta del portal al eliminar un cliente.

Aviso para despliegue (paso 7): `python manage.py crear_administrador` necesita terminal (`docker compose exec -it`); un superusuario solo se puede quitar desde el servidor.

### Pendientes para la próxima sesión
1. Bryan corrige QA-14, QA-02, QA-03, QA-06, QA-08, QA-09, QA-11 y ajusta `test_la_ip_sale_de_x_forwarded_for`; Cristian fusiona su rama.
2. Con eso en la rama de plataforma, back-qa-seguridad comprueba todos los defectos, agrega la prueba de QA-14, anota el límite conocido del `charset` y vuelve a emitir el veredicto.
3. Cristian revisa, hace el commit de plataforma con la suite y la fusiona. Nada se ha subido todavía.

### Tercera tanda de decisiones de Cristian
| Asunto | Decisión de **Cristian** |
| --- | --- |
| Contraseña propia del panel (`/django-admin/password_change/`) | Va a la lista de Bryan junto con QA-03: back-autenticacion la cierra o la cubre con la bitácora de seguridad |
| Borrar un cliente con cuenta del portal | 409 `CONFLICTO`, con un mensaje que pida desactivar primero la cuenta. Se queda dentro de clientes, sin tocar cuentas. En la API le toca a Bryan (back-crud, grupo clientes); en el panel, a back-base-datos. Resuelve el pendiente de Bryan y Cristian sobre la cuenta del portal |

Criterio del orquestador, por confirmar con Cristian: el bloqueo aplica mientras la cuenta esté **activa**; ya desactivada, el cliente sin equipos se puede borrar.

**Lista de Bryan, completa:**
- back-crud, grupo clientes: QA-14 (crítico), QA-11 (bajo) y el 409 al borrar un cliente con cuenta activa.
- back-autenticacion: QA-02 y QA-03 (altos), la contraseña propia del panel, QA-11 en usuarios y el ajuste de `test_la_ip_sale_de_x_forwarded_for`.
- back-reportes: QA-06 y QA-09 (medios).
- back-flujo-ordenes: QA-08 (medio).

| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| back-base-datos | Impedir en el panel el borrado de un cliente con cuenta activa | El panel lo impide, uno por uno y en lote, y pide desactivar primero la cuenta. 4 pruebas nuevas | **Aceptada.** Leí el cambio. Suite completa contra PostgreSQL: 708 pruebas, 699 pasan y fallan las mismas 9 del área de Bryan. ruff, `check`, `makemigrations --check` y el contrato, sin problemas |

### Cierre de la sesión
El trabajo de plataforma de este paso está corregido y en verde; QA falta de confirmarlo. El paso 4 sigue abierto (no aprobado) hasta que Bryan corrija lo suyo y QA vuelva a revisar, según «Pendientes para la próxima sesión». No se ha hecho ningún commit.

## Sesión del 11 de diciembre de 2026

**Paso:** 4 (QA y seguridad, fase B4). **Estado:** sigue abierto: QA no ha aprobado y Bryan está corrigiendo sus defectos.

### Puerta
Sigue abierta. main está en e2e245f, que ya contiene el paso 3 (ad0a78e). `backend-plataforma` lleva tres commits más, sin fusionar: bd97847 (correcciones de plataforma) y 93222e5 y 2b997a5 (documento técnico 1.4.5). El último commit de `origin/backend-funcionalidades` sigue siendo 15f533a (bitácora del paso 3): las correcciones de Bryan todavía no están subidas.

### Encargo de Cristian
Lanzar solo a back-base-datos para impedir en el panel el borrado de un cliente con cuenta del portal y avisarle que el documento ya está en la 1.4.5.

### Revisión antes de lanzar
**No se lanzó a nadie.** Ese cambio ya estaba hecho y aceptado en la sesión anterior (ver la tercera tanda) y está en bd97847: `ClienteAdmin.get_deleted_objects`, uno por uno y en lote, con 4 pruebas en `apps/clientes/tests/test_modelos.py`. Al leer el código encontré una diferencia: el panel solo bloquea si la cuenta está **activa**, mientras que la 1.4.5 dice «si tiene cuenta del portal» (6.3, 10, el criterio del panel y la tabla de decisiones) y el mensaje pide «desactivar primero la cuenta».

No pude repetir las pruebas: PostgreSQL estaba apagado (5432 rechazaba la conexión) y no levanté los contenedores.

### Dudas y decisiones
| Duda | Decisión |
| --- | --- |
| ¿Se borra un cliente sin equipos con la cuenta del portal desactivada? | **Decidió Cristian:** sí. El bloqueo aplica solo mientras la cuenta está activa; queda como está en bd97847. Cristian aclara «activa» en el documento (6.3, sección 10 y tabla de decisiones) y se lo avisa a Bryan para el 409 de la API |

### Defectos
Ninguno nuevo.

### Pendientes
- **Cristian:** aclarar «cuenta activa» en el documento técnico y avisar a Bryan (back-crud, grupo clientes), para que la API y el panel apliquen la misma regla.
- **Para el próximo agente de plataforma que se lance:** el documento técnico ya está en la 1.4.5, con todas las decisiones del paso 4.
- Siguen los de la sesión anterior: Bryan corrige su lista; después, back-qa-seguridad vuelve a revisar y emite el veredicto; después se fusiona primero la rama de Bryan y luego la de plataforma con la suite de QA.
- Al volver a revisar, correr la suite completa con PostgreSQL arriba.

### Cierre de la sesión
No se lanzó ningún agente y no se modificó ningún archivo fuera de esta bitácora. No hay nada que subir.

### Actualización al cierre (misma sesión)
**Cristian** dejó el documento técnico en la 1.4.5, con todas las decisiones del paso 4 y la aclaración de que el 409 al borrar un cliente aplica solo si su cuenta del portal está **activa**. El orquestador lo comprobó en la copia de trabajo: está en el resumen de cambios, en 6.3 (criterio del panel), en la sección 10 (con la cuenta desactivada el borrado se permite y el usuario no se borra), en la tabla de decisiones y en los avisos al frontend. Coincide con lo que hace el panel en bd97847. Queda cerrado el pendiente de aclarar «activa». El aviso a Bryan, para que el 409 de su API aplique la misma regla, está a cargo de **Cristian**.

**Pendientes de plataforma:** ninguno de Cristian. El paso 4 sigue abierto y solo espera esto:
1. Bryan sube sus correcciones (QA-14, QA-02, QA-03, QA-06, QA-08, QA-09, QA-11, la contraseña propia del panel, el 409 del cliente con cuenta activa y el ajuste de `test_la_ip_sale_de_x_forwarded_for`) y Cristian fusiona su rama.
2. back-qa-seguridad vuelve a revisar todos los defectos con PostgreSQL arriba, agrega la prueba de QA-14, anota el límite conocido del `charset` y emite el veredicto. Hay que decirle que el documento está en la 1.4.5.
3. Cristian hace el commit de plataforma con la suite de QA y lo fusiona.

Sesión cerrada sin lanzar agentes y sin subir nada.

## Segunda sesión del 11 de diciembre de 2026

**Paso:** 4, vuelta de correcciones, antes de la segunda vuelta de QA. **Estado:** abierto.

### Puerta
Abierta: el paso 3 está en main (e2e245f). Las correcciones de Bryan ya están subidas en `origin/backend-funcionalidades` (a612395), pero todavía no en main ni en esta rama.

### Decisiones de Cristian que todavía no están en el documento 1.4.5 y mandan sobre él
| Asunto | Decisión de **Cristian** | Quién lo hace |
| --- | --- | --- |
| Número de serie de un equipo | Único **por cliente** (`cliente`, `numero_serie`), no en todo el taller. Un aparato vendido se da de alta otra vez con su dueño nuevo, sin ver las órdenes del anterior | back-base-datos (restricción) |
| Cuenta que no tiene exactamente un rol | 401 en el inicio de sesión de la API; `/api/auth/me/` responde 401 `SESION_EXPIRADA` si la sesión no tiene rol. El panel sigue aceptando superusuarios sin rol. Resuelve la duda F | back-autenticacion (Bryan) |
| `variacion` del dashboard | `null` en todo indicador que cuenta existencias del momento, también `misAbiertas` | back-reportes (Bryan) |
| Conectar `panel.py` en `admin.py` (QA-03) | Todavía no: está en la rama de Bryan. Va en la siguiente sesión | back-base-datos |

### Línea base antes de lanzar
En ea37c21 con la suite de QA, contra PostgreSQL y con la configuración de pruebas: 708 pruebas; fallan las mismas 9 de la sesión anterior (15 fallos con subcasos), todas del área de Bryan. ruff limpio y sin migraciones pendientes.

### Hallazgos del orquestador antes de lanzar
- **Para Bryan (back-crud, grupo clientes):** `_revisar_serie_libre` en `clientes/services.py` busca la serie en todo el taller, también en a612395. Mientras no cambie, la API sigue rechazando la misma serie con otro cliente, aunque la base ya lo permita.
- DRF agrega un validador propio a los serializers cuando una restricción única tiene varios campos: puede cambiar la respuesta de la API o el contrato. Se le avisa a back-base-datos.
- Los dos `TransactionTestCase` de back-base-datos ya tienen `serialized_rollback = True`. Los que no lo tienen son dos de QA: `tests/test_bloqueo_y_limites.py` y `tests/test_simultaneas.py`.

### Agentes lanzados
back-base-datos y back-arquitecto, en paralelo. Resultados más abajo.

| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| back-arquitecto | Actualizar `contratos.md` | Recoge los seis puntos: 400 de los cuatro listados con su causa, 409 del propio rol, regla del 405, los 409 de la sección 10, número de serie por cliente y 401 de las cuentas sin rol. El encabezado cita la 1.4.5 y las dos decisiones posteriores. Probó con peticiones reales el 400 y el 405; el resto lo comparó con el código y el contrato | **Aceptada.** Leí el diff completo: solo tocó `contratos.md` y cumple las decisiones |

### Dudas de back-arquitecto (pendientes de **Cristian**)
| Duda | Nota |
| --- | --- |
| Código del 401 en el inicio de sesión de una cuenta sin rol | La tabla 5.4 solo tiene `CREDENCIALES_INVALIDAS` y `SESION_EXPIRADA`. `contratos.md` dice solo «401». Recomendación del orquestador: `CREDENCIALES_INVALIDAS`, el único que 8.2 prevé para esa ruta |
| Qué responde el resto de la API a una sesión sin rol (un superusuario que entró por el panel) | Hoy, 403 en los endpoints con permiso |
| `?activo=x` en servicios y usuarios se ignora y responde 200, aunque el contrato dice que un filtro no válido da 400 | Si debe ser 400, lo corrige Bryan |
| `contratos.md` 5.5 no dice que `valor` admite `null` ni cuándo `variacion` es `null` | No estaba en el encargo; el agente espera autorización |

Avisos de back-arquitecto:
- **Bryan:** al corregir `_revisar_serie_libre`, revisar también la edición que solo cambia el `cliente`; el texto de ayuda de `numeroSerie` en `clientes/serializers.py` dice «Único» y sale en el contrato.
- **Cristian, para el documento técnico:** 6.1, 8.2 y la sección 10 no recogen las decisiones nuevas; la tabla de equipos del documento del frontend dice «Único».
- Al fusionar las dos ramas hay que regenerar `openapi.yaml`.

### Respuestas de Cristian a las dudas de back-arquitecto
| Duda | Decisión de **Cristian** |
| --- | --- |
| Código del 401 de una cuenta sin rol | `CREDENCIALES_INVALIDAS`, con el mismo mensaje de siempre |
| Sesión sin rol en el resto de la API | 403 `SIN_PERMISO`. Se queda así |
| Filtro `activo` no válido (servicios y usuarios) | Debe dar 400, como dice el contrato. **Defecto bajo para Bryan**; no bloquea esta vuelta: se corrige después de la segunda vuelta de QA, con lo que QA encuentre |
| `contratos.md` 5.5 | Autorizado: `valor` admite `null`; `variacion` es `null` en `ordenesAbiertas`, `cotizacionesPendientes`, `listasParaEntregar`, `fechaVencida`, `misAbiertas`, `misUrgentes`, `porDiagnosticar` y `enReparacion` |

Aviso de Bryan, transmitido por Cristian: `test_el_numero_de_serie_es_unico` supone una serie global y debe probar la serie por cliente. Ya estaba en el encargo de back-base-datos; se revisa en su entrega.

Se devuelve `contratos.md` a back-arquitecto para que recoja las cuatro respuestas.

**Segunda vuelta de back-arquitecto:** `contratos.md` recoge las cuatro respuestas. Comprobó con peticiones reales que nueve endpoints con permiso dan 403 a una sesión sin rol, y que los ocho indicadores existen con ese nombre. Solo `misAbiertas` calcula todavía `variacion` (Bryan). El orquestador leyó los cambios: **aceptada**.

Duda nueva, pendiente de **Cristian**: `POST /api/auth/logout/` con una sesión sin rol responde 204 y la cierra, no 403. Recomendación: dejarlo así, para que esa sesión se pueda cerrar.

Aviso para el documento técnico (Cristian): el ejemplo de 11.1 pone `variacion: 0.12` en `ordenesAbiertas`, que siempre es `null`.

| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| back-base-datos | Serie por cliente, contraseña en el panel, fábrica de usuarios y `serialized_rollback` | Migración `0002_serie_unica_por_cliente` con el mensaje pedido, declarada con expresiones para que DRF no altere la API. El panel muestra el mensaje junto al campo, también en los equipos en línea, en vez de un 500. `test_el_numero_de_serie_es_unico` pasó a probar la serie por cliente. La ruta de contraseña del panel ya respondía 403; agregó el GET a la cuenta propia. La fábrica genera usuarios que no se parecen a las contraseñas de las pruebas con ningún contador. `serialized_rollback` ya estaba en sus dos clases. 11 pruebas nuevas | **Aceptada.** Leí el diff completo: está en su espacio, cumple las decisiones y no conectó `panel.py` |

### Comprobación final del orquestador
Con los cambios de los dos agentes juntos, contra PostgreSQL y con la configuración de pruebas: **719 pruebas; fallan las mismas 9 de la línea base** (15 fallos con subcasos), todas del área de Bryan. ruff limpio (159 archivos), `check` en dev y test, `makemigrations --check` sin cambios y contrato idéntico, sin advertencias. No repetí la migración hacia atrás, SQLite, `seed_demo` ni `preparar_demo`: los comprobó el agente.

### Avisos
- **Bryan (back-crud, grupo clientes):** `_revisar_serie_libre` debe filtrar por el cliente que resulta de la edición, también si solo cambia `cliente`; usar el mensaje nuevo (`MENSAJE_SERIE_REPETIDA_DEL_CLIENTE` en `clientes/models.py`); y corregir el texto de ayuda de `numeroSerie`, que cambia el contrato.
- **Bryan (back-autenticacion y back-reportes):** 401 `CREDENCIALES_INVALIDAS` en el inicio de sesión sin rol, 401 `SESION_EXPIRADA` en `me`, y `misAbiertas` con `variacion: null`.
- **QA (segunda vuelta):** agregar `serialized_rollback = True` a sus dos `TransactionTestCase`; el filtro `activo` no válido que responde 200 es un defecto bajo ya conocido.
- **Cristian:** correr `migrate` en la base de desarrollo. Regresar de 0002 a 0001 falla si dos clientes ya comparten una serie.

### Dudas pendientes de **Cristian**
- `logout` con una sesión sin rol: ¿se queda en 204? Recomendación: sí.
- En el panel, una serie en minúsculas que no se repite se rechaza con un mensaje genérico en vez de pasar sola a mayúsculas. Ya ocurría antes. ¿Se corrige en la siguiente sesión, junto con la conexión de `panel.py`?

### Cierre de la sesión
Las correcciones pedidas a plataforma están hechas y revisadas. No se lanzó a QA. El paso 4 sigue abierto. Falta:
1. Cristian revisa y hace los commits de esta sesión, sin la suite de QA (`backend/tests/` y `docs/qa/`), que por su decisión espera a las correcciones de Bryan.
2. Bryan termina lo de los avisos y Cristian fusiona su rama.
3. Con esa rama integrada, back-base-datos conecta `panel.py` en `admin.py` (QA-03) y se regenera el contrato.
4. Segunda vuelta de back-qa-seguridad.

## Tercera sesión del 11 de diciembre de 2026

**Paso:** 4, última corrección antes de la segunda vuelta de QA. **Estado:** abierto.

### Puerta
Abierta: el paso 3 está en main. La vuelta de correcciones de Bryan (QA-02, 06, 08, 09, 11 y 14, serie por cliente, cuentas sin rol y `misAbiertas`) ya está fusionada en main (a34ae72) y esta rama la trae integrada (fa25289).

### Línea base
Informada por Cristian: suite completa contra PostgreSQL con 762 pruebas; solo fallan las 3 `qa03`. Contrato idéntico y sin advertencias.

### Respuestas de Cristian a las dudas de la sesión anterior
| Duda | Decisión de **Cristian** |
| --- | --- |
| `POST /api/auth/logout/` con una sesión sin rol | Se queda en 204 |
| Una serie en minúsculas que el panel rechaza | Se corrige ahora: se guarda en mayúsculas |

### Agentes lanzados
Solo back-base-datos: conectar `panel.py` en `apps/cuentas/admin.py` (QA-03) y corregir la serie en minúsculas del panel. Resultado más abajo.

| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| back-base-datos | QA-03 y serie en minúsculas en el panel | Conectó `panel.py` en `admin.site` con las tres asignaciones pedidas. El formulario del equipo pasa la serie a mayúsculas antes de validar, en la ficha y en los equipos en línea, y mide el máximo de 60 sobre lo que se guarda. Un superusuario sin rol entra por el formulario real; `password_change/` y `password_change/done/` dan 404. 5 pruebas nuevas, dos ampliadas y una renombrada | **Aceptada.** Leí el diff completo: solo tocó `admin.py` y `tests/test_modelos.py` de clientes y de cuentas. `panel.py` y `backend/tests/` siguen igual |

### Comprobación final del orquestador
Suite completa contra PostgreSQL, con `backend/tests/` y la configuración de pruebas: **767 pruebas, 0 fallas** (762 más 5 nuevas); pasan las 3 `qa03`. `ruff check` y `ruff format --check` limpios (163 archivos), `check` sin problemas, `makemigrations --check` sin cambios y contrato idéntico, sin advertencias.

### Defectos
QA-03 corregido; lo cierra QA en su segunda vuelta.

### Duda resuelta
| Duda | Decisión de **Cristian** |
| --- | --- |
| El encabezado del panel todavía muestra el enlace «Cambiar contraseña», que ahora lleva al 404 | Se queda así. Es un límite conocido y solo estético: la ruta responde 404 |

### Avisos
- El panel no revisa el mínimo de 4 caracteres ni el formato de la serie: el documento lo deja a los serializers. Ya era así.
- **QA (segunda vuelta):** siguen los avisos de la sesión anterior (`serialized_rollback = True` en sus dos `TransactionTestCase` y el filtro `activo` no válido como defecto bajo ya conocido). `logout` sin rol se queda en 204.
- **QA (segunda vuelta):** el enlace «Cambiar contraseña» del encabezado del panel **no es un defecto**: es un límite conocido, aceptado por Cristian.

### Cierre de la sesión
Las correcciones de plataforma están hechas y revisadas. No se lanzó a QA. El paso 4 sigue abierto. Falta:
1. Cristian revisa y hace los commits de esta sesión, sin `backend/tests/` ni `docs/qa/`, que se suben al terminar QA.
2. Segunda vuelta de back-qa-seguridad, en otra sesión, con su veredicto.

Sin dudas pendientes. Sesión cerrada.

## Cuarta sesión del 11 de diciembre de 2026

**Paso:** 4, segunda vuelta de back-qa-seguridad. **Estado:** abierto.

### Puerta
Abierta: el paso 3 está en main (a34ae72) y `backend-plataforma` (45c5670) contiene main más las correcciones de plataforma. `backend/tests/` y `docs/qa/` siguen sin commit, como estaba acordado. PostgreSQL 16.16 responde.

### Línea base
La comprobada al cerrar la sesión anterior: 767 pruebas contra PostgreSQL, 0 fallas.

### Decisiones de Cristian que faltaban en esta bitácora
| Asunto | Decisión de **Cristian** |
| --- | --- |
| Cierre de sesión del panel | No se registra en la bitácora de seguridad |
| Intentos rechazados durante un bloqueo (duda D del reporte) | No se registran uno por uno |
| `charset` que no es de texto con parámetros en la dirección (500 dentro de Django) | Límite conocido; se anota y no es defecto |

### Agentes lanzados
Solo back-qa-seguridad. Resultado más abajo.

| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| back-qa-seguridad | Segunda vuelta: 14 defectos, pruebas que faltaban, revisiones automáticas y veredicto | **Aprobado**, con cero críticos y cero altos abiertos. QA-01 a QA-14 corregidos y comprobados. 34 pruebas nuevas (la suite transversal pasa de 135 a 169), `serialized_rollback = True` en sus dos clases. Cuatro defectos nuevos: 2 medios y 2 bajos | **Aceptada**, con la gravedad de QA-18 pendiente de Cristian. Solo tocó `backend/tests/` y `docs/qa/` |

### Comprobación final del orquestador
- Suite completa contra PostgreSQL: **801 pruebas, 0 fallas, 6 fallas esperadas** (defectos abiertos). El orden al azar y el inverso los corrió solo el agente, con el mismo resultado.
- Cobertura de los archivos de 13.4: entre 98 % y 100 % (mínimo 80 %).
- `ruff check` y `ruff format --check` limpios (165 archivos); `makemigrations --check` sin cambios; contrato idéntico y sin advertencias.
- `pip-audit` sin fallas conocidas; `bandit` con 0 altos, 0 medios y 2 bajos ya conocidos.
- Corrí las 6 pruebas de los defectos abiertos sin la marca de falla esperada: fallan por la causa que dice el reporte. Leí el reporte, las pruebas nuevas y la causa de QA-18 en el código.

### Defectos nuevos (abiertos)
| Defecto | Gravedad | Qué pasa | Dueño | Área |
| --- | --- | --- | --- | --- |
| QA-15 | Bajo | `?activo=x` en servicios y usuarios responde 200 y debe dar 400. En usuarios también se ignoran `1` y `0` | back-crud (catálogo) y back-autenticacion | Funcionalidades |
| QA-16 | Medio | Un reporte en JSON con `Accept` de PDF o Excel responde 406 y debe dar 200 (11.2 y 20). Al corregir hay que ajustar `test_el_json_sigue_negociando_con_accept` | back-reportes | Funcionalidades |
| QA-17 | Bajo | Un carácter no válido se explica en inglés | back-arquitecto | Plataforma |
| QA-18 | Medio, **por confirmar** | `registrar_orden` no bloquea el equipo. Si al mismo tiempo lo borran, el alta responde 500; si le cambian el cliente, la orden queda con el cliente nuevo, que la ve | back-flujo-ordenes | Funcionalidades |

Aviso para Bryan, que le pasa **Cristian**: QA-15, QA-16 y QA-18. Sus pruebas llevan `expectedFailure`: al corregir, la revisión automática queda en rojo con «unexpected success» hasta que QA quite la marca. La corrección y el cambio de la prueba tienen que fusionarse juntos.

### Dudas pendientes de **Cristian**
| Duda | Recomendación |
| --- | --- |
| Gravedad de QA-18. Crítico es «alguien ve datos ajenos», y en el segundo caso el cliente nuevo ve una orden que no es suya. QA lo deja en medio: hacen falta dos personas del personal sobre el mismo equipo en el mismo instante, y el resultado es igual que cambiar primero el cliente y registrar después, que está permitido. Si es crítico, el veredicto pasa a «no aprobado». Nota del orquestador: después, la API ya no deja regresar el equipo (409) | Dejarlo en medio y corregirlo antes del paso 7: basta bloquear el equipo al registrar la orden |
| H. Quien no tiene acceso al panel y escribe ahí su contraseña correcta es rechazado sin registro, y su contador se reinicia | Registrarlo como `login_fallido` con origen `panel` |
| A, C, E y G de la primera vuelta siguen sin decisión | Las del reporte, sección 9 |

### Avisos
- **Cristian, para el documento técnico:** la 1.4.5 todavía no recoge la serie por cliente, las cuentas sin rol ni los ocho indicadores con `variacion` nula.
- **Sin probar:** la copia de la matriz de permisos del frontend (`frontend/` no está en esta rama), Nginx, Gunicorn y `prod.py` (paso 7), la diferencia de tiempo de la recuperación y `crear_administrador` a mano en una terminal.

### Cierre de la sesión
La entrega está revisada. El paso 4 queda **listo para fusionar si Cristian confirma QA-18 como medio**. Falta:
1. Cristian confirma la gravedad de QA-18.
2. Cristian revisa, hace los commits (esta vez con `backend/tests/` y `docs/qa/`) y fusiona en main.
3. El paso 6 del frontend se abre cuando esto esté en main y el QA del frontend apruebe con datos simulados.

### Decisiones de Cristian sobre los defectos y las dudas de la segunda vuelta
| Asunto | Decisión de **Cristian** |
| --- | --- |
| QA-18 | **Medio.** Hacen falta dos personas del personal sobre el mismo equipo en el mismo instante; ni un cliente ni alguien de fuera lo provoca. Se corrige en la próxima vuelta de Bryan, no hasta el paso 7 |
| H. Contraseña correcta en el panel de alguien sin acceso | Se registra como `login_fallido` con origen `panel`. Defecto **QA-19**, bajo, de back-autenticacion |
| A. `recuperar/` y `recuperar/confirmar/` sin token de seguridad | No es defecto: son la excepción, porque un formulario trampa no gana nada con ellas. Se aclara en 15.7 del documento técnico |
| C. Contador de la IP | Un acceso correcto reinicia **solo** el contador del usuario, no el de la IP. Defecto **QA-20**, medio (lo frena el límite de 10 por minuto), de back-autenticacion, con su prueba marcada como falla esperada. Cambia 8.3 del documento técnico |
| E. Diferencia de tiempo al pedir la recuperación | Límite conocido; se acepta para la revisión local |
| G. Tope del costo final | Límite conocido; se acepta: una cotización de más de 100,000 no es un caso real del taller |

Se vuelve a llamar a back-qa-seguridad solo para la prueba de QA-20 y para llevar estas decisiones al reporte.

### Encargo corto a back-qa-seguridad
| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| back-qa-seguridad | Prueba de QA-20 y decisiones de Cristian en el reporte | Prueba `qa20`, con `expectedFailure`. QA-19, reproducido y sin prueba en la suite. Reporte actualizado; la sección 9 queda sin dudas abiertas | **Aceptada.** Leí los dos cambios completos. Corrí la suite contra PostgreSQL: **802 pruebas, 0 fallas, 7 fallas esperadas**; ruff limpio. Sin la marca, `qa20` falla por su causa: el fallo 20 de la IP responde 401 en vez de 429 |

El orden al azar, el inverso, la cobertura, `pip-audit`, `bandit`, las migraciones y el contrato vienen de la corrida anterior (801 pruebas). Desde entonces solo cambió una prueba de QA.

### Defectos abiertos al cerrar
Esta tabla sustituye a la anterior.

| Defecto | Gravedad | Dueño | Área |
| --- | --- | --- | --- |
| QA-15 | Bajo | back-crud (catálogo) y back-autenticacion | Funcionalidades |
| QA-16 | Medio | back-reportes | Funcionalidades |
| QA-17 | Bajo | back-arquitecto | Plataforma |
| QA-18 | Medio | back-flujo-ordenes | Funcionalidades |
| QA-19 | Bajo | back-autenticacion | Funcionalidades |
| QA-20 | Medio | back-autenticacion | Funcionalidades |

La escala de la ficha de QA pone «evitar el bloqueo» como ejemplo de alto. QA-20 queda en medio por decisión de **Cristian**: lo frena el límite de 10 por minuto, cada cuenta conserva su bloqueo y el código hacía lo que 8.3 decía hasta hoy.

### Avisos
- **Bryan, por medio de Cristian:** QA-15, QA-16, QA-18, QA-19 y QA-20 van en su próxima vuelta.
  - QA-20: no basta con quitar el reinicio. El acceso correcto también aparta un lugar en el contador de la IP y debe liberarlo; si no, 20 accesos correctos desde el mostrador bloquearían a todos.
  - QA-19: el rechazo también reinicia el contador del usuario. La decisión de Cristian solo habla del registro.
  - Todos menos QA-19 tienen pruebas con `expectedFailure`: QA quita la marca en la misma fusión que la corrección; si no, la revisión automática queda en rojo.
- **Plataforma:** QA-17 va en la próxima vuelta de back-arquitecto. Después, QA comprueba las correcciones y vuelve a correr toda la suite.
- **Cristian, para el documento técnico:** 8.3 (contador de la IP), 15.7 (excepción del token de seguridad) y lo que ya estaba pendiente: serie por cliente, cuentas sin rol y los ocho indicadores.

### Cierre de la sesión
**Veredicto de QA: aprobado**, con cero críticos y cero altos abiertos. Sin dudas pendientes. El trabajo del paso 4 está terminado y revisado; el paso queda cerrado cuando esté en main. Falta:
1. Cristian revisa, hace los commits con `backend/tests/`, `docs/qa/` y esta bitácora, y fusiona en main.
2. Cristian avisa a Bryan y a Daniel. El paso 6 del frontend se abre con esto en main y el QA del frontend aprobado con datos simulados.

Sesión cerrada.

## Sesión del 12 de diciembre de 2026

**Paso:** 4, vuelta corta posterior al cierre, pedida por **Cristian**: corregir QA-17, el único defecto abierto de plataforma. **Estado:** terminada, pendiente de fusionar en main.

### Puerta
Abierta: el paso 4 está en main. `main` y `backend-plataforma` están en el mismo commit (c6e4310), con el documento técnico 1.4.6 y sin cambios locales. PostgreSQL responde.

### Agentes lanzados
1. back-arquitecto: QA-17 y `contratos.md` al día con la 1.4.6. Sin tocar `backend/tests/`.
2. back-qa-seguridad, solo cuando se acepte lo anterior: comprobar QA-17, quitar su marca, actualizar el reporte y correr toda la suite.

### Entregas
| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| back-arquitecto | QA-17 y `contratos.md` al día con la 1.4.6 | El manejador común (`apps/core/errores.py`) explica en español el medio carácter y el carácter nulo, en cualquier campo. También corrige un **500** con la misma causa que QA no había visto: medio carácter en un campo de opciones (`tipo`, `rol`, `especialidad`). 7 pruebas nuevas. `contratos.md` cita la 1.4.6 y marca QA-15, 16, 18, 19 y 20 como abiertos | **Aceptada.** Leí el código, las pruebas y los cambios de `contratos.md`. Suite contra PostgreSQL: 809 pruebas, 0 fallas, 6 fallas esperadas y el «unexpected success» previsto de QA-17. Ruff limpio, sin migraciones pendientes, contrato idéntico y sin advertencias |

### Decisiones
| Asunto | Decisión de **Cristian** |
| --- | --- |
| Texto del mensaje de QA-17, que el documento no fija | Para los dos casos (medio carácter y carácter nulo): «El texto tiene un carácter que no es válido. Revísalo y escríbelo de nuevo.». Sustituye al propuesto por back-arquitecto («Bórralo y…») |
| 500 en los campos de opciones | Se anota como corregido junto con QA-17, sin defecto aparte |

Se devuelve a back-arquitecto solo para cambiar el texto. back-qa-seguridad, ya lanzado, comprueba con el texto final.

| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| back-arquitecto | Cambiar el texto del mensaje de QA-17 | Texto final en `errores.py`, sus pruebas y `contratos.md`. 120 pruebas de `apps.core` pasan contra PostgreSQL | **Aceptada.** Comprobé que el texto anterior ya no aparece en el código ni en `contratos.md`. La suite completa se corre al entregar QA |
| back-qa-seguridad | Comprobar QA-17 con el texto final | **QA-17 corregido; el veredicto sigue en aprobado.** Mandó las mismas 3,290 peticiones a la versión anterior y a la corregida: antes, 36 respuestas 500 en 12 campos de opciones; ahora, ninguna, y los demás errores no cambian. Quitó la marca de `qa17`, reforzó la prueba y actualizó el reporte. Sin defectos nuevos | **Aceptada.** Leí los dos cambios. Solo tocó `backend/tests/test_errores.py` y `docs/qa/` |

### Comprobación final del orquestador
- Suite completa contra PostgreSQL: **809 pruebas, 0 fallas, 6 fallas esperadas**, todas de funcionalidades: QA-15 (2), QA-16, QA-18 (2) y QA-20.
- `ruff check` y `ruff format --check` limpios (166 archivos); `makemigrations --check` sin cambios; contrato idéntico y sin advertencias.
- No se repitieron el orden al azar, el inverso, la cobertura, `pip-audit` ni `bandit`.

### Defectos abiertos al cerrar
Ninguno de plataforma. Siguen QA-15, QA-16, QA-18, QA-19 y QA-20, del área de funcionalidades (Bryan). Sin defectos nuevos que enviar.

### Duda resuelta al cerrar
| Duda | Decisión de **Cristian** |
| --- | --- |
| El carácter **nulo** en un campo de opciones (`tipo`, `rol`…) no da el texto de QA-17: responde 400 con «"…" no es una elección válida.» | Se queda así: está en español y con el formato de 5.4 |

### Avisos
- **Cristian, para el documento técnico:** la sección 21 todavía lista QA-17 como abierto, y 5.4 no recoge el texto del mensaje.
- **Próxima vuelta de back-arquitecto:** quitar de `contratos.md` los restos de la fase B1 sobre los marcadores 501 (secciones 1 y 6).
- **Próxima vuelta de QA:** el último párrafo del reporte dice que el documento 1.4.5 no recoge varias decisiones; la 1.4.6 ya las recoge.

### Cierre de la sesión
El trabajo está terminado y revisado. Falta que Cristian revise, haga los commits y fusione en main. Sin dudas pendientes. La corrección y la prueba de QA sin la marca deben fusionarse juntas. Sesión cerrada.


## Sesión del 12 de diciembre de 2026: comprobación de los defectos de funcionalidades

**Paso:** 4, vuelta de QA pedida por **Cristian** para cerrar QA-15, QA-16, QA-18, QA-19 y QA-20. **Estado:** terminada, pendiente de fusionar en main.

### Puerta
Abierta: el paso 4 está en main. `backend-plataforma` (6233bfe) incluye `origin/main` y `origin/backend-funcionalidades`. Las correcciones de Bryan todavía **no están en main**: por indicación de Cristian se comprueban aquí, para que entren junto con las pruebas sin la marca.

Corrida del orquestador antes de lanzar a QA, contra PostgreSQL: **824 pruebas, 0 fallas y 6 «unexpected success»**: `qa15` (2), `qa16`, `qa18` (2) y `qa20`. Es lo previsto.

### Decisiones de Cristian
Ninguna es un defecto.

| Asunto | Decisión de **Cristian** |
| --- | --- |
| Valores del filtro `activo` | Acepta `true`, `false`, `1` y `0`; otro valor da 400. El contrato lo sigue declarando booleano |
| Mensaje de error de `activo` | Puede ser distinto en servicios y en usuarios |
| Contador de la IP con accesos simultáneos | Puede bloquearse con 19 fallos en vez de 20, pero nunca deja pasar más de 20. Es un límite conocido |

Cierran las dudas que la bitácora de funcionalidades dejó abiertas sobre QA-15 y QA-20.

### Agentes lanzados
1. back-qa-seguridad: comprobar los cinco defectos, quitar las marcas, agregar la prueba de QA-19, llevar las decisiones al reporte y correr todas las revisiones.

### Entrega
| Agente | Resultado | Revisión del orquestador |
| --- | --- | --- |
| back-qa-seguridad | **Aprobado, sin defectos abiertos ni nuevos.** Comparó los cinco defectos con el código anterior (`c6e4310`) y el corregido. Quitó las 6 marcas `expectedFailure`, reforzó las pruebas de QA-15 y QA-16 y agregó tres: `qa19` y dos de `qa20`. Actualizó el reporte con las decisiones de Cristian. La copia de la matriz de permisos del frontend es idéntica a la del código | **Aceptada.** Leí los cambios de las pruebas y del reporte. Solo tocó `backend/tests/` y `docs/qa/`. No repetí la comparación con `c6e4310` ni la de la matriz: vienen de su reporte |

### Comprobación final del orquestador
Corrida por mi cuenta, con los archivos definitivos:
- Suite completa contra PostgreSQL: **827 pruebas, 0 fallas, 0 fallas esperadas y 0 éxitos inesperados**, en orden normal y al azar (semilla 4242; QA usó la 20261212).
- Cobertura de 13.4: todos los archivos entre 98 % y 100 % (mínimo 80 %).
- `pip-audit` sin fallas conocidas. `bandit`: 0 altos, 0 medios y 2 bajos, los mismos de antes.
- `ruff check` y `ruff format --check` limpios (167 archivos); `makemigrations --check` sin cambios; contrato idéntico y sin advertencias.

### Defectos
QA-15, QA-16, QA-18, QA-19 y QA-20: **corregidos y comprobados**. No queda ningún defecto abierto en el backend.

### Dudas resueltas al cerrar
Las dos se quedan como están. Son límites conocidos, no defectos, y ya están en la sección 12 del documento técnico 1.4.7.

| Duda | Decisión de **Cristian** |
| --- | --- |
| I. En usuarios, `?activo=%20true` filtra y `?activo=%20` responde 200 sin filtrar; servicios da 400 en los dos. Además, si `activo` y `orden` fallan a la vez, usuarios solo explica `orden` | Se queda así: no expone datos |
| J. El límite aceptado habla de 19 fallos, que es con **un** acceso correcto en curso. Con varios en el mismo instante, el bloqueo se adelanta uno por cada uno: con 3, al fallo 17; con 10, al 10. Nunca pasan más de 20 | Se acepta también: el bloqueo solo se adelanta y nunca deja pasar más de 20 |

### Avisos
- **Documento técnico:** Cristian lo actualizó a la 1.4.7, todavía sin commit. Ya da por corregidos QA-15 a QA-20 y recoge los límites nuevos.
- **Próxima vuelta de QA:** el reporte cita la 1.4.6 y todavía lista como abiertas las dudas I, J y K (9.1). I y J ya están resueltas aquí; de K solo queda `contratos.md`.
- **Próxima vuelta de back-arquitecto:** `contratos.md` (5.1, 5.2, 5.3 y 5.5) todavía los da por abiertos. Sigue pendiente quitar los restos de los marcadores 501.
- **Revisión automática:** el frontend tiene una prueba que vigila su copia de la matriz de permisos, pero la revisión automática solo compila el frontend y no la corre. Es de back-despliegue; lo decide Cristian.

### Cierre de la sesión
El trabajo está terminado y revisado. Falta que Cristian revise, haga los commits y fusione `backend-plataforma` en main: la rama lleva juntas las correcciones de Bryan y las pruebas sin la marca. Después avisa a Bryan y a Daniel. Sin dudas pendientes. Sesión cerrada.

## Sesión del 12 de diciembre de 2026: pruebas del frontend en la revisión automática

Área: plataforma del backend. La ejecuta **Cristian**. Vuelta corta de back-despliegue; **no es el paso 7**, que sigue sin abrirse.

### Puerta
Abierta: `backend-plataforma` coincide con `origin/main` (c2f139e), que ya contiene la revisión automática del paso 0 y el frontend con sus pruebas.

### Decisiones de Cristian
- La revisión automática del frontend corre también las pruebas (`npm test`) después de compilar, con Node 22, una sola vez, y falla si alguna falla. Resuelve el aviso «Revisión automática» de la sesión anterior.
- No cambia nada más del flujo, ni del backend, ni del compose.

### Agentes lanzados
1. back-despliegue: agregar ese paso en `.github/workflows/ci.yml` y comprobarlo con el frontend de main.

### Entrega
| Agente | Resultado | Revisión del orquestador |
| --- | --- | --- |
| back-despliegue | Agregó el paso «Correr pruebas» (`npm test`) después de «Compilar» en el trabajo del frontend. Son dos líneas; no tocó nada más | **Aceptada** a la primera |

### Comprobación final del orquestador
Corrida por mi cuenta, en una copia limpia de `origin/main` (c2f139e) con Node 22.23.1 y `CI=true`:
- `ci.yml` es YAML válido, el paso nuevo es el último del trabajo del frontend y este sigue con Node 22.
- `npm ci` y `npm run build` terminan bien. `npm test`: 16 archivos, **261 pruebas aprobadas**; corre una vez (`vitest run`) y termina solo con código 0.
- Con una prueba que falla a propósito, solo en la copia, `npm test` termina con código 1: la revisión fallaría.
- No se corrieron las pruebas del backend: no cambió nada suyo.

### Defectos
Ninguno.

### Pendientes
- **Ver la revisión automática en GitHub:** solo se comprobó en local; correrá allá cuando Cristian suba la rama.
- **Documento técnico, sección 14.3 (integración continua):** todavía dice «Frontend: `npm ci` → `npm run build`». Falta agregar `npm test`. Lo decide y lo actualiza Cristian.

### Cierre de la sesión
El encargo está terminado y revisado. Falta que Cristian revise, haga el commit, suba la rama y la fusione en main. El paso 7 sigue sin abrirse. Sesión cerrada.

## Sesión del 14 de diciembre de 2026: paso 7

**Paso:** 7 (despliegue, segundo tiempo, y pasada final de QA y seguridad). Área: plataforma del backend. La ejecuta **Cristian**.

**El paso 7 se hizo de corrido, por tiempos,** en una sola sesión y por decisión de Cristian: primero el despliegue, después la pasada final de QA y seguridad y al final el ensayo general.

### Puerta
Abierta: el paso 6 está en main (a7b9470, igual a `origin/main` y a `backend-plataforma`). QA del backend está aprobada sin defectos abiertos. QA del frontend aprobó el paso 6 contra la API real, con 8 defectos bajos abiertos.

### Decisiones de Cristian al abrir
- El frontend de los contenedores se compila con `VITE_DATOS=api`.
- Los secretos se generan en esta computadora y nunca entran al repositorio.
- El compose nuevo puede reutilizar o reemplazar la base y el Mailpit de desarrollo, pero ningún volumen se borra sin preguntarle.
- QA puede usar Playwright para Python desde `~/qa-venv`, fuera del repositorio.
- Los defectos altos o críticos se corrigen con su dueño; los bajos se anotan sin corregir. Si un defecto es del frontend, se le avisa a Cristian antes de tocarlo.

### Agentes lanzados
1. back-despliegue: segundo tiempo (15.8 y 14.3).

### Instrucciones de Cristian para trabajar sin él
Las dio durante esta sesión, con back-despliegue ya trabajando:
- No detenerse a preguntarle. Si hace falta una decisión, se elige la opción más segura y que se pueda deshacer, y se anota como «decidida por el orquestador, pendiente de confirmar por Cristian».
- Sin él no se hace: borrar volúmenes o datos, borrar archivos fuera del espacio propio, tocar código del frontend, ni commits o push.
- Lo que se trabe más de 20 minutos se anota con el error completo, se salta y se sigue con lo demás.
- Al terminar o quedar sin salida, la bitácora lleva un resumen final: qué quedó listo, qué falta, qué decisiones se tomaron y qué tiene que revisar.

| Decisión | Quién decidió |
| --- | --- |
| La prohibición de borrar volúmenes incluye los de prueba: cada prueba «sin volúmenes previos» usa un nombre de proyecto nuevo, y los volúmenes que queden se listan aquí para que Cristian los borre | **Decidida por el orquestador, pendiente de confirmar por Cristian** |

### Entrega de back-despliegue
| Agente | Resultado | Revisión del orquestador |
| --- | --- | --- |
| back-despliegue | Contenedores de la API y de Nginx, `prod.py`, secretos generados en la computadora, plan B de Linux probado, guía y guion. Reporta todos los criterios del segundo tiempo cumplidos, salvo el ensayo general. `ci.yml` no cambió: en una copia comprobó que falla con una prueba rota y con un contrato distinto | Leí todos los archivos contra 14.3, 12 y la sección 20. Por mi cuenta: `check --deploy` con `prod.py` da solo W004, W008, W012 y W016 (HTTPS); `ruff` limpio; sin migraciones pendientes; contrato idéntico. Una corrección devuelta: la guía decía que el equipo no tiene computadora con Windows |

Fallas que encontró y corrigió en su espacio: las fotos no se guardaban por el dueño del volumen `media`, y las de más de 2.5 MB no se veían por la etiqueta de SELinux. SELinux sigue activo.

**Volúmenes borrados antes de que llegara la instrucción de Cristian.** El aviso de no borrar ninguno le llegó al agente cuando ya había terminado. Entre las 04:09 y las 04:24 borró, con el permiso que le había dado el orquestador al lanzarlo, los volúmenes de prueba que él mismo creó: `datos_db`, `media` y `static` de los proyectos `tecnofix-prueba` (tres veces), `tecnofix-revision` y `tecnofix-accidente`. Solo tenían datos de demostración. También borró sus copias de prueba, y al recrear el Mailpit de desarrollo se perdieron sus correos. `tecnofix_datos_db` está intacto: creado el 8 de diciembre, con 46 órdenes.

**Decisiones de back-despliegue, pendientes de confirmar por Cristian:**
1. El 8080 se abre solo en la propia computadora: no se entra desde otro equipo de la red.
2. La revisión usa el proyecto `tecnofix-revision`, con volúmenes propios; `MODO_DESPLIEGUE` en `deploy/.env` elige los puertos. Los comandos publicados no cambian. Resuelve el pendiente del puerto 5432 del paso 0.
3. El 1025 no se publica en la revisión.
4. La API no arranca con el `deploy/.env` de desarrollo, para que `preparar_demo` no borre esa base.
5. Mailpit fijo en v1.34.1 (pendiente del paso 0) y Nginx en 1.30.

**Entrega aceptada** tras la corrección de la guía. Suite corrida por el orquestador contra PostgreSQL, con `prod.py` ya en el repositorio: **827 pruebas, 0 fallas**. No repetí las pruebas de contenedores del agente: las comprueban QA y el ensayo general.

### Agentes lanzados (segundo tiempo de la sesión)
2. back-qa-seguridad: pasada final (`check --deploy`, suite contra PostgreSQL y guion de la sección 12 contra el 8080).

| Decisión | Quién decidió |
| --- | --- |
| «El guion de la sección 12» se lee así: los controles de seguridad de la sección 12 y el guion de la demo de 14.3 (sección 4 de la guía), los dos contra el 8080 | **Decidida por el orquestador, pendiente de confirmar por Cristian** |
| QA trabaja en una copia, con el proyecto `tecnofix-qa` y volúmenes nuevos que se conservan | **Decidida por el orquestador, pendiente de confirmar por Cristian** |

### Entrega de back-qa-seguridad: pasada final
| Agente | Resultado | Revisión del orquestador |
| --- | --- | --- |
| back-qa-seguridad | **Aprobado: 0 críticos, 0 altos, 1 medio y 3 bajos.** `check --deploy` con solo las cuatro advertencias de HTTPS; 828 pruebas sin fallas contra PostgreSQL (827 más una nueva); controles de la sección 12 y guion completo contra el 8080. Reporte en `docs/qa/backend/reporte-b5.md` | **Aceptada.** Leí la prueba nueva (compara la matriz de permisos con la copia del frontend), corrí su archivo (10 pruebas, bien) y `ruff`. Los secretos de su copia no aparecen en ningún archivo del repositorio. No repetí sus ataques ni su recorrido |

### Defectos de la pasada final
Ninguno es alto ni crítico: se anotan **sin corregir**. Ninguno es del frontend.

| Defecto | Gravedad | Dueño | Qué pasa |
| --- | --- | --- | --- |
| QA-21 | Medio | back-autenticacion (área de Bryan) | Los límites de 10 accesos por minuto y 5 recuperaciones por hora se pasan con peticiones simultáneas. El bloqueo por intentos fallidos sí es exacto. Viene de antes del paso 7 |
| QA-22 | Bajo | back-despliegue | Por `http://127.0.0.1:8080` la página abre, pero el acceso da 403. Hay que usar `http://localhost:8080` |
| QA-23 | Bajo | back-despliegue | La guía no avisa que `preparar_demo` no quita bloqueos ni límites: un ensayo puede dejar una cuenta bloqueada en la demo |
| QA-24 | Bajo | back-flujo-ordenes (área de Bryan) | «El archivo enviado está vació.», texto de la traducción de Django REST Framework |

Observaciones sobre el frontend, que no son defectos: «Mis órdenes» no se actualiza al pulsar el menú si ya se está ahí, y el paquete compilado trae nombres y correos de cuatro cuentas de demostración, sin contraseñas.

| Decisión | Quién decidió |
| --- | --- |
| QA-21 se queda en medio, con el criterio de QA-20: no permite probar más contraseñas. **Si Cristian lo considera alto, el veredicto pasa a no aprobado hasta corregirlo** | Propuesta de QA, **decidida por el orquestador, pendiente de confirmar por Cristian** |
| QA-21 se anota sin corregir: Cristian solo mandó corregir los altos y críticos, y la corrección es del área de Bryan | **Decidida por el orquestador, pendiente de confirmar por Cristian** |
| Se conserva la prueba nueva de QA en `backend/tests/test_permisos.py` | **Decidida por el orquestador, pendiente de confirmar por Cristian** |
| El ensayo usa el proyecto `tecnofix-ensayo` y no `tecnofix-revision`. Como sus volúmenes no se borran, con el nombre real chocarían con la contraseña nueva que se genere para la revisión y la base no abriría | **Decidida por el orquestador, pendiente de confirmar por Cristian** |

### Agentes lanzados (tercer tiempo de la sesión)
3. back-despliegue: ensayo general (responsabilidad 9 de su ficha).

### Entrega de back-despliegue: ensayo general
| Agente | Resultado | Revisión del orquestador |
| --- | --- | --- |
| back-despliegue | **El ensayo salió bien.** Copia nueva, sin volúmenes previos: un comando deja todo sano en 22 s, con las imágenes base y las capas ya en caché. Guion completo en el 8080: 7 de 7 pasos y 5 de 5 casos extra. También el arranque sin `--build` (9 s), las dos imágenes construidas con `--no-cache` y el plan B de Linux (19 s) | **Aceptada.** Vi tres capturas (ingresos, bitácora de seguridad y recuperación), que coinciden con su reporte. La copia del ensayo es igual al repositorio en `deploy/`, `backend/config`, `backend/apps` y `frontend/src`. No repetí el recorrido |

El recorrido fue automático. En el primero, los pasos 6 y 7, la recuperación y el bloqueo se cortaron; según el agente, por errores de sus propios scripts. Repitió todo desde cero y pasó; la recuperación la completó en una corrida aparte.

Detalles bajos nuevos, anotados sin corregir:

| Detalle | Dueño |
| --- | --- |
| «Revisa tu correo», a 1280 px: el botón «Pedir otro enlace» invade el margen de la tarjeta. Se ve en el caso extra de recuperar contraseña, junto con la «M» en lugar del ícono (F6-23, ya registrado) | front-autenticacion (**frontend: no se tocó**) |
| Guía, paso 7: no avisa que en la bitácora salen también los eventos de ejemplo de `preparar_demo` (IP 192.168.1.20, con una cuenta bloqueada) | back-despliegue |
| Guía, «Equipo sin arreglo»: no dice qué orden usar. Sirve la #1011 | back-despliegue |

### Resumen final para Cristian

**Estado:** el paso 7 quedó cerrado por el orquestador. Termina cuando Cristian revise, haga el commit y lo fusione en main.

**Qué quedó listo**
- El sistema completo con un comando: aplicación en el 8080 y correos en el 8025.
- `prod.py`, secretos generados en la computadora, plan B de Linux probado y guía con el guion.
- Pasada final de QA y seguridad: **aprobada**, sin defectos críticos ni altos.
- Ensayo general hecho en esta computadora, con las imágenes descargadas.

**Qué falta**
- Ver la revisión automática en GitHub: correrá cuando Cristian suba la rama.
- Probar en Windows `deploy/iniciar.ps1` y los contenedores con Docker. No frena la revisión, que es en Fedora.
- Recorrer el guion a ritmo de persona: los 5 minutos son una estimación. Tampoco se probó sin internet; los íconos y la letra lo necesitan.
- Los 40 casos del frontend que el paso 6 dejó para «la QA final del paso 7», incluido Lighthouse (`docs/qa/frontend/reporte-f6.md`). Son de front-qa, del área de Frontend: esta sesión no los corrió.
- Documentos, a cargo de Cristian: la sección 14.3 no menciona `npm test`, y el `README.md` de la raíz está viejo y no enlaza a `deploy/README.md`.

**Qué decidir**
1. **QA-21: ¿medio o alto?** Es lo único que puede cambiar el veredicto. Si es alto, lo corrige back-autenticacion, del área de Bryan, antes de fusionar.
2. Las cinco decisiones de back-despliegue y las del orquestador marcadas «pendiente de confirmar» en esta sesión.
3. Si se corrigen los detalles bajos de la guía (QA-23, el paso 7 y la #1011) en una vuelta corta.
4. Qué hacer con los volúmenes de prueba, que no se borraron: `tecnofix-qa_datos_db`, `tecnofix-qa_media`, `tecnofix-qa_static`, `tecnofix-ensayo_datos_db`, `tecnofix-ensayo_media` y `tecnofix-ensayo_static`. Se pueden borrar cuando quiera. **El que no se borra es `tecnofix_datos_db`**, el de desarrollo.

**Qué revisar al despertar**
1. `deploy/README.md`, `deploy/compose.yaml`, `deploy/nginx.conf`, `backend/config/settings/prod.py` y `docs/qa/backend/reporte-b5.md`.
2. Hacer el commit con **todos** los archivos nuevos. Un clon hecho antes del commit no trae el despliegue.
3. La copia de la revisión sale de un clon posterior al commit, con `deploy/preparar-revision.sh`. Conviene guardarla fuera de `/tmp` y no volver a generar sus secretos.
4. Después de ensayar en esa copia, comprobar que ninguna cuenta quedó bloqueada: `preparar_demo` no quita los bloqueos, que duran 15 minutos.
5. Entrar siempre por `http://localhost:8080`, no por `127.0.0.1`.
6. Avisar a Bryan de QA-21 y QA-24, y a Daniel del botón de «Revisa tu correo», las dos observaciones del frontend y los 40 casos pendientes.

**Cómo quedó la computadora:** base y Mailpit de desarrollo encendidos y sanos; `tecnofix_datos_db` con sus 46 órdenes; el sistema completo apagado y el 8080 libre. Se perdieron los correos del Mailpit de desarrollo. Las capturas están en `/tmp/claude-1000/s/208340402409/scratchpad/ensayo/fotos` y se pueden perder al reiniciar. Sin commits ni push. Sesión cerrada.

## Sesión del 14 de diciembre de 2026 (segunda): decisiones de Cristian y vuelta corta en la guía

**Paso:** 7, vuelta corta. No abre ningún paso nuevo: el trabajo sigue sin commit en `backend-plataforma`.

### Decisiones de Cristian
| Asunto | Decisión de **Cristian** |
| --- | --- |
| QA-21 | **Se queda en medio:** el bloqueo por contraseñas incorrectas es exacto, así que no permite probar más contraseñas. Se anota sin corregir y se avisa a Bryan. El veredicto de QA, aprobado, queda firme |
| Decisiones marcadas «pendiente de confirmar» en la sesión anterior | **Confirmadas todas,** las de back-despliegue y las del orquestador, incluido que el 8080 solo se abra desde esta computadora |
| QA-22, QA-23, aviso del paso 7 de la demo y orden #1011 | Se corrigen en una vuelta corta de back-despliegue, solo en la guía y sin tocar código |
| QA-24 y el botón de «Revisa tu correo» | Se anotan sin corregir |
| `README.md` de la raíz | Se actualiza para que enlace a `deploy/README.md`. Está fuera del espacio de los agentes; lo autoriza Cristian y, como el orquestador no escribe documentos, lo hace back-despliegue |

### Agentes lanzados
1. back-despliegue: los cuatro ajustes de la guía y el `README.md` de la raíz.

### Entrega
| Agente | Resultado | Revisión del orquestador |
| --- | --- | --- |
| back-despliegue | Los cuatro ajustes de `deploy/README.md`, y el `README.md` de la raíz con el enlace a la guía y el estado al día. Probó en la copia del ensayo que una cuenta sigue bloqueada después de `preparar_demo` y que entra después del comando de la guía, el 403 por `127.0.0.1` y la #1011. **No probó** quitar el bloqueo por IP: usa el mismo comando, que vacía toda la caché | **Aceptada** a la primera. Leí las diferencias de los dos archivos; ningún otro archivo de `deploy/` ni del backend cambió respecto a la copia del ensayo. No repetí sus pruebas |

### Defectos
| Defecto | Estado |
| --- | --- |
| QA-22 y QA-23 | Atendidos en la guía, sin cambiar código. Comprobados por back-despliegue, no por QA |
| QA-21 (medio) y QA-24 (bajo) | Abiertos, sin corregir por decisión de Cristian. **Enviados al área de Bryan:** Cristian le avisa |
| Botón de «Revisa tu correo» (bajo) | Abierto, sin corregir por decisión de Cristian. **Enviado al área de Frontend** |

### Pendientes
- **`docs/qa/backend/reporte-b5.md`** todavía da por abiertos QA-22 y QA-23 y por confirmar la gravedad de QA-21. Es de QA: se actualiza en su próxima vuelta. Mientras tanto, vale esta bitácora.
- Siguen los pendientes del resumen de la sesión anterior: revisión automática en GitHub, Windows, los 40 casos del frontend y la sección 14.3 del documento técnico. El `README.md` de la raíz ya está resuelto.
- Los seis volúmenes `tecnofix-qa_*` y `tecnofix-ensayo_*` siguen ahí. No se borró ninguno.

### Cierre
Vuelta corta terminada y revisada. El paso 7 espera la revisión de Cristian, su commit y la fusión en main. Sin commits ni push. Sesión cerrada.

## Sesión del 14 de diciembre de 2026 (tercera): cada integrante levanta la aplicación en su computadora

**Paso:** 7, vuelta corta de despliegue. No abre ningún paso nuevo. **Puerta:** el paso 7 ya está en main (`881ce87`). La sesión trabaja en la rama `qa-21-24`; su commit `47117ee` (QA-21, QA-24 y QA-25) todavía no está en main.

### Decisión de Cristian
**Cambio de plan:** ya no hay una sola computadora de revisión. Cada integrante clona el repositorio y levanta la aplicación en su propia laptop, en `localhost`.

| Integrante | Sistema | Contenedores |
| --- | --- | --- |
| Cristian | Fedora | Podman |
| Bryan, Joseph y Daniel | Windows | Docker Desktop |

Reemplaza lo que dicen las sesiones anteriores y el documento técnico (14.3 y 15.8) sobre «la computadora de la revisión».

### Agentes lanzados
1. back-despliegue: `deploy/preparar-revision.ps1`; la sección «Levantar la aplicación en tu computadora» al principio de `deploy/README.md`; la revisión de `compose.yaml`, los Containerfile y `entrada-api.sh` para Docker Desktop en Windows; y otra prueba en Fedora con un proyecto nuevo, sin borrar volúmenes.

### Indicaciones del orquestador a back-despliegue
- La prueba usa una copia del repositorio y su propio nombre de proyecto. Para no detener el Mailpit de desarrollo, que ocupa el 8025, la prueba publica su bandeja en otro puerto con un archivo temporal fuera del repositorio, como ya hizo QA.
- PowerShell no está instalado en esta computadora y no se instala ni se descarga nada para probarlo: lo de Windows queda marcado como «sin probar en Windows», como pidió Cristian.

### Entrega
| Agente | Resultado | Revisión del orquestador |
| --- | --- | --- |
| back-despliegue | `preparar-revision.ps1`, la sección nueva de la guía y textos al día en `.env.example` y `entrada-api.sh`. `compose.yaml` y los Containerfile no cambiaron: no encontró causa. Probó en Fedora con Podman el proyecto nuevo `tecnofix-vuelta`, de punta a punta por HTTP | **Aceptada** a la primera. Leí el script y todas las diferencias. Comprobé que el `.ps1` tiene BOM y CRLF, que Git ignora su archivo temporal, que `compose.yaml` es válido, que el 8080 está libre, que los contenedores de desarrollo siguen sanos y que los volúmenes anteriores siguen ahí. No repetí su recorrido. No corrí la suite, Ruff ni el contrato: no cambió ningún archivo de `backend/` |

- **Revisión para Docker Desktop:** sin carpetas montadas (no hace falta `:Z`), LF garantizado por `.gitattributes` y dueño correcto de los volúmenes. Parte es lectura de código o razonamiento, no prueba en Windows.
- **Fuera de lo pedido:** el agente también levantó el sistema con el Docker Engine de esta Fedora, que ya estaba encendido, con los mismos resultados. Es Docker en Linux: no sustituye a Docker Desktop. Dejó imágenes, contenedores detenidos y volúmenes en Docker.
- **Diferencias con la guía en la prueba:** Mailpit en el 18025 y otro nombre de proyecto.

### Sin probar
- **Todo lo de Windows,** incluido `preparar-revision.ps1`, que solo se leyó. La guía y el script lo avisan.
- El clon desde GitHub, `sudo dnf install docker-compose`, apagar un Mailpit que esté encendido y la interfaz en un navegador.

### Dudas
| Duda | Respuesta | Decidió |
| --- | --- | --- |
| ¿Quién corre primero los pasos en Windows? | Pendiente | Cristian |
| ¿Se borran los contenedores, volúmenes e imágenes de prueba? | Pendiente; no se borró nada | Cristian |
| ¿Se actualiza el `README.md` de la raíz? «El sistema completo» puede apuntar a la sección nueva, y «Falta fusionarlo en `main`» ya no es cierto | Pendiente | Cristian |

### Pendientes
- **Cristian:** revisar, hacer el commit y fusionar `qa-21-24` en main **antes** de que el equipo clone.
- **Documentos y fichas, a cargo del equipo:** todavía hablan de una sola computadora de la revisión las secciones 14.3 y 15.8 del documento técnico, el documento del frontend (línea 68, según el agente) y la ficha de back-despliegue.
- **Volúmenes nuevos:** `tecnofix-vuelta_datos_db`, `_media` y `_static` en Podman; `tecnofix-vuelta-docker_datos_db`, `_media` y `_static` en Docker. Las contraseñas de sus bases están solo en la carpeta temporal de la prueba.

### Cierre
Vuelta corta terminada y revisada. Detenida a la espera del commit de Cristian. Sin commits ni push. Sesión cerrada.

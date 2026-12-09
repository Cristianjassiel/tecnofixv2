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

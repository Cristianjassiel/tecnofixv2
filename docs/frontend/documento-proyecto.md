# Documento del proyecto — Frontend TecnoFix Dolores

**Stack:** Vite + React + Tailwind v4 + React Router (definido por los agentes del profe)
**Para quién:** los integrantes que van a escribir y ejecutar los agentes de OpenCode del frontend.
**Versión del documento:** 1.3.2 — 12 de diciembre de 2026
**Va junto con:** `docs/backend/documento-tecnico.md` (versión 1.4.8), que define la API.
**Ubicación en el repositorio:** `docs/frontend/documento-proyecto.md`.

**Cambios en la 1.3.2:** dudas del paso 3 del frontend. La columna de terminadas del panel del técnico muestra sus órdenes en `terminado`, sin filtrar por fecha (F5, 4.7); el bloqueo del inicio de sesión responde al quinto intento fallido, no al sexto (12); el enlace de recuperación vence a los 3 días (documento técnico 8.4).

**Cambios en la 1.3.1:** ajustes por el cierre del paso 4 del backend (documento técnico 1.4.6). El número de serie es único por cliente, no en todo el taller (6.5); `variacion` es `null` en ocho indicadores, no en dos (8.1); una cuenta sin rol recibe el mismo 401 del inicio de sesión y `me/` puede responder 401 a una sesión abierta en el panel (9, integrador API).

**Cambios en la 1.3:** la paleta queda decidida (opción A, «Azul técnico»); se agregan los datos del taller para el ticket (1.5); dependencias y versión de Node aprobadas; 13 cuentas de demostración en lugar de 7; los datos simulados reproducen también el acceso y las reglas del flujo que el backend ya implementó; `Indicador.valor` puede llegar `null` y `variacion` es `null` en dos indicadores; un método que una ruta no atiende responde 405; nuevos 409 al borrar un cliente, al cambiar el cliente de un equipo y cuando el administrador intenta cambiarse su propio rol; se corrige la frase de las fechas (5.3), la tabla 7.1 y la ubicación del archivo de endpoints; se documenta la excepción de `sessionStorage` en modo simulado.

**Cambios en la 1.2:** la sección 8.1 fija los destinos de `cobradoHoy` y `recibidasHoy`.

---

## 0. Cómo usar este documento

Los agentes del profe ya traen **cómo** se construye el frontend: arquitectura limpia, sistema de diseño, componentes, rutas y QA. Este documento dice **qué** se construye en TecnoFix. Es el «documento del proyecto» que el orquestador y el arquitecto piden como entrada:

| Lo que pide el agente del profe | Dónde está aquí |
|---|---|
| Brief del proyecto: objetivo, usuarios, entidades, roles y reglas | Secciones 1, 3 y 5 |
| Dirección visual (diseño UI) | Sección 2 |
| Pantallas y la información que necesita cada una | Sección 4 |
| Tablas de formularios (el orquestador las exige antes de la fase 1) | Sección 6 |
| Columnas, búsqueda y filtros de cada listado (CRUD) | Sección 7 |
| Indicadores y visualizaciones (dashboard) | Sección 8 |
| Endpoints, formato de datos y errores | Documento del backend, secciones 5 a 11 |

Reglas de uso:

- Lo que define la API (rutas, forma del JSON, errores, permisos, sesión) **no se repite aquí**: se consulta en el documento del backend.
- Los límites de los campos (sección 6) son los mismos en el front y en el back. Si alguien cambia uno, cambia en los dos documentos.
- Si algo no alcanza para escribir un agente o construir una pantalla, no se inventa: se pregunta al orquestador y se actualiza aquí.

---

## 1. Brief del proyecto

### 1.1 Qué es

TecnoFix Dolores es el sistema de gestión de un taller de reparación de celulares, laptops y tablets en Dolores Hidalgo, Guanajuato. Controla cada equipo desde que entra al mostrador hasta que se entrega: recepción, diagnóstico, cotización, aprobación del cliente, reparación, cobro, garantía y calificación.

**Tipo de producto:** aplicación web de gestión (SaaS interno) con portal para clientes.
**Industria:** servicios de reparación de electrónicos.
**Idioma:** español de México. Moneda: pesos mexicanos (MXN). Zona horaria: America/Mexico_City.

### 1.2 Usuarios

| Rol | Quién es | Dónde lo usa | Qué necesita sentir |
|---|---|---|---|
| Recepcionista | Atiende el mostrador; recibe equipos, cobra y entrega | Computadora de escritorio, con impresora para el ticket | Rapidez: registrar una orden en menos de 2 minutos, encontrar cualquier orden por folio o nombre |
| Técnico | Diagnostica y repara | Computadora o tablet en el banco de trabajo | Claridad: qué le toca hoy, qué es urgente, qué está esperando al cliente |
| Cliente | Dueño del equipo | Celular, casi siempre | Confianza: en qué va su equipo, cuánto cuesta y decidir sin ir al taller |
| Administrador | Dueño del taller | Computadora de escritorio | Control: cómo va el negocio, quién hizo qué, catálogo y usuarios |

Esto define la prioridad de diseño responsivo: el **portal del cliente es primero móvil**; recepción, técnico y administración son **primero escritorio**, pero deben funcionar en tablet.

### 1.3 Tono

Profesional, cercano y claro. Textos cortos, en segunda persona («Tu equipo está en reparación»), sin tecnicismos para el cliente. Para el personal, directo y orientado a la acción («Registrar entrega», «Enviar cotización»).

### 1.4 Objetivo de la entrega

La revisión es en una sola computadora, con todo levantado por compose en `http://localhost:8080`. La aplicación debe permitir recorrer el flujo completo de una orden con los cuatro roles, en unos 5 minutos, sin errores ni pantallas vacías (guion en `deploy/README.md`).

### 1.5 Datos del taller

Los usa el ticket (F4) y el pie del portal del cliente. Son inventados, como todo el proyecto, y se cambian en un solo lugar: una constante del frontend, no texto repetido en cada pantalla.

| Dato | Valor |
|---|---|
| Nombre | TecnoFix Dolores |
| Dirección | Calle Hidalgo 45, Centro, Dolores Hidalgo, Guanajuato |
| Teléfono | 418 182 0000 |
| Correo | contacto@tecnofix.mx |
| Horario | Lunes a viernes de 9:00 a 19:00, sábados de 9:00 a 14:00 |

---

## 2. Dirección visual

**Decidido: la opción A, «Azul técnico»** (2.1), con los contrastes ya verificados (WCAG 2.2 AA). El agente de diseño UI la usa tal cual. Las alternativas de 2.2 quedan solo como registro de lo que se consideró; cambiarlas ahora pediría aprobación de Cristian, porque los agentes del paso 3 ya construyen sobre estos tokens.

Si el skill `ui-ux-pro-max` no está instalado en la computadora de quien ejecuta el agente, se avisa al orquestador y se continúa con los tokens de esta sección: no es un bloqueo.

### 2.1 Paleta recomendada: «Azul técnico»

Azul como color de marca porque transmite confianza y tecnología, que es lo que el cliente busca al dejar un equipo. Neutros fríos (`slate`) para un aspecto de herramienta de trabajo limpia.

Valores en hexadecimal de la escala por defecto de Tailwind. En Tailwind v4 se declaran en `@theme` dentro de `tokens.css`.

| Token semántico | Valor | Uso | Contraste verificado |
|---|---|---|---|
| `primario` | `#1D4ED8` (blue-700) | Botón principal, enlaces, elemento activo del menú | 6.70:1 con texto blanco |
| `primario-hover` | `#1E40AF` (blue-800) | Hover y presionado | 8.72:1 con texto blanco |
| `primario-suave` | `#EFF6FF` (blue-50) | Fondos de selección, elemento activo | 6.16:1 con texto `primario` |
| `fondo` | `#F8FAFC` (slate-50) | Fondo de la aplicación | — |
| `superficie` | `#FFFFFF` | Tarjetas, tablas, modales | — |
| `superficie-elevada` | `#FFFFFF` + `sombra-md` | Menús desplegables | — |
| `borde` | `#E2E8F0` (slate-200) | Divisiones decorativas | No aplica (no lleva información) |
| `borde-fuerte` | `#64748B` (slate-500) | Contorno de campos, casillas, selectores | 4.76:1 sobre blanco (mínimo 3:1) |
| `texto` | `#0F172A` (slate-900) | Texto principal | 17.85:1 |
| `texto-secundario` | `#475569` (slate-600) | Metadatos, ayudas | 7.58:1 sobre blanco; 7.24:1 sobre `fondo` |
| `texto-deshabilitado` | `#94A3B8` (slate-400) | Controles deshabilitados | Exento de WCAG; nunca para información |
| `exito` | `#047857` (emerald-700) | Confirmaciones | 5.48:1 |
| `advertencia` | `#B45309` (amber-700) | Avisos | 5.02:1 |
| `peligro` | `#B91C1C` (red-700) | Errores, acciones destructivas, prioridad urgente | 6.47:1 |
| `info` | `#0369A1` (sky-700) | Información | 5.93:1 |
| `foco` | `#3B82F6` (blue-500) | Anillo de foco | 3.68:1 sobre blanco (mínimo 3:1) |

Cada color de estado lleva su variante `-suave` (la escala 100 del mismo color) para fondos de alertas y badges.

**Atención:** `slate-400` **no** sirve como `borde-fuerte` (2.56:1, no cumple el 3:1 que piden los bordes de controles). Por eso se usa `slate-500`.

### 2.2 Alternativas, si el equipo prefiere otro primario

Solo cambian `primario`, `primario-hover`, `primario-suave` y `foco`. El resto de la paleta se queda igual.

| Opción | `primario` | Contraste con blanco | Carácter |
|---|---|---|---|
| A — Azul técnico (recomendada) | `#1D4ED8` (blue-700) | 6.70:1 | Confianza, tecnología, sobrio |
| B — Verde azulado | `#0F766E` (teal-700) | 5.47:1 | Más fresco y amable; se distingue más de los badges azules |
| C — Índigo | `#4F46E5` (indigo-600) | 6.29:1 | Continuidad con la versión anterior del proyecto; choca con el badge «Arreglando» (habría que cambiarlo a `cyan`) |

### 2.3 Estados de la orden

El estado es la información más vista del sistema. Cada estado tiene **color, ícono y etiqueta**; nunca solo color. Badge: texto en la escala 800 sobre fondo en la escala 100.

| Estado | Etiqueta | Color | Ícono (Material Symbols Rounded) | Contraste del badge |
|---|---|---|---|---|
| `recibido` | Recibido | sky | `move_to_inbox` | 6.59:1 |
| `diagnostico` | En diagnóstico | amber | `troubleshoot` | 6.37:1 |
| `revision` | Esperando aprobación | violet | `request_quote` | 7.57:1 |
| `arreglando` | En reparación | indigo | `build` | 8.06:1 |
| `terminado` | Listo para entregar | emerald | `task_alt` | 6.78:1 |
| `entregado` | Entregado | slate | `handshake` | 9.45:1 |
| `rechazado` | Rechazado | red | `cancel` | 6.80:1 |
| `devuelto` | Devuelto sin reparar | orange | `assignment_return` | 6.38:1 |

Las etiquetas del front pueden ser más amables que las de la API (por ejemplo, «Esperando aprobación» en vez de «En revisión»). La API manda el valor (`revision`) y el front decide el texto en `utils/formatos.js`.

Los estados cerrados (`entregado`, `devuelto`) usan colores tranquilos a propósito: ya no requieren acción.

### 2.4 Otros badges

| Badge | Variante | Ícono |
|---|---|---|
| Prioridad urgente | `peligro` | `priority_high` |
| Orden de garantía | `info` | `verified_user` |
| En garantía (vigente) | `exito` | `shield` |
| Cotización pendiente | `advertencia` | `hourglass_top` |
| Usuario o servicio inactivo | `neutral` | `block` |
| Rol del usuario | `neutral` | `person` / `support_agent` / `engineering` / `admin_panel_settings` |

### 2.5 Marca

No hay logo. Recomendación: un **wordmark** «TecnoFix» en Montserrat 700, con «Fix» en `primario`, y el ícono `build_circle` de Material Symbols a la izquierda. En `LayoutPublico` va centrado; en la barra lateral, solo el ícono cuando está plegada.

### 2.6 Parámetros para el skill `ui-ux-pro-max`

```bash
python3 .claude/skills/ui-ux-pro-max/scripts/search.py \
  "service management dashboard electronics repair shop workshop tickets" \
  --design-system --persist -p "tecnofix" --variance 4 --motion 4 --density 6
```

Densidad 6 porque recepción y técnicos trabajan con listas largas. El portal del cliente puede ser menos denso: se ajusta en `design-system/tecnofix/pages/` para esas pantallas.

### 2.7 Impresión del ticket

El ticket se imprime desde el navegador. El agente de diseño UI define un bloque `@media print` en `styles/`:

- Oculta menú, barra superior, botones y notificaciones.
- Blanco y negro, Montserrat 10–12 pt, sin sombras ni fondos.
- Tamaño carta, márgenes de 1.5 cm. Un ticket cabe en una hoja.
- El folio en grande y un espacio para la firma del cliente.

---

## 3. Roles, inicio y menú

### 3.1 Pantalla de inicio por rol

Después de iniciar sesión, `/` redirige según el rol:

| Rol | Inicio |
|---|---|
| Administrador | `/inicio` (dashboard completo) |
| Recepcionista | `/inicio` (dashboard de recepción) |
| Técnico | `/tecnico` (su panel de trabajo) |
| Cliente | `/mis-ordenes` |

### 3.2 Menú por rol

Grupos y orden del menú lateral. La navegación lo arma con los manifiestos `rutas.js` y los permisos; esta tabla solo dice qué debe quedar.

| Grupo | Elemento | Ruta | Ícono | Permiso | Roles |
|---|---|---|---|---|---|
| General | Inicio | `/inicio` | `dashboard` | `dashboard:ver` | R, A (el técnico entra por su panel) |
| Operación | Nueva orden | `/ordenes/nueva` | `add_circle` | `ordenes:crear` | R, A |
| Operación | Órdenes | `/ordenes` | `receipt_long` | `ordenes:ver` | R, A |
| Operación | Mi panel | `/tecnico` | `engineering` | `ordenes:diagnosticar` | T |
| Clientes | Clientes | `/clientes` | `groups` | `clientes:ver` | R, A |
| Clientes | Equipos | `/equipos` | `devices` | `equipos:ver` | R, T, A |
| Mi cuenta | Mis órdenes | `/mis-ordenes` | `inventory_2` | `ordenes:aprobar` (solo lo tiene el cliente) | C |
| Administración | Reportes | `/reportes` | `bar_chart` | `reportes:ver` | A |
| Administración | Catálogo | `/catalogo` | `sell` | `catalogo:editar` | A |
| Administración | Usuarios | `/usuarios` | `manage_accounts` | `usuarios:ver` | A |
| Administración | Bitácora de órdenes | `/bitacora` | `history` | `bitacora:ver` | A |
| Administración | Bitácora de seguridad | `/auditoria` | `policy` | `auditoria:ver` | A |

C = Cliente, R = Recepcionista, T = Técnico, A = Administrador. Los permisos son los de la matriz del backend (sección 7.2).

El cliente ve un menú mínimo. En móvil, su navegación es la barra superior con su nombre y «Cerrar sesión»; no necesita cajón lateral.

---

## 4. Catálogo de pantallas

32 pantallas y 9 modales. «Agente» es el agente del frontend dueño de la pantalla (sección 10).

### 4.1 Públicas

| ID | Pantalla | Ruta | Agente | Endpoints |
|---|---|---|---|---|
| P1 | Iniciar sesión | `/login` | autenticación | `auth/csrf`, `auth/login` |
| P2 | Recuperar contraseña: pedir correo | `/recuperar` | autenticación | `auth/recuperar` |
| P3 | Recuperar contraseña: revisa tu correo | `/recuperar/enviado` | autenticación | — |
| P4 | Recuperar contraseña: nueva contraseña | `/recuperar/:uid/:token` | autenticación | `auth/recuperar/confirmar` |
| P5 | Recuperar contraseña: listo | `/recuperar/listo` | autenticación | — |

P1 muestra el mensaje de bloqueo con la cuenta regresiva de `reintentarEn` cuando la API responde 429. P3 siempre dice lo mismo, exista o no el correo («Si el correo está registrado, te enviamos un enlace»).

### 4.2 Inicio y reportes

| ID | Pantalla | Ruta | Permiso | Agente | Endpoints |
|---|---|---|---|---|---|
| D1 | Inicio (dashboard por rol) | `/inicio` | `dashboard:ver` | dashboard | `dashboard/resumen` |
| D2 | Reportes | `/reportes` | `reportes:ver` | dashboard | `reportes/*` |
| D3 | Bitácora de órdenes | `/bitacora` | `bitacora:ver` | dashboard | `bitacora` |
| D4 | Bitácora de seguridad | `/auditoria` | `auditoria:ver` | dashboard | `auditoria` |

### 4.3 Flujo de órdenes (personal)

| ID | Pantalla | Ruta | Permiso | Agente | Endpoints |
|---|---|---|---|---|---|
| F1 | Nueva orden | `/ordenes/nueva` | `ordenes:crear` | flujo | `clientes`, `equipos`, `accesorios`, `tecnicos`, `POST ordenes` |
| F2 | Órdenes (búsqueda avanzada) | `/ordenes` | `ordenes:ver` | flujo | `ordenes` con filtros |
| F3 | Detalle de la orden | `/ordenes/:folio` | `ordenes:ver` | flujo | `ordenes/{folio}`, `historial`, `evidencias` |
| F4 | Ticket imprimible | `/ordenes/:folio/ticket` | `ordenes:ver` | flujo | `ordenes/{folio}` |
| F5 | Panel del técnico | `/tecnico` | `ordenes:diagnosticar` | flujo | `ordenes` (la API ya devuelve solo las asignadas), `dashboard/resumen` |

Las acciones sobre una orden no son pantallas aparte: se abren como **modales desde F3**, y cada botón aparece solo si su acción viene en `accionesPermitidas`:

| Modal | Acción | Rol típico |
|---|---|---|
| M1 Editar orden | `editar` | Recepción |
| M2 Iniciar diagnóstico | `iniciarDiagnostico` | Técnico |
| M3 Enviar cotización | `cotizar` | Técnico |
| M4 Marcar sin reparación | `marcarSinReparacion` | Técnico |
| M5 Terminar reparación | `terminar` | Técnico |
| M6 Entrega y cobro | `entregar` | Recepción |
| M7 Devolución sin reparar | `devolver` | Recepción |
| M8 Orden de garantía | `registrarGarantia` | Recepción |
| M9 Subir evidencia | `subirEvidencia` | Recepción, técnico |

### 4.4 Portal del cliente

| ID | Pantalla | Ruta | Permiso | Agente | Endpoints |
|---|---|---|---|---|---|
| F6 | Mis órdenes | `/mis-ordenes` | `ordenes:ver` | flujo | `ordenes` (la API ya filtra las suyas) |
| F7 | Seguimiento de mi orden | `/mis-ordenes/:folio` | `ordenes:ver` | flujo | `ordenes/{folio}`, `historial` |
| F8 | Revisar cotización | `/mis-ordenes/:folio/cotizacion` | `ordenes:aprobar` | flujo | `aprobar`, `rechazar` |
| F9 | Calificar servicio | `/mis-ordenes/:folio/calificar` | `ordenes:calificar` | flujo | `calificar` |

### 4.5 Gestión (CRUD)

| ID | Pantalla | Ruta | Permiso | Agente |
|---|---|---|---|---|
| C1 | Clientes: lista | `/clientes` | `clientes:ver` | crud (clientes) |
| C2 | Clientes: alta y edición | `/clientes/nuevo`, `/clientes/:id/editar` | `clientes:crear` / `clientes:editar` | crud (clientes) |
| C3 | Clientes: detalle con equipos e historial | `/clientes/:id` | `clientes:ver` | crud (clientes) |
| C4 | Equipos: lista | `/equipos` | `equipos:ver` | crud (equipos) |
| C5 | Equipos: alta y edición | `/equipos/nuevo`, `/equipos/:id/editar` | `equipos:crear` / `equipos:editar` | crud (equipos) |
| C6 | Equipos: detalle con historial de órdenes | `/equipos/:id` | `equipos:ver` | crud (equipos) |
| C7 | Catálogo de servicios: lista | `/catalogo` | `catalogo:editar` | crud (servicios) |
| C8 | Catálogo: alta y edición | `/catalogo/nuevo`, `/catalogo/:id/editar` | `catalogo:crear` / `catalogo:editar` | crud (servicios) |
| C9 | Usuarios: lista | `/usuarios` | `usuarios:ver` | crud (usuarios) |
| C10 | Usuarios: alta y edición | `/usuarios/nuevo`, `/usuarios/:id/editar` | `usuarios:crear` / `usuarios:editar` | crud (usuarios) |

### 4.6 Errores (navegación)

| ID | Pantalla | Cuándo |
|---|---|---|
| E1 | Sin permiso (403) | Ruta existente que el rol no puede ver |
| E2 | No encontrado (404) | Ruta inexistente o folio que no existe o no es del usuario |
| E3 | Error inesperado | Error de render o 500 |
| E4 | Sin conexión | La API no responde |

### 4.7 Detalle de las pantallas del flujo

**F1 — Nueva orden.** Es la pantalla más usada; debe ser rápida.
1. Buscar cliente por nombre o teléfono (selector con búsqueda). Si no existe, «Nuevo cliente» abre el formulario de cliente en un modal y lo deja seleccionado al guardar.
2. Elegir uno de sus equipos o «Nuevo equipo» (modal con el formulario de equipo, cliente ya fijado).
3. Datos de la orden (tabla 6.8).
4. Al guardar, va directo a F4 (ticket) con el botón «Imprimir».

**F2 — Órdenes.** Lista con búsqueda por folio, cliente o número de serie y filtros (tabla 6.19). Atajo: si se teclea un folio exacto y se presiona Enter, abre F3 directo. Filtros rápidos en chips: «Listas para entregar», «Esperando aprobación», «Urgentes», «Fecha vencida».

**F3 — Detalle de la orden.** Encabezado con folio, badge de estado, prioridad y fecha estimada. Secciones: cliente y equipo; falla reportada; diagnóstico y cotización; reparación y cobro; evidencias (galería); historial (línea de tiempo con la bitácora de la orden). Barra de acciones con los botones de `accionesPermitidas` y siempre «Ver ticket».

**F4 — Ticket.** Datos del taller, folio grande, fecha de recepción, cliente, equipo (con número de serie), accesorios recibidos, falla reportada, fecha estimada, términos (garantía de 30 días en reparaciones) y espacio para firma. Si la orden está entregada o devuelta, agrega la sección «Entrega» (fecha, método de pago y monto).

**F5 — Panel del técnico.** Sus órdenes agrupadas en columnas por estado: Por diagnosticar (`recibido`, `diagnostico`), Esperando al cliente (`revision`), En reparación (`arreglando`), Terminadas (`terminado`: ya reparadas, esperando la entrega). La columna no filtra por fecha, porque la orden corta no trae la fecha de terminación; cuántas terminó en el periodo lo dice el indicador `terminadasEnPeriodo` de arriba. Las urgentes arriba y marcadas. Arriba, sus indicadores del dashboard. En pantallas pequeñas, las columnas pasan a pestañas.

**F6 — Mis órdenes.** Tarjetas (no tabla: el cliente está en celular), con equipo, folio, estado y, si hay cotización pendiente, un aviso destacado «Tienes una cotización por revisar».

**F7 — Seguimiento.** Barra de progreso con los pasos: Recibido → Diagnóstico → Cotización → Reparación → Listo → Entregado. Si la orden se rechaza, la barra cambia a: Recibido → Diagnóstico → Rechazado → Devuelto. Debajo, el historial en lenguaje sencillo, la cotización si existe y los botones «Revisar cotización» o «Calificar» según `accionesPermitidas`.

**F8 — Revisar cotización.** Diagnóstico del técnico en texto claro, desglose (refacción, mano de obra, diagnóstico, total) y dos botones: «Aprobar reparación» (primario) y «Rechazar» (contorno, pide confirmación y un comentario opcional). Debe explicar que, si rechaza, se cobra el cargo de diagnóstico al recoger el equipo.

**F9 — Calificar.** Cinco estrellas grandes (área táctil de 44 px), comentario opcional y «Enviar calificación». Si ya calificó, muestra su calificación en solo lectura.

---

## 5. Entidades, formatos y reglas de negocio en el front

### 5.1 Entidades

Las entidades del dominio del front tienen **la misma forma que el JSON de la API** (camelCase, en español). El arquitecto del front las toma de `docs/api/openapi.yaml`; no inventa nombres.

| Entidad del front | Forma en la API (documento del backend) |
|---|---|
| `Orden` (corta y completa) | 9.4 |
| `Cotizacion`, `Calificacion`, `Evidencia`, `EventoHistorial` | 9.3 y 9.4 |
| `Cliente`, `Equipo` | 6.1 y 10 |
| `Servicio`, `Accesorio` | 6.1 y 10 |
| `Usuario`, `Tecnico` | 8.5 |
| `Sesion` | 8.2 |
| `Resumen` (dashboard) | 11.1 |
| `RegistroAuditoria` | 8.6 |

### 5.2 Reglas de negocio que el front **no** calcula

El backend es la autoridad. El front no repite estas reglas; solo muestra lo que dice la API:

- Qué acciones hay sobre una orden → `accionesPermitidas`.
- Si una orden está en garantía → `enGarantia`.
- Totales de la cotización → `cotizacion.total`.
- Qué órdenes ve cada usuario → la API ya filtra.
- Indicadores del dashboard → vienen calculados.

Lo único que el front valida por su cuenta son los formularios (sección 6), con los mismos límites que el backend, para dar errores inmediatos.

### 5.3 Formatos (`utils/formatos.js`, dueño: diseño UI)

| Dato | Formato | Ejemplo |
|---|---|---|
| Dinero | `Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" })` | $1,250.00 |
| Fecha | `d 'de' MMMM 'de' yyyy` | 3 de diciembre de 2026 |
| Fecha corta (tablas) | `dd/MM/yyyy` | 03/12/2026 |
| Fecha y hora | fecha corta + `HH:mm` (24 h) | 03/12/2026 10:15 |
| Relativo | «hace 2 horas», «hace 3 días» (`Intl.RelativeTimeFormat("es-MX")`) | hace 2 horas |
| Folio | `#` + número | #1004 |
| Teléfono | `418 123 4567` | 418 123 4567 |
| Porcentaje de variación | Con signo y flecha | ▲ +12 % |
| Días promedio | Un decimal + «días» | 3.4 días |

Las fechas con hora vienen de la API en ISO 8601 con zona (`2026-12-03T10:15:00-06:00`) y se muestran en hora de México. Las de solo fecha vienen como `AAAA-MM-DD` (`fechaEntregaEstimada`, `desde`, `hasta`) y **no se convierten de zona**: se muestran tal cual, porque convertirlas puede correr el día. Las fechas que el frontend manda a la API en un filtro o en un formulario también van como `AAAA-MM-DD`.

---

## 6. Tablas de formularios

Columnas exactas que pide el orquestador. De aquí salen las reglas de `domain/rules/` del front y los serializers del backend.

Convenciones:
- `campo` es el nombre del JSON de la API (camelCase).
- «Normalizar» se indica en la columna de formato cuando aplica (`recortar` va siempre en textos).
- Los mensajes son los genéricos del arquitecto, salvo donde se indica otro.
- Teléfono: 10 dígitos de México; se normaliza con `soloDigitos` (acepta que el usuario escriba espacios o guiones).

### 6.1 Iniciar sesión (P1)

| campo | etiqueta | control | obligatorio | mínimo | máximo | formato o regla | placeholder | ayuda visible |
|---|---|---|---|---|---|---|---|---|
| `usuario` | Usuario o correo | texto | sí | 3 | 150 | Normalizar: `recortar`, `minusculas`. `autocomplete="username"` | `ana` o `ana@tecnofix.mx` | — |
| `contrasena` | Contraseña | contrasena | sí | 1 | 128 | `autocomplete="current-password"` | — | — |

Mensaje de error del servidor (401): «Usuario o contraseña incorrectos.» En 429: «Demasiados intentos. Intenta de nuevo en {minutos} min.»

### 6.2 Recuperar contraseña: pedir correo (P2)

| campo | etiqueta | control | obligatorio | mínimo | máximo | formato o regla | placeholder | ayuda visible |
|---|---|---|---|---|---|---|---|---|
| `correo` | Correo electrónico | correo | sí | 5 | 254 | `correo`. Normalizar: `minusculas` | `nombre@correo.com` | Te enviaremos un enlace para crear una nueva contraseña. |

### 6.3 Recuperar contraseña: nueva contraseña (P4)

| campo | etiqueta | control | obligatorio | mínimo | máximo | formato o regla | placeholder | ayuda visible |
|---|---|---|---|---|---|---|---|---|
| `contrasena` | Nueva contraseña | contrasena | sí | 8 | 128 | No solo números. `autocomplete="new-password"` | — | Al menos 8 caracteres, con letras y números. |
| `confirmarContrasena` | Confirma la contraseña | contrasena | sí | 8 | 128 | **Regla cruzada:** igual a `contrasena`. Mensaje: «Las contraseñas no coinciden.» | — | — |

El backend aplica además los validadores de Django (contraseña común, parecida al usuario). Esos errores llegan en `errores.contrasena` y se muestran en el campo.

### 6.4 Cliente (C2 y modal en F1)

| campo | etiqueta | control | obligatorio | mínimo | máximo | formato o regla | placeholder | ayuda visible |
|---|---|---|---|---|---|---|---|---|
| `nombreCompleto` | Nombre completo | texto | sí | 3 | 120 | Solo letras, espacios, acentos, ñ, punto y apóstrofo | `María López Hernández` | — |
| `telefono` | Teléfono | texto (`inputMode="tel"`) | sí | 10 | 10 | `telefono` (10 dígitos). Normalizar: `soloDigitos` | `418 123 4567` | Lo usaremos para avisarte cuando tu equipo esté listo. |
| `correo` | Correo electrónico | correo | no | 5 | 254 | `correo`. Normalizar: `minusculas`. Único (el servidor responde 400 si ya existe) | `nombre@correo.com` | Opcional. Necesario si el cliente tendrá acceso al portal. |
| `direccion` | Dirección | area | no | — | 250 | — | `Calle Hidalgo 12, Centro` | — |

### 6.5 Equipo (C5 y modal en F1)

| campo | etiqueta | control | obligatorio | mínimo | máximo | formato o regla | placeholder | ayuda visible |
|---|---|---|---|---|---|---|---|---|
| `cliente` | Cliente | selector (con búsqueda) | sí | — | — | `id` de un cliente existente | Busca por nombre o teléfono | — |
| `tipo` | Tipo de equipo | opciones | sí | — | — | `celular`, `laptop`, `tablet` | — | — |
| `marca` | Marca | texto | sí | 2 | 50 | — | `Samsung` | — |
| `modelo` | Modelo | texto | sí | 1 | 80 | — | `Galaxy A54` | — |
| `numeroSerie` | Número de serie o IMEI | texto | sí | 4 | 60 | Solo letras, dígitos y guiones. Normalizar: `mayusculas`. Único **por cliente**: el servidor responde 400 en este campo si el cliente ya tiene un equipo con esa serie. La misma serie con otro cliente sí se permite (un aparato vendido se registra con su dueño nuevo) | `R58T90ABCDE` | Viene en la etiqueta del equipo o en Ajustes › Acerca del teléfono. |
| `color` | Color | texto | no | — | 30 | — | `Negro` | — |

### 6.6 Servicio del catálogo (C8)

| campo | etiqueta | control | obligatorio | mínimo | máximo | formato o regla | placeholder | ayuda visible |
|---|---|---|---|---|---|---|---|---|
| `nombre` | Nombre del servicio | texto | sí | 3 | 120 | — | `Cambio de pantalla` | — |
| `tipoEquipo` | Tipo de equipo | opciones | sí | — | — | `celular`, `laptop`, `tablet` | — | — |
| `precioRefaccion` | Precio de refacción | numero (prefijo `$`) | sí | 0 | 100000 | Hasta 2 decimales | `850.00` | Usa 0 si el servicio no lleva refacción. |
| `precioManoObra` | Precio de mano de obra | numero (prefijo `$`) | sí | 0 | 100000 | Hasta 2 decimales | `400.00` | — |
| `activo` | Activo | casilla (interruptor) | no | — | — | Por defecto `true` | — | Los servicios inactivos no aparecen al cotizar. |

### 6.7 Usuario (C10)

| campo | etiqueta | control | obligatorio | mínimo | máximo | formato o regla | placeholder | ayuda visible |
|---|---|---|---|---|---|---|---|---|
| `nombre` | Nombre(s) | texto | sí | 2 | 60 | Letras, espacios, acentos y ñ | `Ana` | — |
| `apellidos` | Apellidos | texto | sí | 2 | 80 | Letras, espacios, acentos y ñ | `Ramírez Soto` | — |
| `usuario` | Nombre de usuario | texto | sí (solo al crear) | 3 | 30 | Minúsculas, dígitos, punto y guion bajo. Normalizar: `minusculas`. Único. No editable después | `ana.ramirez` | Con esto inicia sesión. |
| `correo` | Correo electrónico | correo | sí | 5 | 254 | `correo`. Normalizar: `minusculas`. Único | `ana@tecnofix.mx` | Para recuperar la contraseña. |
| `telefono` | Teléfono | texto (`inputMode="tel"`) | no | 10 | 10 | `telefono`. Normalizar: `soloDigitos` | `418 123 4567` | — |
| `rol` | Rol | selector | sí | — | — | `cliente`, `recepcionista`, `tecnico`, `administrador` | — | Define qué puede ver y hacer. |
| `especialidad` | Especialidad | selector | sí si `rol = tecnico`; oculto si no | — | — | `celulares`, `laptops_tablets`, `general`. **Regla cruzada** con `rol` | — | — |
| `cliente` | Cliente ligado | selector (con búsqueda) | no; solo visible si `rol = cliente` | — | — | `id` de un cliente sin cuenta | Busca por nombre | Liga la cuenta a un cliente para que vea sus órdenes. |
| `contrasena` | Contraseña inicial | contrasena | sí (solo al crear) | 8 | 128 | Igual que 6.3 | — | El usuario podrá cambiarla con «¿Olvidaste tu contraseña?». |

### 6.8 Nueva orden (F1)

| campo | etiqueta | control | obligatorio | mínimo | máximo | formato o regla | placeholder | ayuda visible |
|---|---|---|---|---|---|---|---|---|
| `equipo` | Equipo | selector | sí | — | — | Equipo del cliente elegido | Selecciona el equipo | — |
| `fallaReportada` | Falla que reporta el cliente | area | sí | 10 | 500 | — | `No carga y se calienta al conectarlo.` | Escribe lo que dice el cliente, con sus palabras. |
| `categoriaFalla` | Categoría de la falla | selector | sí | — | — | `pantalla`, `bateria`, `carga`, `software`, `teclado`, `humedad`, `audio`, `camara`, `otro` | — | Sirve para el reporte de fallas frecuentes. |
| `accesorios` | Accesorios recibidos | casilla (grupo) | no | — | — | Lista de `id` de `/api/accesorios/` | — | Marca todo lo que deja el cliente. |
| `otrosAccesorios` | Otros accesorios | texto | no | — | 200 | — | `Funda morada` | — |
| `prioridad` | Prioridad | opciones | sí | — | — | `normal`, `urgente`. Por defecto `normal` | — | — |
| `fechaEntregaEstimada` | Fecha estimada de entrega | fecha | sí | hoy | — | No anterior a hoy | — | Se la decimos al cliente; se puede cambiar después. |
| `tecnico` | Técnico asignado | selector | no | — | — | `id` de `/api/tecnicos/`; muestra especialidad y órdenes abiertas | Sin asignar | Puedes asignarlo después. |

### 6.9 Editar orden (M1)

| campo | etiqueta | control | obligatorio | mínimo | máximo | formato o regla | placeholder | ayuda visible |
|---|---|---|---|---|---|---|---|---|
| `tecnico` | Técnico asignado | selector | no | — | — | Igual que 6.8 | Sin asignar | — |
| `prioridad` | Prioridad | opciones | sí | — | — | `normal`, `urgente` | — | — |
| `fechaEntregaEstimada` | Fecha estimada de entrega | fecha | sí | hoy | — | No anterior a hoy | — | — |

### 6.10 Iniciar diagnóstico (M2)

| campo | etiqueta | control | obligatorio | mínimo | máximo | formato o regla | placeholder | ayuda visible |
|---|---|---|---|---|---|---|---|---|
| `comentario` | Comentario | area | no | — | 500 | — | `Empiezo revisión de puerto de carga.` | Queda en el historial de la orden. |

### 6.11 Enviar cotización (M3)

| campo | etiqueta | control | obligatorio | mínimo | máximo | formato o regla | placeholder | ayuda visible |
|---|---|---|---|---|---|---|---|---|
| `diagnosticoTecnico` | Diagnóstico | area | sí | 10 | 1000 | — | `Puerto de carga dañado por humedad. Requiere cambio.` | El cliente lo leerá: escríbelo claro y sin tecnicismos. |
| `servicio` | Servicio del catálogo | selector (con búsqueda) | no | — | — | Solo servicios activos del tipo de equipo de la orden. Al elegirlo, **precarga** refacción y mano de obra (se pueden ajustar) | Selecciona un servicio | — |
| `costoRefaccion` | Refacción | numero (prefijo `$`) | sí | 0 | 100000 | Hasta 2 decimales | `850.00` | — |
| `costoManoObra` | Mano de obra | numero (prefijo `$`) | sí | 0 | 100000 | Hasta 2 decimales | `400.00` | — |
| `cargoDiagnostico` | Cargo por diagnóstico | numero (prefijo `$`) | sí | 0 | 100000 | Hasta 2 decimales | `150.00` | Se cobra aunque el cliente rechace la reparación. |

Debajo de los montos se muestra el total en vivo (suma de los tres) solo como ayuda visual; el total oficial lo calcula el backend.

### 6.12 Marcar sin reparación (M4)

| campo | etiqueta | control | obligatorio | mínimo | máximo | formato o regla | placeholder | ayuda visible |
|---|---|---|---|---|---|---|---|---|
| `comentario` | Motivo | area | sí | 10 | 500 | — | `La placa está dañada y no hay refacción disponible.` | El cliente verá este motivo. |

### 6.13 Terminar reparación (M5)

| campo | etiqueta | control | obligatorio | mínimo | máximo | formato o regla | placeholder | ayuda visible |
|---|---|---|---|---|---|---|---|---|
| `notasReparacion` | Qué se hizo | area | sí | 10 | 1000 | — | `Se cambió el puerto de carga y se probó con 2 cargadores.` | — |
| `costoFinal` | Costo final | numero (prefijo `$`) | sí | 0 | 100000 | Hasta 2 decimales. Se precarga con el total de la cotización | — | Si cambia respecto a la cotización, explícalo en las notas. |

### 6.14 Entrega y cobro (M6) y devolución (M7)

| campo | etiqueta | control | obligatorio | mínimo | máximo | formato o regla | placeholder | ayuda visible |
|---|---|---|---|---|---|---|---|---|
| `metodoPago` | Método de pago | opciones | sí | — | — | `efectivo`, `tarjeta`, `transferencia` | — | — |

El modal muestra arriba, en solo lectura, el monto a cobrar: `costoFinal` en M6; `cargoDiagnostico` (o $0.00) en M7. En M6 también muestra «Garantía de 30 días a partir de hoy».

### 6.15 Orden de garantía (M8)

| campo | etiqueta | control | obligatorio | mínimo | máximo | formato o regla | placeholder | ayuda visible |
|---|---|---|---|---|---|---|---|---|
| `fallaReportada` | Falla que reporta el cliente | area | sí | 10 | 500 | — | `La pantalla volvió a parpadear.` | Se crea una orden nueva ligada a la original, sin costo de diagnóstico. |
| `categoriaFalla` | Categoría de la falla | selector | sí | — | — | Igual que 6.8 | — | — |

### 6.16 Evidencia (M9)

| campo | etiqueta | control | obligatorio | mínimo | máximo | formato o regla | placeholder | ayuda visible |
|---|---|---|---|---|---|---|---|---|
| `imagen` | Foto | **archivo** | sí | — | 5 MB | Solo JPG o PNG (`accept="image/jpeg,image/png"`) | — | Toma la foto con buena luz, mostrando golpes o daños. |
| `momento` | Momento | opciones | sí | — | — | `recepcion`, `entrega` | — | — |

El control `archivo` no está en la lista del arquitecto del profe: hay que agregarlo (sección 9).

### 6.17 Rechazar cotización (F8)

| campo | etiqueta | control | obligatorio | mínimo | máximo | formato o regla | placeholder | ayuda visible |
|---|---|---|---|---|---|---|---|---|
| `comentario` | ¿Por qué la rechazas? | area | no | — | 500 | — | `Me parece caro, prefiero no repararlo.` | Opcional. Nos ayuda a mejorar. |

### 6.18 Calificar servicio (F9)

| campo | etiqueta | control | obligatorio | mínimo | máximo | formato o regla | placeholder | ayuda visible |
|---|---|---|---|---|---|---|---|---|
| `puntuacion` | ¿Cómo calificas el servicio? | opciones (se dibuja como **estrellas**) | sí | 1 | 5 | Entero | — | 1 = muy malo, 5 = excelente. |
| `comentario` | Comentario | area | no | — | 500 | — | `Muy rápidos y amables.` | — |

### 6.19 Filtros de la búsqueda avanzada (F2)

| campo | etiqueta | control | obligatorio | mínimo | máximo | formato o regla | placeholder | ayuda visible |
|---|---|---|---|---|---|---|---|---|
| `q` | Buscar | texto (búsqueda) | no | — | 100 | — | Folio, cliente o número de serie | — |
| `estado` | Estado | casilla (grupo) | no | — | — | Varios valores de 6.2 del backend | — | — |
| `tecnico` | Técnico | selector | no | — | — | `id` de `/api/tecnicos/` | Todos | — |
| `prioridad` | Prioridad | selector | no | — | — | `normal`, `urgente` | Todas | — |
| `desde` | Recibidas desde | fecha | no | — | hoy | — | — | — |
| `hasta` | Recibidas hasta | fecha | no | — | hoy | **Regla cruzada:** no anterior a `desde` | — | — |

Los filtros se guardan en la URL para que sobrevivan a la recarga.

### 6.20 Periodo de reportes (D2)

| campo | etiqueta | control | obligatorio | mínimo | máximo | formato o regla | placeholder | ayuda visible |
|---|---|---|---|---|---|---|---|---|
| `desde` | Desde | fecha | sí | — | hoy | Por defecto, el primer día del mes | — | — |
| `hasta` | Hasta | fecha | sí | — | hoy | **Reglas cruzadas:** no anterior a `desde`; rango máximo de 366 días | — | — |

---

## 7. Listados (configuración para el agente CRUD y el de flujo)

En pantallas pequeñas, cada listado pasa a tarjetas con los campos marcados como «móvil».

### 7.1 Clientes (C1)

| Columna | Campo | Ordenable | Móvil |
|---|---|---|---|
| Nombre | `nombreCompleto` | sí (por defecto, A–Z) | sí |
| Teléfono | `telefono` | no | sí |
| Correo | `correo` | no | no |
| Equipos | número de equipos | no | no |
| Registrado | `fechaRegistro` | sí | no |
| Acceso al portal | sí / no (tiene usuario) | no | no |

Búsqueda: nombre, teléfono, correo. Sin filtros. Acción principal: «Nuevo cliente». Desde la fila: ver, editar, eliminar (solo admin). Eliminar responde 409 si el cliente tiene equipos registrados, aunque no tengan órdenes, y también si tiene cuenta activa del portal; en los dos casos se muestra el mensaje de la API, que dice qué hacer primero (documento del backend, sección 10).

### 7.2 Equipos (C4)

| Columna | Campo | Ordenable | Móvil |
|---|---|---|---|
| Equipo | `tipo` (ícono) + `marca` + `modelo` | sí (marca) | sí |
| Número de serie | `numeroSerie` | no | sí |
| Cliente | `cliente.nombreCompleto` (enlace) | no | sí |
| Órdenes | número de órdenes | no | no |

Búsqueda: marca, modelo, número de serie. Filtros: tipo, cliente.

### 7.3 Catálogo de servicios (C7)

| Columna | Campo | Ordenable | Móvil |
|---|---|---|---|
| Servicio | `nombre` | sí (por defecto) | sí |
| Tipo de equipo | `tipoEquipo` | sí | sí |
| Refacción | `precioRefaccion` (dinero) | sí | no |
| Mano de obra | `precioManoObra` (dinero) | sí | no |
| Total | suma de ambos (solo visual) | no | sí |
| Estado | badge Activo / Inactivo | no | sí |

Búsqueda: nombre. Filtros: tipo de equipo, activo. Sin eliminar: interruptor «Activo» en la fila con confirmación.

### 7.4 Usuarios (C9)

| Columna | Campo | Ordenable | Móvil |
|---|---|---|---|
| Nombre | `nombre` + `apellidos` | sí | sí |
| Usuario | `usuario` | sí | no |
| Correo | `correo` | no | no |
| Rol | badge de rol | sí | sí |
| Estado | badge Activo / Inactivo | no | sí |

Búsqueda: nombre, usuario, correo. Filtros: rol, activo. El administrador no ve el botón «Desactivar» en su propia fila.

### 7.5 Órdenes (F2)

| Columna | Campo | Ordenable | Móvil |
|---|---|---|---|
| Folio | `folio` | sí | sí |
| Estado | badge (2.3) | no | sí |
| Cliente | `cliente.nombreCompleto` | no | sí |
| Equipo | `equipo.marca` + `equipo.modelo` | no | sí |
| Técnico | `tecnico.nombre` o «Sin asignar» | no | no |
| Prioridad | badge si es urgente | sí | sí |
| Recibida | `fechaRecepcion` | sí (por defecto, más reciente primero) | no |
| Entrega estimada | `fechaEntregaEstimada`, en `peligro` si ya pasó y la orden sigue abierta | sí | no |

### 7.6 Bitácoras (D3 y D4)

Solo lectura, sin acciones. Orden: más reciente primero.

| Bitácora de órdenes (D3) | Bitácora de seguridad (D4) |
|---|---|
| Fecha y hora, folio (enlace a F3), estado anterior → nuevo (badges), usuario, comentario | Fecha y hora, acción (con ícono), usuario (o lo que se tecleó en un login fallido), objeto, IP, botón «Ver detalle» que abre el antes/después |
| Filtros: folio, usuario, estado, desde, hasta | Filtros: acción, usuario, desde, hasta, búsqueda |

---

## 8. Dashboard y reportes

### 8.1 Inicio (D1)

La API devuelve los indicadores de cada rol (documento del backend, 11.1). El front los pinta en ese orden y cada tarjeta lleva a un listado filtrado, salvo las marcadas con «sin enlace». Una tarjeta solo lleva enlace si el rol que la ve tiene permiso de abrir el destino (matriz del backend, 7.2):

| Indicador | Al hacer clic va a | Subir es bueno |
|---|---|---|
| `ordenesAbiertas` | `/ordenes` sin filtro de cerradas | — (neutral) |
| `ingresos` (administrador) | `/reportes` (ingresos) | sí |
| `cobradoHoy` (recepción) | Sin enlace: recepción no tiene `reportes:ver` y el listado de órdenes filtra por fecha de recepción, no de entrega | sí |
| `tiempoPromedio` | `/reportes` (tiempo promedio) | **no** (bajar es verde) |
| `calificacionPromedio` | Sin enlace | sí |
| `cotizacionesPendientes` | `/ordenes?estado=revision` | **no** |
| `listasParaEntregar` | `/ordenes?estado=terminado&estado=rechazado` | — |
| `fechaVencida` | `/ordenes?vencidas=1` | **no** |
| `recibidasHoy` | `/ordenes?desde=<fecha de hoy>&hasta=<fecha de hoy>`. El dashboard calcula la fecha de hoy en hora de México (America/Mexico_City) y la manda con formato `AAAA-MM-DD` (ISO 8601, como todas las fechas de la API) | — |
| `misAbiertas`, `misUrgentes`, `porDiagnosticar`, `enReparacion`, `terminadasEnPeriodo` | `/tecnico` | — |

Visualizaciones del administrador:

| Serie | Gráfica |
|---|---|
| `ordenesPorDia` | Línea |
| `ingresosPorDia` | Barras (eje desde cero) |
| `ordenesPorEstado` | Barras horizontales ordenadas, con el color de cada estado |
| `actividadReciente` | Lista con badge de estado y tiempo relativo |

Dos reglas de la API que el frontend debe respetar al pintar las tarjetas (documento del backend, 11.1):

- **`valor` puede llegar `null`**: es un promedio o una razón sin datos en el periodo, como `tiempoPromedio` o `calificacionPromedio` cuando no hubo órdenes. No es `0`, que sí es un dato real. La tarjeta muestra «Sin datos», sin flecha ni variación.
- **`variacion` es `null` siempre** en los ocho indicadores que cuentan existencias y no hechos de un periodo: `ordenesAbiertas`, `cotizacionesPendientes`, `listasParaEntregar`, `fechaVencida`, `misAbiertas`, `misUrgentes`, `porDiagnosticar` y `enReparacion`. La tarjeta no muestra flecha ni porcentaje. Solo llevan variación `ingresos`, `tiempoPromedio`, `calificacionPromedio`, `terminadasEnPeriodo`, `recibidasHoy` y `cobradoHoy` (estos dos comparan hoy contra ayer).

### 8.2 Reportes (D2)

Pestañas, una por reporte del backend (11.2), con el periodo de la tabla 6.20 arriba y los botones «Descargar Excel» y «Descargar PDF» (descargan el archivo que genera el backend con `?formato=xlsx|pdf`).

| Reporte | Gráfica | Tabla |
|---|---|---|
| Órdenes por técnico | Barras agrupadas por técnico (recibidas, terminadas, entregadas) | Técnico, recibidas, terminadas, entregadas, abiertas |
| Tiempo promedio | Barras horizontales por tipo de equipo y por técnico | Tipo o técnico, días promedio, órdenes contadas |
| Ingresos | Barras apiladas por día (reparaciones + diagnósticos) | Día, reparaciones, diagnósticos, total; subtotal por método de pago |
| Fallas frecuentes | Barras horizontales ordenadas por categoría | Categoría, tipo de equipo, número de órdenes |

### 8.3 Librería de gráficas

El agente de dashboard del profe dice que las gráficas se hacen en SVG propio y que una librería se propone al orquestador. **Decisión: se aprueba Chart.js con react-chartjs-2**, porque el documento del caso de estudio la nombra y porque las 8 gráficas de arriba (agrupadas, apiladas, con tooltips accesibles) costarían mucho en SVG a mano. Se mantienen las reglas del agente: colores de los tokens, `role="img"` con resumen, «Ver como tabla», tooltip también con teclado y sin animaciones si el usuario pide movimiento reducido.

---

## 9. Ajustes a los agentes del profe

Cambios que cada integrante aplica al archivo del agente antes de usarlo. El resto del contenido del profe se conserva.

**En todos:**
- Encabezado con las tres claves en inglés que reconoce OpenCode: `name` (igual al nombre del archivo), `description` y `mode: subagent` (`mode: primary` solo en el orquestador). Archivo con prefijo `front-` en `.opencode/agents/` (por ejemplo `front-crud.md`).
- Sin código ni estructura de carpetas dentro del agente (regla del profesor): el agente explica qué y para qué y remite a la sección de este documento o del documento del backend. Lo que el profe ya puso en sus agentes se pasa a texto o se reemplaza por la referencia.
- Estructura de 10 piezas, igual que el agente modelo `back-arquitecto` (documento del backend, sección 16).
- Cambiar los ejemplos genéricos («productos») por las entidades de TecnoFix cuando confundan.
- Las rutas de la API llevan barra final: `/api/clientes/`, no `/api/clientes`.

**Orquestador** (`orquestador.md`, uno solo para front y back):
- Entradas: este documento y el del backend.
- Agregar al equipo el agente **Flujo de órdenes** (sección 10) y en la fase 3 lanzar: autenticación, dashboard, flujo y 4 instancias de CRUD (clientes, equipos, servicios, usuarios) en paralelo.
- Dependencias aprobadas (Cristian, 11 de diciembre): `chart.js` y `react-chartjs-2` para las gráficas; `react-router` 8; `vitest` 5.1.2 solo para desarrollo; `@vitejs/plugin-react` y `@tailwindcss/vite`. Todas con versión fija y **sin ESLint**. Cualquier otra se pide a Cristian.
- Versión de Node del proyecto: **22**, la misma que usa la revisión automática. Se fija en el proyecto (`engines` y `.nvmrc`) con el mínimo que pida `react-router` 8. Quien tenga otra versión instalada comprueba que `npm run build` también pase con la 22.

**Arquitecto** (`front-arquitecto.md`):
- No propone una convención REST: toma `docs/api/openapi.yaml` y el documento del backend como fuente. El archivo de endpoints del frontend vive dentro del propio proyecto (`frontend/docs/endpoints.md`), no en `docs/api/`, que es del arquitecto del backend, y se reduce a un enlace al OpenAPI.
- Agregar el control `archivo` a la lista de controles de las reglas (con `maximo` en bytes y `formatos` aceptados).
- Los repositorios simulados deben **reproducir el flujo de órdenes del backend**: la misma tabla de transiciones (documento del backend 9.1) y el mismo cálculo de `accionesPermitidas`. Si no, las pantallas funcionarán con mocks y fallarán con la API.
- Usuarios simulados: las mismas cuentas que publicó el backend en el paso 2, **13 en total**, con contraseña `demo1234`. Las documentadas para el guion siguen siendo `roberto` (administrador), `ana` (recepción), `luis` y `jorge` (técnicos) y `maria`, `joseluis` y `anakaren` (clientes); las demás son clientes con cuenta cuyas órdenes pasaron por aprobación. La lista exacta está en la bitácora de plataforma del backend.
- La matriz `domain/auth/permisos.js` es copia exacta de `docs/backend/permisos.md`.
- `vite.config.js` con el proxy de `/api` y `/media` hacia `http://localhost:8000` (documento del backend 2.2).
- Cliente HTTP: mismo origen. Sin CORS y sin `credentials: "include"` (basta el valor por defecto `same-origin`). Antes de la primera escritura, `GET /api/auth/csrf/`; en cada POST/PUT/PATCH/DELETE, cabecera `X-CSRFToken` **leída de la cookie en ese momento** (Django la cambia al iniciar sesión).

**Diseño UI** (`front-diseno-ui.md`):
- Entrada: sección 2 de este documento.
- Componentes adicionales: `BadgeEstado` (estado → color, ícono, etiqueta), `CampoArchivo` (control `archivo` con vista previa), `Estrellas` (control de calificación accesible, como grupo de radios), `LineaDeTiempo` (historial de la orden), `BarraDeSeguimiento` (pasos de F7), `Kanban` simple (columnas de F5 que pasan a pestañas en móvil), `SelectorConBusqueda` (cliente, equipo, servicio).
- Estilos de impresión (2.7).

**Autenticación** (`front-autenticacion.md`):
- Agregar las 4 pantallas de recuperar contraseña (P2 a P5).
- La sesión vive en la cookie httpOnly del backend; el front la consulta con `GET /api/auth/me/` al cargar. Nada en `localStorage`.
- **Excepción solo para el modo simulado** (aprobada por Cristian el 11 de diciembre): en `sessionStorage` se guardan únicamente el identificador del usuario simulado y el estado de los datos simulados, para poder probar los guardianes de ruta escribiendo la dirección a mano. Nunca contraseñas, tokens ni credenciales. Con la API real no se usa: la sesión es solo la cookie del backend, y el Integrador API deja ese código apagado.
- Mensaje de bloqueo con cuenta regresiva (429 con `reintentarEn`).

**Dashboard** (`front-dashboard.md`):
- También es dueño de Reportes (D2) y de las dos bitácoras (D3, D4).
- Usa Chart.js (8.3). Indicadores y destinos de la sección 8.

**CRUD** (`front-crud.md`): 4 instancias con la configuración de la sección 7 y los formularios 6.4 a 6.7.

**Navegación** (`front-navegacion.md`):
- Inicio por rol (3.1) y menú (3.2).
- Rutas `/login` y `/recuperar/*` en `LayoutPublico`.
- El portal del cliente usa el mismo `LayoutApp`, pero con su menú mínimo.

**QA** (`front-qa.md`): agregar los escenarios de la sección 12.

**Integrador API** (`front-integrador-api.md`):
- No hay CORS ni renovación de tokens: sesión por cookie en el mismo origen.
- Un 401 en cualquier endpoint que no sea login → `SESION_EXPIRADA` → ir a `/login` conservando la ruta de regreso. Pasa también cuando un superusuario sin rol entró antes al panel de administración (comparten la cookie): `GET /api/auth/me/` responde 401 y el front lo trata igual, sin caso especial.
- Una cuenta sin exactamente un rol que intenta entrar recibe el mismo 401 `CREDENCIALES_INVALIDAS` de una contraseña incorrecta: P1 muestra el mensaje de siempre. `rol` nunca llega `null` en la sesión.
- Un 403 con mensaje de CSRF → pedir de nuevo `/api/auth/csrf/` y reintentar **una sola vez**.
- Un **405** significa que la ruta no atiende ese método: es un error de programación del frontend, no del usuario. Se muestra el mensaje genérico de la API y se registra en la consola; no se reintenta.
- Un **409** llega en casos nuevos además de la transición inválida: borrar un cliente con equipos o con cuenta activa del portal, cambiar el cliente de un equipo que ya tiene órdenes, y cuando el administrador intenta cambiarse su propio rol. En todos se muestra el mensaje de la API tal cual, porque explica qué hacer, y se vuelve a pedir el recurso.

---

## 10. Agentes del frontend y fases

### 10.1 Equipo

| ID del agente | Origen | Pantallas |
|---|---|---|
| `orquestador` | Profe (ajustado) | Coordina front y back |
| `front-arquitecto` | Profe (ajustado) | Base, dominio, mocks, cliente HTTP |
| `front-diseno-ui` | Profe (ajustado) | Tokens, componentes, galería, impresión |
| `front-autenticacion` | Profe (ajustado) | P1–P5 |
| `front-dashboard` | Profe (ajustado) | D1–D4 |
| `front-flujo-ordenes` | **Nuevo** (10.2) | F1–F9 y modales M1–M9 |
| `front-crud` | Profe, 4 instancias | C1–C10 |
| `front-navegacion` | Profe (ajustado) | Layouts, menú, E1–E4 |
| `front-qa` | Profe (ajustado) | Verificación |
| `front-integrador-api` | Profe (ajustado) | Conexión a la API real |

### 10.2 Ficha del agente nuevo: `front-flujo-ordenes`

Se escribe con la misma estructura de los agentes del profe (rol, misión, entradas, espacio de trabajo, contratos, reglas, proceso, criterios y reporte).

**Misión:** construir todas las pantallas del ciclo de vida de la orden, del mostrador al cliente, usando los casos de uso del arquitecto y los componentes de diseño UI.

| Puede editar | No puede editar |
|---|---|
| `src/presentation/features/ordenes/` (personal: F1–F5, M1–M9) y `src/presentation/features/mis-ordenes/` (cliente: F6–F9) | Dominio, aplicación, infraestructura, composición, `components/ui/`, `layouts/`, `navigation/` y módulos de otros agentes |

**Consume:** casos de uso de órdenes, clientes, equipos, servicios, accesorios y técnicos; reglas de los formularios 6.8 a 6.18; componentes de 9 (diseño UI); `useSesion().puede`.

**Publica:** `rutas.js` de ambos módulos y los destinos de enlace de la sección 8.1 (por ejemplo, `/ordenes?estado=revision`).

**Reglas propias:**
- Los botones de acción salen **solo** de `accionesPermitidas`. Nunca se decide con el rol o el estado en la pantalla.
- Después de cada acción, se vuelve a pedir la orden y se muestra el nuevo estado; no se actualiza «a mano» en memoria.
- Un 409 (transición inválida, ya calificada) muestra el mensaje de la API y recarga la orden: otra persona pudo haberla cambiado.
- El portal del cliente se diseña primero para 360 px de ancho.

**Criterios de aceptación:**
- [ ] El recorrido del guion (sección 12) se completa con datos simulados y, después, con la API.
- [ ] Ningún botón de acción aparece si no viene en `accionesPermitidas`.
- [ ] F1 registra una orden con cliente y equipo nuevos sin salir de la pantalla.
- [ ] F4 se imprime en una hoja carta, sin menú ni botones.
- [ ] F7 muestra la barra correcta para órdenes normales y para rechazadas o devueltas.
- [ ] F5 y F6 se usan bien en 360 px (pestañas y tarjetas).
- [ ] Todos los modales cumplen las reglas de formularios y de foco del agente de diseño UI.

### 10.3 Fases conjuntas front y back

| Fase | Backend | Frontend | Empieza cuando |
|---|---|---|---|
| 1 | B1 Arquitecto (OpenAPI declarado) | — | Existen ambos documentos |
| 2 | B2 Base de datos | Arquitecto del front (dominio y mocks desde el OpenAPI) y diseño UI | Hay `openapi.yaml` y `contratos.md` |
| 3 | B3 Autenticación, flujo, CRUD, reportes | Autenticación, dashboard, flujo y 4 CRUD | Fase 2 de su lado terminada |
| 4 | B4 QA y seguridad | Navegación | Fase 3 de su lado terminada |
| 5 | — | QA con datos simulados | Navegación integró todo |
| 6 | — | Integrador API + regresión de QA contra la API | B4 aprobó y QA front aprobó con mocks |
| 7 | B5 Despliegue (compose con el front compilado) | — | Fase 6 aprobada |

---

## 11. Datos simulados

- Al menos 25 registros por entidad, iguales en volumen y estilo a `seed_demo` del backend (documento del backend 14.1): nombres, equipos y montos verosímiles de Dolores Hidalgo y alrededores.
- Los mismos 7 casos de la tabla de `preparar_demo`, para poder ensayar el guion sin backend.
- **El acceso también se simula**, porque Autenticación prueba con estos datos y no puede editar los repositorios del arquitecto: el bloqueo tras cinco intentos fallidos, que responde con el tiempo de espera en segundos; la recuperación de contraseña, que responde igual exista o no el correo y rechaza un enlace inválido o vencido; y la sesión vencida.
- **Las reglas del flujo son las que el backend ya implementó**, no una interpretación propia (documento del backend, 9.1 y sección 15.4): el administrador solo puede iniciar el diagnóstico, mientras que cotizar, terminar y marcar sin reparación piden ser el técnico asignado; subir evidencia sigue las reglas de `flujo.py`; no hay límite de órdenes de garantía por orden original. Cuando el paso 3 del backend esté en `main`, `acciones_permitidas` de `flujo.py` es la referencia para comprobarlo.
- Las mismas formas de error (`{ mensaje, codigo, errores }`) y los mismos códigos.
- Latencia y fallas configurables, como pide el arquitecto del profe, para ver los estados de carga y error.

---

## 12. QA del frontend

Además de lo que ya pide el agente de QA del profe:

**Guion de punta a punta (con mocks y con API):**
1. `ana` (recepción) registra una orden con cliente y equipo nuevos e imprime el ticket.
2. `luis` (técnico) inicia el diagnóstico y envía la cotización eligiendo un servicio del catálogo.
3. `maria` (cliente, en 360 px) ve el aviso, revisa la cotización y la aprueba.
4. `luis` termina la reparación.
5. `ana` registra la entrega y el cobro; el ticket muestra la sección «Entrega».
6. `maria` califica con 5 estrellas.
7. Variante: el cliente rechaza y `ana` registra la devolución con el cobro del diagnóstico.
8. `roberto` (admin) ve el dashboard, descarga un reporte en Excel y en PDF y revisa ambas bitácoras.

**Verificaciones específicas:**
- Cada rol solo ve su menú y su inicio (3.1 y 3.2); entrar por URL a una ruta ajena muestra E1.
- Un cliente que abre `/mis-ordenes/<folio de otro>` ve E2.
- Ningún botón de acción de orden aparece fuera de `accionesPermitidas`.
- Bloqueo de login: el quinto intento fallido ya responde 429 y muestra la cuenta regresiva.
- Recuperar contraseña de punta a punta con la bandeja de Mailpit.
- Impresión del ticket (vista previa de impresión del navegador).
- Contraste y foco con la paleta elegida (Lighthouse ≥ 95 en accesibilidad en P1, F1, F3, F7 y D1).
- Formularios: cada fila de la sección 6 con sus casos límite (el agente del profe ya trae la tabla de casos).

---

## 13. Lo que este documento fija también para el backend

Las tablas de formularios agregan límites que el backend debe validar igual. Ya están en el documento del backend desde la versión 1.2:

| Tema | Regla |
|---|---|
| Campos del usuario en la API | `nombre`, `apellidos`, `usuario`, `correo`, `telefono`, `rol`, `especialidad`, `cliente`, `activo`; `contrasena` solo al crear |
| Montos | Máximo $100,000.00 por campo (refacción, mano de obra, diagnóstico, costo final, precios del catálogo) |
| Terminar reparación | `notasReparacion` obligatoria (10–1000) |
| Cotizar | `diagnosticoTecnico` obligatorio (10–1000) |
| Marcar sin reparación | `comentario` obligatorio (10–500) |
| Equipo | `marca` 2–50, `modelo` 1–80, `numeroSerie` 4–60 en mayúsculas (letras, dígitos y guiones), `color` hasta 30 |
| Usuario | `usuario` 3–30 (minúsculas, dígitos, punto y guion bajo); `especialidad` obligatoria si el rol es técnico |
| Reportes | `hasta` no anterior a `desde`; rango máximo de 366 días |
| Garantía | La orden de garantía no lleva cargo de diagnóstico |
| Filtro de órdenes | `vencidas=1`: abiertas con fecha estimada anterior a hoy |

Si el equipo cambia alguno de estos límites, se cambia en los dos documentos.
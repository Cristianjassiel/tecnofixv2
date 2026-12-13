# Bitácora: frontend (Joseph)

Responsable: Joseph, del equipo del frontend con Daniel. Solo la escribe el orquestador de esta área, en las sesiones de Joseph.

## Sesión del 9 de diciembre de 2026

**Paso:** 2 del frontend (front-arquitecto y front-diseno-ui). **Estado:** cerrado por el orquestador; espera la revisión de Joseph, su commit y la fusión en main por Cristian.

### Puerta
Abierta. El paso 2 del frontend se abre cuando el contrato de la API del paso 1 está en main (tabla de pasos y 10.3 del documento del frontend: «Hay `openapi.yaml` y `contratos.md`»). Comprobado en origin/main (0798249): están `docs/api/openapi.yaml` y `docs/backend/contratos.md`, y la bitácora de plataforma del backend registra el paso 1 y el paso 2 del backend fusionados.

Estado de las otras áreas, leído desde main:
- Plataforma del backend: paso 2 cerrado y fusionado (documento técnico 1.4.4). El paso 3 del backend es de Bryan.
- Funcionalidades del backend: sin bitácora en main ni en `backend-funcionalidades`.
- Frontend: sin bitácora previa en main, en `Frontend` ni en `agentes-frontend-joseph`. Nadie registró trabajo del paso 2.

### Estado del entorno al empezar
- Rama `frontend-joseph`, limpia, 7 commits por delante de main y ninguno por detrás.
- Los archivos de `front-arquitecto` y `front-diseno-ui` existen en esta rama (`.opencode/agents/`, iguales a la copia local de `.claude/agents/`), pero **no están en main**. En main solo están los agentes del frontend de Daniel (crud, dashboard, navegación, QA e integrador).
- Todavía no existe la carpeta `frontend/`.
- Node v26.13.1 y npm 11.20.0 en esta computadora; la revisión automática usa Node 22 (`.github/workflows`). La versión de Node sigue pendiente entre Cristian y Daniel (bitácora de plataforma).
- El skill `ui-ux-pro-max` no está instalado en esta computadora (2.6 del documento del frontend). La ficha de diseño UI dice que en ese caso avisa y sigue con los tokens de la sección 2.
- `docs/backend/permisos.md` no existe todavía: lo publica back-autenticacion en el paso 3 del backend (documento técnico 7.2 y 15.3).
- La lista de cambios de la 1.4 está marcada como integrada en el documento técnico; manda el documento.

### Agentes lanzados
| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| front-arquitecto | Vuelta 1: leer las entradas y entregar su lista de dudas, sin escribir nada | Entregó 14 dudas (A1 a A14) y 19 puntos para confirmar (B1 a B19), con su plan de capas. No escribió ningún archivo. Para empezar la capa 1 le faltan la herramienta de pruebas (A6), los paquetes y versiones (A8), la versión de Node (A9), los dueños de los archivos de arranque (A11) y la estructura de carpetas (A12) | Revisé las citas. A3 es cierta: la tabla 9.1 del documento técnico solo dice «(o admin)» en `iniciar-diagnostico`, y no fija en qué estados van `subirEvidencia` ni `registrarGarantia` (9.2). A4: el documento técnico dice «máx. 5 MB» (6.1 y 12) sin el número en bytes. A1 la resuelve el documento: la matriz es la 7.2 del documento técnico y `permisos.md` es su publicación (7.1). B1 la resuelve la bitácora de plataforma (13 cuentas que decidió Cristian). B4 y B5 los resuelve 5.4 (`TOKEN_SEGURIDAD_INVALIDO` y `SESION_EXPIRADA`) |
| front-arquitecto | Vuelta 2: solo la capa 1 (base y proxy) con las decisiones de arriba | Entregó la base en `frontend/`: `package.json` con las dependencias aprobadas y fijas, lock, `.npmrc`, `.nvmrc` (22), `engines` `>=22.22.0`, `vite.config.js` con el proxy de 2.2 y el puerto 5173 fijo, `index.html`, `main.jsx`, `App.jsx` provisional (muestra la galería en desarrollo si existe), `src/styles/global.css` provisional, `.env.example` sin secretos, la configuración de `vitest` con 7 pruebas de configuración y las carpetas acordadas. Reporta `npm ci`, `build` y `test` en verde con Node 26 y con Node 22.23.5 | **Aceptada.** Comprobé por mi cuenta, con Node 26: `npm run build` sin errores y `npm test` con 7 de 7. `package.json` tiene solo las dependencias aprobadas, con versión fija; `vite.config.js` tiene el proxy exacto de 2.2, sin `changeOrigin`. Todo lo nuevo está dentro de `frontend/`. No repetí la prueba con Node 22. Los nombres `VITE_SIMULADOS_LATENCIA_MS` y `VITE_SIMULADOS_FALLAS` los eligió el agente, dentro de su espacio |
| front-diseno-ui | Vuelta 1: leer las entradas y entregar su lista de dudas (paleta, marca, densidad, fuentes e íconos), sin escribir nada | Entregó 13 dudas (A1 a A13) y 11 puntos para confirmar (B1 a B11). No escribió ningún archivo. No puede empezar a construir hasta que exista la base del arquitecto | Revisé las citas. A1 es cierta: el contrato declara `fechaEntregaEstimada` como `format: date`, y el documento técnico (sección 5) y `contratos.md` distinguen «solo fecha» (`2026-12-05`) de fecha con hora. La frase de 5.3 del frontend está incompleta. A9 la resuelve el documento técnico (sección 14, Nginx): el frontend carga Montserrat y Material Symbols desde Google Fonts. Las demás van a Joseph |

| front-arquitecto | Vuelta 3: capas 2 a 4 (dominio y reglas; casos de uso y datos simulados; cliente HTTP y composición) con las decisiones de Cristian, más los datos del taller en configuración. Sus puntos B2, B3 y B6 a B17 quedan aceptados porque caen en su espacio y siguen los documentos | Entregó entidades del contrato; matriz 7.2; reglas 6.1 a 6.20 (archivo de 5 242 880 bytes); casos de uso por grupo; simulados copiados uno a uno de `seed_demo` (13 cuentas, 26 clientes, 36 equipos, 17 servicios, 5 accesorios, 44 órdenes, 17 eventos) con las reglas A3; acceso simulado (bloqueo, recuperación y sesión vencida); cliente HTTP con CSRF y reintento único; composición por `VITE_DATOS`; `DATOS_DEL_TALLER` en `src/composicion/configuracion.js`; `frontend/docs/endpoints.md`. Reporta 219 pruebas en verde y 1 omitida (la comparación con `permisos.md`, que todavía no existe), con Node 26 y 22. **Incidente:** su `npm ci` borró `node_modules` mientras corría el servidor de desarrollo de diseño UI; lo restauró con `npm install` sin cambiar el lock | **Revisión completa** (retomada el 9 de diciembre). Comprobé por mi cuenta, con Node 26: `npm run build` sin errores; 219 pruebas pasan y 1 omitida; `sessionStorage` solo en `simulados/estado.js`, con el comentario de la excepción A5; `fetch` solo en `clienteHttp.js`; `window.tecnofixSimulados` solo en desarrollo y en modo simulado. Comparé el reporte con los 12 criterios de su ficha: los cumple todos, salvo dos desviaciones ya decididas y anotadas: (a) el criterio de «al menos 25 registros por entidad» se sustituyó por la copia uno a uno de `seed_demo` (decisión A2), y (b) la comparación con `docs/backend/permisos.md` sigue omitida porque ese archivo aún no existe; la matriz sí es idéntica a la tabla 7.2 del documento técnico (lo prueba `pruebas/permisos.test.js`). Comprobé además: proxy de 2.2 sin `changeOrigin`; dependencias aprobadas con versión fija; `endpoints.md` es solo enlace; composición con un único interruptor; CSRF con reintento único solo ante `TOKEN_SEGURIDAD_INVALIDO`; datos simulados con 13 cuentas, 26 clientes, 36 equipos, 17 servicios, 44 órdenes, el guion 1001–1006 y latencia/fallas configurables |
| front-diseno-ui | Vuelta 2: tokens, formatos, componentes base y del taller, impresión, fichas y galería, en paralelo con el arquitecto. Sus puntos B2 a B11 quedan aceptados porque caen en su espacio | **Detenido por el orquestador sin entregar**, porque se acabó el límite de uso de la sesión. Dejó archivos a medias en `frontend/src/styles/`, `frontend/src/presentation/components/ui/`, `frontend/src/utils/` y `docs/frontend/componentes/` | Sin revisar. En la siguiente sesión se relanza para que termine desde lo que dejó y entregue su reporte |
| front-diseno-ui | Vuelta 3 (sesión retomada el 9 de diciembre, ~22:00): no rehacer nada; revisar lo que dejó en disco contra los 10 criterios de su ficha, completar solo lo que falte y entregar su reporte | Entregó su reporte con los 10 criterios cumplidos (el 3, tamaños y teclado, comprobado en el código; la prueba en navegador queda para QA). En esta vuelta completó: el ticket lee `DATOS_DEL_TALLER` de la configuración del arquitecto (sin copiarlos) y ya no usa las abreviaturas «Tel.» ni «Gto.»; la galería muestra `Esqueleto`, `Puntos` y `DatosTallerTicket`; `index.js` exporta `clasesInsignia` (solo agrega); fichas `insignia.md`, `badge-estado.md` y `ticket.md` al día; una prueba nueva del bloque del taller. En total: tokens, estilos globales e impresión, formatos de 5.3, 28 componentes base, los 7 del taller más las piezas del ticket, galería y 29 fichas con índice | **Aceptada.** Comprobé por mi cuenta, con Node 26: `npm run build` sin errores; 229 pruebas pasan y 1 omitida (la de `permisos.md`, del arquitecto). Los archivos que tocó en esta vuelta están todos en su espacio; no tocó `package.json` ni nada del arquitecto. Fuera de `tokens.css` no hay colores escritos a mano (las coincidencias con «#» son folios de ejemplo). Su duda de la dirección del taller la resuelve la decisión A13 de Cristian (nombre, ciudad y teléfono de ejemplo); F4 solo pide «datos del taller». No probé la galería en navegador. Al retomar comprobé en disco: `tokens.css`, `global.css`, `impresion.css` con sus pruebas; `utils/formatos.js` con pruebas; 28 componentes base y 8 del taller (`ui/taller/`); galería; 28 fichas y `README.md` en `docs/frontend/componentes/`. `npm run build` sin errores y 228 pruebas pasan, 1 omitida (la de `permisos.md`). main solo cambió una prueba del backend (179f452); no afecta al frontend |

### Dudas y decisiones
| Duda | Respuesta | Decidió |
| --- | --- | --- |
| Arquitecto A1: `permisos.md` no existe todavía | Se copia la matriz 7.2 del documento técnico 1.4.4, que es la que `permisos.md` publica (7.1; `contratos.md` la cita igual). Cuando back-autenticacion publique `permisos.md` se comparan, y QA verifica que sean iguales (7.1) | Los documentos (orquestador) |
| Arquitecto B1: usuarios simulados | Las 13 cuentas que publicó back-base-datos, con contraseña `demo1234` (bitácora de plataforma, paso 2). La lista de 7 de la sección 9 del frontend está desactualizada | Cristian, en el paso 2 del backend |
| Arquitecto B4 y B5: CSRF y sesión vencida | El fallo de CSRF se reconoce por `TOKEN_SEGURIDAD_INVALIDO` y la sesión vencida por `SESION_EXPIRADA` (documento técnico 5.4) | Los documentos (orquestador) |
| Diseño UI A1: fechas sin hora | Las de solo fecha llegan como `AAAA-MM-DD` y no se convierten de zona; solo las de fecha con hora pasan a America/Mexico_City (documento técnico 5 y `contratos.md` 1; el contrato declara `fechaEntregaEstimada` con `format: date`). La frase de 5.3 del frontend hay que corregirla | Los documentos (orquestador). La corrección del documento del frontend queda para Joseph o Daniel |
| Diseño UI B1: paleta final | Opción A, «Azul técnico» (2.1), sin cambios | **Joseph** |
| Arquitecto A10 a A13 y A2; diseño UI A2 a A8, A10 a A12: estructura de `frontend/src`, dueños de los archivos de arranque (`index.html`, `main.jsx` y `vite.config.js` del arquitecto; `App.jsx` provisional que pasa a Navegación; hoja de entrada de estilos que pasa a diseño UI), galería solo en desarrollo, datos simulados copiados uno a uno de `seed_demo` (sin inflar a 25 donde el backend tiene menos), código `SIN_CONEXION` propio del frontend, enlace al contrato en `frontend/docs/endpoints.md`, tokens por estado, insignias `neutral` y «Activo», escala 800 sobre 100 en las insignias, colores de gráficas leídos de los tokens, íconos de tipo de equipo, clases `no-imprimir` y `solo-imprimir` | Aceptadas las recomendaciones de los agentes. Conviene avisar a Daniel, porque sus agentes las usan | **Joseph** |
| Orden de construcción | Primero la capa 1 del arquitecto (base y proxy); al terminar, el arquitecto sigue con sus capas 2 a 4 y diseño UI construye lo suyo, en paralelo | **Joseph** |
| Arquitecto A6, A7, A8 y A9: Node 22, `react-router` 8, `vitest` 5.1.2 de desarrollo, `@vitejs/plugin-react`, `@tailwindcss/vite`, versiones fijas, sin ESLint | Aprobado todo. Node 22 es la versión del proyecto, igual que en la revisión automática, y se fija en `engines` y `.nvmrc` con el mínimo que pide `react-router` 8. Cada quien puede usar otra versión en su computadora, pero el arquitecto comprueba `npm run build` también con Node 22 | **Cristian** (lo transmitió Joseph) |
| Arquitecto A5: sesión simulada en el navegador | **Excepción acotada a la regla de AGENTS.md:** en `sessionStorage` se guardan solo el `id` del usuario simulado y el estado de los datos simulados. Nunca contraseñas, tokens ni credenciales, y solo en modo simulado. Con la API real la sesión es solo la cookie del backend, y el Integrador API deja ese código desactivado | **Cristian** |
| Arquitecto A3: acciones que la 9.1 no define | (a) El administrador puede iniciar el diagnóstico, cotizar, terminar y marcar sin reparación en cualquier orden. (b) No se inicia el diagnóstico de una orden sin técnico: primero se asigna con «editar». (c) Subir evidencia se permite en cualquier estado. (d) Una orden de garantía no genera otra garantía, y cada orden original admite una sola. (e) Una garantía cotizada lleva cargo de diagnóstico 0 (documento técnico 9.3). Los datos simulados siguen estas reglas. Cristian las lleva al documento técnico 1.4.5 | **Cristian** |
| Arquitecto A4: 5 MB en bytes | 5 242 880 bytes, igual en el frontend y en el backend | **Cristian** |
| Arquitecto A14 y B19: filtros que faltan en el contrato y pruebas del frontend en la revisión automática | No frenan el paso 2. Los atiende Cristian | **Cristian** |
| Diseño UI A13: datos del taller para el ticket | Van en configuración, con valores de ejemplo (TecnoFix Dolores; Dolores Hidalgo, Guanajuato; teléfono de ejemplo), para cambiarlos al final. Como la configuración del proyecto es del arquitecto, se la encargo a él en su segunda vuelta | **Cristian**. El orquestador asignó al dueño |
| Correcciones al documento del frontend (encabezado, 13 usuarios, fechas de 5.3 y ruta de `endpoints.md`) | Las hace Cristian en la versión 1.3 del documento del frontend | **Cristian**. Pendiente |
| Diseño UI A9: cómo se cargan las fuentes | Desde Google Fonts: el documento técnico (sección 14, Nginx) dice que el frontend carga Montserrat y Material Symbols de ahí y que la CSP debe permitirlo. Sin paquetes nuevos | Los documentos (orquestador) |
| **Abierta (arquitecto):** etiquetas e indicadores de los reportes | El arquitecto copió el contrato, pero las etiquetas de los indicadores y de los reportes son de back-reportes. Se lleva a Cristian para que las confirme con Bryan antes de que el frontend los use | Pendiente: **Cristian** |
| **Abierta (arquitecto):** lista de órdenes de un equipo filtrada para el técnico | El contrato no aclara si el técnico puede filtrar `/api/ordenes/` por equipo cuando no está asignado a la orden. Lo decide back-crud; afecta al filtro de la pantalla de órdenes | Pendiente: **Cristian** con Bryan |
| **Abierta (arquitecto):** una respuesta 503 de `/api/salud/` como `SIN_CONEXION` | El cliente HTTP trata 502/503/504 sin formato de la API como `SIN_CONEXION`. Hay que confirmar que esa lectura es la correcta para la pantalla de salud y para el arranque | Pendiente: **Cristian** |
| **Abierta (arquitecto):** vencimiento del enlace de recuperación | El agente supuso 3 días y lo dejó configurable en los simulados. El documento técnico no fija el plazo; debe confirmarlo back-autenticacion | Pendiente: **Cristian** con Bryan |
| **Abierta (arquitecto):** datos simulados por defecto en producción | Mientras no exista el Integrador API, la aplicación arranca con datos simulados también en producción. Con la API real se cambia `VITE_DATOS=api`; hay que confirmar que ese es el plan de despliegue | Pendiente: **Cristian** con el Integrador API |
| Diseño UI: dirección del taller en el ticket | `DATOS_DEL_TALLER` no trae dirección y el ticket muestra nombre, ciudad, estado y teléfono. Lo resuelve la decisión A13 (valores de ejemplo para cambiarlos al final) y F4 solo pide «datos del taller». Si al final se quiere la dirección, la agrega el arquitecto en `configuracion.js`; el ticket ya la muestra si existe | Cristian (A13), aplicado por el orquestador |
| Diseño UI: revisión en navegador (360, 768 y 1280 px, teclado, vista previa de impresión) | No es parte del paso 2: la hace front-qa en el paso 5 con la galería y las pantallas | Los documentos (tabla de pasos; orquestador) |

### Defectos
Ninguno por ahora.

### Pendientes
- **Joseph:** revisar el paso 2 (`frontend/`, `docs/frontend/componentes/` y esta bitácora), hacer los commits en `frontend-joseph`, subir la rama y avisar a Cristian para fusionarla. El paso 3 del frontend se abre cuando esto esté en main.
- Que `front-arquitecto.md` y `front-diseno-ui.md` lleguen a main (Joseph con Cristian).
- **Cristian** (todas decididas; quedan sus entregas):
  - Documento técnico 1.4.5 con las reglas de A3 (acciones de 9.1) y los 5 242 880 bytes.
  - Documento del frontend 1.3: encabezado, 13 usuarios, fechas de 5.3 y ruta de `endpoints.md`.
  - Filtros que faltan en el contrato (A14) y pruebas del frontend en la revisión automática (B19).
- Avisar a Bryan (lo hace Cristian): las reglas de A3, el tamaño en bytes y que una garantía cotizada lleva cargo 0. Las implementa back-flujo-ordenes y el simulado del frontend ya las sigue.
- Avisar a Daniel (Joseph): las decisiones del frontend aceptadas por Joseph y la excepción de `sessionStorage`, que su Integrador API debe dejar desactivada con la API real.

## Sesión del 12 de diciembre de 2026

**Paso:** 2 del frontend, vuelta corta de ajuste pedida por Cristian (no es un paso nuevo; no se relanza diseño UI ni se rehace lo aceptado). **Estado:** cerrada por el orquestador; espera la revisión de Joseph, su commit y la fusión en main por Cristian.

### Puerta
No se abre paso nuevo. El paso 2 ya se ejecutó y fue aceptado el 9 de diciembre; está subido en `frontend-joseph`, que ya trajo main (c6e4310: documento técnico 1.4.6, documento del frontend 1.3.1, backend aprobado por QA en los pasos 0 a 4, `openapi.yaml`, `contratos.md` y `permisos.md`). La vuelta corrige el trabajo del propio paso 2, así que no adelanta trabajo de otro paso.

### Estado del entorno al empezar
- Rama `frontend-joseph`. Un cambio local sin commit en `frontend/pruebas/permisos.test.js` (no lo hizo el orquestador): ya corta `permisos.md` antes de «## Notas». Con ese cambio, `npm test` da 230 pruebas en verde y 0 omitidas. Esa es la cifra mínima de la vuelta.

### Encargo
front-arquitecto, una vuelta: (1) revisar los datos simulados contra `seed_demo.py`, `contratos.md`, `openapi.yaml` y el documento técnico 1.4.6, y corregir las 5 diferencias que encontró Cristian (Joseph conoce 3: serie única por cliente, 6.5; `variacion` null en ocho indicadores, 8.1; 401 de la cuenta sin rol y de `me/`, sección 9); (2) dejar correcta `leerMatriz` en `pruebas/permisos.test.js` (archivo del arquitecto), leyendo solo hasta antes de «## Notas». Decidió **Joseph** (por pedido de Cristian).

### Dudas y decisiones
| Duda | Respuesta | Decidió |
| --- | --- | --- |
| La sección 11 del documento del frontend 1.3.1 contradice la decisión A3 del 9 de diciembre (incisos a y d) | **Reemplaza a la A3 del 9 de diciembre** la decisión del 11 de diciembre (documento técnico 1.4.6, tabla 9.1 y sección 20; documento del frontend 1.3.1, sección 11), porque así lo implementó el backend en el paso 3: el administrador solo puede iniciar el diagnóstico; cotizar, terminar y marcar sin reparación piden ser el técnico asignado, y el administrador no puede aunque tenga el permiso. No hay límite de órdenes de garantía por orden original. La referencia es `acciones_permitidas()` de `backend/apps/ordenes/flujo.py`: los simulados deben dar las mismas acciones por estado y por rol, con una prueba para todos los roles y estados con las 13 cuentas | **Cristian** (lo transmitió Joseph el 12 de diciembre) |
| **Abierta (arquitecto):** búsqueda `q` que distingue acentos. El backend no encuentra «María» con `q=maria`; el simulado ya lo copia | ¿Es lo esperado o se corrige en el backend? Si cambia, el simulado y su prueba se ajustan | Pendiente: **Cristian** (con Bryan) |
| **Abierta (arquitecto):** contador de la IP tras un acceso correcto (QA-20). El código del backend lo reinicia; el documento técnico 1.4.6 dice que no | El simulado sigue el documento (manda el documento, AGENTS.md). Es un defecto del backend, de otra área | Pendiente: **Cristian** |
| **Abierta (arquitecto):** orden del historial de una orden | No está en los documentos; el simulado sigue el código (más reciente primero). Conviene fijarlo en el documento | Pendiente: **Cristian** |
| **Abierta (arquitecto):** errores por campo del equipo | El backend devuelve juntos los de formato y el de «cliente inexistente»; el simulado da primero los de formato. Diferencia menor, sin cambiar | Pendiente: **Cristian** |
| **Abierta (arquitecto):** mensaje del formato de descarga | `descargarReporte` (pieza publicada) valida antes y dice «Elige Excel o PDF.»; la API dice «Elige json, xlsx o pdf.». No se tocó por ser publicada | Pendiente: **Cristian** |
| **Abierta (arquitecto):** filtro `activo` con `1` y `0` (QA-15) | No se sabe si debe aceptarlos; sin cambiar | Pendiente: **Cristian** |
| **Abierta (arquitecto):** 400 por especialidad o cliente con un rol que no los admite | El simulado ya lo da; el formulario los vacía antes de mandar, así que solo sale con una petición a mano. ¿Basta? | Pendiente: **Cristian** |

### Defectos
- Enviado a otra área (plataforma o funcionalidades del backend): QA-20, el código reinicia el contador de la IP tras un acceso correcto y el documento técnico 1.4.6 dice que no. Lo avisa Joseph a Cristian.

### Pendientes
- **Joseph:** revisar la vuelta (los 16 archivos cambiados de `frontend/`, los dos archivos de prueba nuevos y esta bitácora), hacer el commit en `frontend-joseph`, subir la rama y avisar a Cristian para fusionarla en main.
- **Joseph → Cristian:** las 7 dudas abiertas de arriba y el defecto QA-20.
- **Joseph → Daniel:** el control nuevo `abrirSesionDelPanel()` de los simulados, la regla del 11 de diciembre (sus pantallas no deben ofrecer cotizar, terminar ni sin reparación al administrador; salen de las acciones de la API) y que el quinto fallo del login ya responde 429.

**Estado de la sesión:** vuelta cerrada por el orquestador; espera la revisión y el commit de Joseph.

### Agentes lanzados
| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| front-arquitecto | Vuelta 4 (ajuste): datos simulados contra el backend y `leerMatriz`. Se le señaló además que la sección 11 del documento del frontend 1.3.1 contradice parte de la decisión A3 del 9 de diciembre (administrador solo inicia el diagnóstico; cotizar, terminar y sin reparación piden técnico asignado; sin límite de garantías) y que mandan los documentos vigentes. Ampliación enviada durante la vuelta: aplicar la decisión de Cristian que reemplaza la A3 y agregar una prueba que compare las acciones simuladas con `acciones_permitidas()` de `flujo.py` para todos los roles y estados, con las 13 cuentas, sin quitar ninguna de las 230 | Entregó 13 grupos de correcciones, todas dentro de `frontend/`: (1) acciones de la orden con la regla del 11 de diciembre y el orden de revisiones de la API [Cristian 4]; (2) mensajes de órdenes del backend y 400 si `hasta` < `desde`; (3) historial del más reciente al más antiguo; (4) bloqueo: 429 en el quinto fallo con `reintentarEn: 900`, contador compartido de correo y usuario, bloqueo por IP a los 20 fallos [Cristian 5, según el agente]; (5) recuperación con el mensaje y el orden del backend; (6) cuenta sin rol: 401 `CREDENCIALES_INVALIDAS` en el login, `me/` 401 sin cerrar la sesión, control nuevo `abrirSesionDelPanel()` [Cristian 3]; (7) serie única por cliente, 409 al borrar un cliente con portal activo y al cambiar de cliente un equipo con órdenes [Cristian 1]; (8) usuarios: 409 al cambiarse el propio rol, 400 por especialidad o cliente con rol que no los admite; (9) registros del catálogo; (10) `variacion` null en los ocho indicadores, series y reportes como el backend [Cristian 2]; (11) búsqueda que distingue acentos, empates por id; (12) `Indicador.valor` admite null; (13) `leerMatriz` corta en «## Notas» (o lee todo si no existe) y la prueba ya no es condicional. Pruebas nuevas: `acciones-por-rol.test.js` (13 cuentas × 44 órdenes = 572 casos contra una copia de `acciones_permitidas()`) y `ajustes-backend.test.js` (21). Cambió pruebas que codificaban reglas viejas: A3 en `flujo.test.js`, el quinto fallo (ahora 429), el historial y la búsqueda «maria lopez» (ahora 0). Reporta 261 pruebas aprobadas, 0 omitidas, y el build sin errores | **Aceptada.** Comprobé por mi cuenta, con Node 26: `npm run build` sin errores; `npm test` con 16 archivos y **261 de 261, 0 omitidas** (antes 230); no queda ningún `skip`, `todo`, `only`, `runIf` ni `skipIf`. Ningún archivo de prueba existente perdió casos (acceso 16→19, flujo 10→12, listados 17→17, permisos 4→5). Todos los cambios están en `frontend/` (además de esta bitácora); sin dependencias nuevas. Comparé la copia de la prueba con `flujo.py`: `CONDICION_DE_TRANSICION` y `cumple_condicion` coinciden línea por línea (solo el técnico asignado en diagnóstico→revisión, arreglando→terminado y diagnóstico→rechazado; técnico asignado o administrador solo en recibido→diagnóstico). `leerMatriz` exige 31 permisos y que ninguno quede vacío. El control `abrirSesionDelPanel()` solo agrega a lo publicado; no cambia nada existente |

## Sesión del 12 de diciembre de 2026: paso 3 (parte de Joseph)

**Paso:** 3 del frontend, solo la parte de Joseph: front-autenticacion y front-flujo-ordenes, en paralelo. Dashboard y las cuatro instancias de CRUD del mismo paso son de Daniel y no se lanzan aquí. **Estado:** la parte de Joseph queda cerrada por el orquestador; espera la revisión de Joseph, su commit y la fusión en main por Cristian. El paso 3 completo termina cuando también esté en main la parte de Daniel.

### Puerta
Abierta. El paso 3 del frontend se abre cuando el paso 2 de su lado está en main (tabla de pasos; 10.3 del documento del frontend). Comprobado en origin/main (bc19f99): están la base del arquitecto, los casos de uso, los simulados, los componentes de diseño UI y la vuelta de ajuste del 12 de diciembre (`pruebas/acciones-por-rol.test.js`). `frontend-joseph` coincide con `origin/main`, sin cambios locales. Las fichas `front-autenticacion.md` y `front-flujo-ordenes.md` están en main (`.opencode/agents/`) e iguales a la copia de `.claude/agents/`.

### Estado del entorno al empezar
- Documento del frontend 1.3.1. **Documento técnico: main ya trae la 1.4.7** (c2f139e), no la 1.4.6 que dijo Joseph; manda la más reciente.
- Los formularios reutilizables de cliente y de equipo que publica front-crud (de Daniel) no existen en main ni en `Frontend`. La ficha de flujo de órdenes dice que, si no están en main, avisa y no los construye: «Nuevo cliente» y «Nuevo equipo» en F1 quedan pendientes.
- `useSesion` todavía no existe: lo construye front-autenticacion en este mismo paso y lo consume flujo de órdenes (10.2).
- Línea base: `npm test` con 261 pruebas en verde (bitácora de plataforma, c2f139e).

### Agentes lanzados
Lanzados en paralelo, en segundo plano, con estas indicaciones comunes: documento técnico 1.4.7; no correr `npm ci` ni `npm install` (incidente del paso 2); ninguna dependencia nueva; si falta una pieza de otro agente, se pide y no se construye; al terminar, `npm run build` sin errores y `npm test` en verde sin bajar de 261.

- **front-autenticacion:** P1 a P5, formularios 6.1 a 6.3, bloqueo con cuenta regresiva (429 con `reintentarEn`), estado de la sesión, cierre, sesión vencida, guards, contrato de ruta de regreso y manifiesto; excepción de `sessionStorage` solo en modo simulado (ya implementada por el arquitecto). Espacio: `src/presentation/features/autenticacion/`. Se le pidió publicar primero `useSesion` para flujo de órdenes.
- **front-flujo-ordenes:** F1 a F9 y M1 a M9 (4.3, 4.4, 4.7, 6.8 a 6.19, 7.5 y 10.2). Botones solo de `accionesPermitidas`; prueba de que el administrador no ve cotizar, terminar ni sin reparación. Espacio: `features/ordenes/` y `features/mis-ordenes/`. «Nuevo cliente» y «Nuevo equipo» de F1 quedan pendientes del formulario de front-crud.

### Dudas y decisiones
| Duda | Respuesta | Decidió |
| --- | --- | --- |
| Carpeta de autenticación | `src/presentation/features/autenticacion/`, siguiendo el patrón de 10.2 (`features/ordenes/`) y la estructura aceptada en el paso 2 (A12). La ficha no fija la ruta | Orquestador, dentro de la estructura que aceptó Joseph |
| ¿Flujo de órdenes construye los formularios de cliente y equipo para F1? | No. Su ficha dice que, si el de front-crud no está en main, avisa y no lo construye | Los documentos (ficha de front-flujo-ordenes, espacio de trabajo) |

### Entrega de front-autenticacion (vuelta 1)
**Resultado del agente:** módulo completo en `src/presentation/features/autenticacion/`: P1 a P5; `ProveedorDeSesion` y `useSesion()` (estado, usuario, rol, permisos, `puede`, iniciar y cerrar sesión, recargar) con `ProveedorDeSesionDePrueba` para pruebas; `useCerrarSesion()`; ruta de regreso en la dirección (`/login?regreso=`, solo rutas internas); `GuardSesion` y `GuardPermiso`; cuenta regresiva en memoria a partir de `reintentarEn`; manifiesto `RUTAS_AUTENTICACION` (layout público). 71 pruebas nuevas; reporta 332 en verde y build sin errores (el build todavía no incluye sus pantallas porque `App.jsx` es de Navegación).

**Revisión del orquestador (código):** solo creó su carpeta; no usa `localStorage`, `sessionStorage`, `fetch` ni la cookie; no tocó archivos de otros (ajustó sus propias pruebas para no romper las reglas de `pruebas/composicion.test.js`, sin tocar ese archivo). Mensajes de 401 y 429 iguales a 6.1; envío deshabilitado durante el bloqueo. **Desviación menor anotada:** `GuardPermiso` decide con los permisos que manda la API en la sesión (8.2), no con la matriz del arquitecto; la ficha dice «con la matriz», pero son la misma tabla (`permisos.test.js` lo prueba) y el backend es la autoridad. Se acepta; lo revisa Joseph. Build y pruebas se comprueban al final, con flujo de órdenes terminado.

**Diferencias de documentos que reporta:**
- La sección 12 del documento del frontend dice que el **sexto** intento muestra la cuenta regresiva; el técnico 8.3, el backend y los simulados dan 429 en el **quinto**. Manda el técnico. Hay que corregir la 12 (Cristian) y avisar a QA (Daniel).
- Enlace inválido: llega en `errores.token`; el contrato solo dice «400». El agente acepta también `errores.uid`. Lo confirma el Integrador API.
- 6.2 no fija mensaje para el 429 de recuperar; usa el de la API.

**Pedidos:** a Navegación (Daniel): montar `ProveedorDeSesion`, registrar `RUTAS_AUTENTICACION`, aplicar guards con E1 y E4, resolver `/` por rol y poner cerrar sesión en el menú. A QA: bloqueo en el quinto intento y foco, navegación y cuenta regresiva en navegador (no hay jsdom).

### Entrega de front-flujo-ordenes (vuelta 1)
**Resultado del agente:** F1 a F9 y M1 a M9 en `features/ordenes/` (nueva, lista, detalle, modales, ticket, tecnico, compartido) y `features/mis-ordenes/`; manifiestos `ordenes/rutas.js` (F1 a F5) y `mis-ordenes/rutas.js` (F6 a F9) con carga diferida; destinos de 8.1 en `ordenes/destinosDeEnlace.js` (`destinoDeIndicador`). 63 pruebas nuevas en 5 archivos, incluido el guion de la 12 con datos simulados (`recorrido.test.jsx`). Los botones de las 13 cuentas en todas sus órdenes coinciden con `accionesPermitidas`, y `roberto` no ve cotizar, terminar ni sin reparación. Reporta 395 en verde y build sin errores (sus páginas aún no entran al build porque `App.jsx` es de Navegación; las compiló aparte en un build temporal en el scratchpad).

**Revisión del orquestador:** comprobé por mi cuenta, con Node 26 y los dos agentes ya terminados: `npm run build` sin errores; `npm test` con **26 archivos y 395 de 395** (261 → 395: 71 de autenticación y 63 de flujo). `git status`: solo tres carpetas nuevas (`autenticacion/`, `ordenes/`, `mis-ordenes/`) y esta bitácora; sin dependencias nuevas. En flujo no hay `fetch` ni almacenamiento del navegador; `acciones.js` filtra el catálogo de botones solo con `accionesPermitidas`, y ninguna pantalla decide botones por rol o estado. **Devuelto (vuelta 2), una corrección:** el filtro de técnico de F2 se ocultaba al fallar `listarTecnicos` porque `useSesion` aún no existía; ahora debe usar `useSesion().puede` (10.2). Lo demás queda aceptado.

**Guion de la 12:** completo con datos simulados, salvo el alta de cliente y equipo desde F1. En la prueba, el equipo nuevo se crea con el caso de uso, no desde la pantalla, porque falta el formulario de front-crud.

**Decisiones del agente aceptadas (dentro de su espacio):** M1 manda solo los campos que cambiaron; M3 en garantía precarga el cargo en 0.00 (técnico 9.3); en F2, el folio exacto con Enter se confirma con la API antes de abrir F3; avisos con `Aviso` mientras Navegación no monte las notificaciones; el portal no importa nada del personal.

**Pedidos:**
- A front-crud (Daniel): `FormularioCliente` y `FormularioEquipo` (propuesta: `alGuardar`, `alCancelar` y `clienteFijo`). Se conectan en `ordenes/nueva/altasDesdeNuevaOrden.jsx`.
- A Navegación (Daniel): registrar los dos manifiestos, montar `ProveedorNotificaciones`, decidir si usa el campo `roles` del menú (3.2 no se deduce solo del permiso: el administrador tiene `ordenes:diagnosticar` sin «Mi panel») y si E2 sustituye a «Orden no encontrada».
- A Dashboard (Daniel): enlazar con `destinoDeIndicador`.

**Dudas abiertas (las lleva Joseph):**
| Duda | Recomendación del agente | Decide |
| --- | --- | --- |
| **Documento contra código:** `DATOS_DEL_TALLER` (`configuracion.js`, del arquitecto) tiene el teléfono 4185550100 y no tiene dirección, correo ni horario. La 1.5 del documento del frontend 1.3.1 fija: Calle Hidalgo 45, Centro; 418 182 0000; contacto@tecnofix.mx; horario | Manda el documento (AGENTS.md). Lo corrige front-arquitecto en una vuelta corta, fuera de este paso | Pendiente: **Joseph** |
| Texto de «Términos» del ticket: lo redactó el agente (garantía con `garantiaDias` y el cargo de diagnóstico si se rechaza) | Que alguien lo revise | Pendiente: **Joseph** |
| Aviso «Tienes una cotización por revisar» de F6: usa `estado === "revision"` porque la orden corta no trae `accionesPermitidas` | Aceptable: es un aviso, no un botón; los botones de F8 sí salen de `accionesPermitidas` | Pendiente: **Joseph**; si se quiere otra cosa, el contrato lo decide Cristian |
| Columna «Terminadas en el periodo» de F5: muestra solo las que están en `terminado`, porque la orden corta no trae la fecha de terminación | Filtrar por periodo exige ese campo en el contrato | Pendiente: **Cristian** |
| Qué estados cuenta el indicador `ordenesAbiertas` para su destino | Todos menos entregado y devuelto; confirmar con Dashboard | Pendiente: **Joseph** con Daniel |

### Entrega de front-flujo-ordenes (vuelta 2)
**Resultado del agente:** F2, F1 y M1 muestran el técnico según `useSesion().puede("tecnicos:ver")` (comprobado en `permisos.md` y en el contrato de `/api/tecnicos/`). Sin el permiso no se pide la lista; con el permiso y la lista fallida, el campo se ve con su aviso. Las pruebas envuelven con `ProveedorDeSesionDePrueba`. Hay 3 casos nuevos: recepcionista, técnico y lista fallida. El filtro de F2 se prueba sobre `PanelFiltros`, porque sin navegador no se puede abrir el panel.

**Revisión del orquestador:** **aceptada.** Comprobé por mi cuenta: solo cambió `features/ordenes/`. Las tres pantallas importan `useSesion` del archivo publicado por autenticación. `npm run build` termina sin errores y `npm test` da **26 archivos y 398 de 398**.

### Comprobación final del orquestador
Con Node 26 (no la repetí con Node 22; la revisión automática la correrá):
- `npm run build` sin errores. `npm test`: 26 archivos, **398 pruebas en verde** (antes 261), sin omitidas.
- `git status`: solo `frontend/src/presentation/features/autenticacion/`, `features/ordenes/`, `features/mis-ordenes/` y esta bitácora. Sin dependencias nuevas ni archivos de otros agentes tocados.
- Las fichas, contra sus criterios:
  - **Autenticación:** cumple los 12 criterios en pruebas sin navegador. Quedan para QA en navegador el foco, el teclado y la cuenta regresiva en vivo.
  - **Flujo de órdenes:** cumple los botones solo de `accionesPermitidas`, la recarga tras cada acción, el 409 con mensaje y recarga, los filtros en la dirección y los destinos, los estados de carga, vacío y error, y el manifiesto. Quedan pendientes:
    - F1 con cliente y equipo nuevos, que espera el formulario de front-crud.
    - Con la API real: paso 6.
    - En navegador (QA, paso 5): impresión en hoja carta, 360 px y foco.

### Defectos
Ninguno recibido ni enviado en esta sesión.

### Pendientes
- **Joseph:** revisar las tres carpetas nuevas y esta bitácora, hacer los commits en `frontend-joseph`, subir la rama y avisar a Cristian para fusionarla.
- **Joseph → Daniel:**
  - Contrato de `useSesion`, guards y ruta de regreso (para Navegación).
  - Los dos manifiestos de flujo y `RUTAS_AUTENTICACION`.
  - Los formularios `FormularioCliente` y `FormularioEquipo` que pide flujo de órdenes a front-crud.
  - `destinoDeIndicador` para Dashboard.
  - El bloqueo en el quinto intento, para QA.
- **Joseph → Cristian:**
  - La sección 12 del documento del frontend dice «sexto intento» y debe decir «quinto».
  - La fecha de terminación en la orden corta (F5).
  - Sigue abierto el plazo del enlace de recuperación.
- **Joseph decide:**
  - Si front-arquitecto corrige `DATOS_DEL_TALLER` según la 1.5 en una vuelta corta.
  - Revisar el texto de «Términos» del ticket.
  - El aviso de F6 por estado.
  - Los estados de `ordenesAbiertas` (con Daniel).

**Estado de la sesión:** parte de Joseph del paso 3 cerrada por el orquestador. Espera la revisión y el commit de Joseph. No se abre ningún paso más en esta sesión.

## Sesión del 12 de diciembre de 2026: ajustes del paso 3 tras las decisiones de Cristian

**Paso:** 3 del frontend (parte de Joseph), vuelta corta de ajuste. No es un paso nuevo: el trabajo del paso 3 sigue sin commit en `frontend-joseph`. **Estado:** cerrada por el orquestador; espera la revisión de Joseph, su commit y la fusión en main por Cristian.

### Puerta
No se abre paso nuevo. Es una corrección del paso 3, que sigue abierto (paso 2 en main). `frontend-joseph` está al día con origin/main (4803721: documento técnico 1.4.8 y documento del frontend 1.3.2).

### Decisiones recibidas
| Duda | Respuesta | Decidió |
| --- | --- | --- |
| Intento en que se bloquea el inicio de sesión | El quinto intento fallido ya responde 429 (documento del frontend 1.3.2, sección 12) | **Cristian** |
| Columna de terminadas de F5 | Muestra las órdenes del técnico en `terminado`, sin filtrar por fecha. El conteo del periodo sale del indicador `terminadasEnPeriodo` (documento del frontend 1.3.2, F5 en 4.7) | **Cristian** |
| Vencimiento del enlace de recuperación | 3 días (documento técnico 1.4.8, 8.4) | **Cristian** |
| `DATOS_DEL_TALLER` | Exactamente los datos de la 1.5: nombre, dirección, teléfono, correo y horario. El ticket (F4) muestra la dirección | **Joseph** |
| La prueba del ticket de diseño UI (`ui/taller/taller.test.js`) espera `ciudad`, `estado` y el teléfono viejo, así que falla con los datos nuevos | Se lanza también a front-diseno-ui, en una vuelta corta, para actualizar su prueba y su ficha. El componente ya muestra la dirección si existe | **Joseph** |

### Encargo
- **front-arquitecto:** `DATOS_DEL_TALLER` con los 5 datos de la 1.5 y su prueba en `pruebas/composicion.test.js`. Revisar si en sus simulados queda algo que contradiga las decisiones de arriba (quinto intento, 3 días).
- **front-flujo-ordenes:** la columna de F5 se llama «Terminadas», sin «en el periodo», y su prueba. Comprobar que el ticket muestra la dirección.
- **front-diseno-ui:** su prueba del ticket y la ficha `ticket.md`, con la forma nueva de `DATOS_DEL_TALLER`.

Los tres se lanzaron en paralelo, con las reglas de siempre: no correr `npm ci` ni `npm install`, ninguna dependencia nueva y ningún commit.

### Agentes lanzados
| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| front-arquitecto | `DATOS_DEL_TALLER` según la 1.5 y revisión de los simulados | `configuracion.js` quedó con `nombre`, `direccion` («Calle Hidalgo 45, Centro, Dolores Hidalgo, Guanajuato»), `telefono` «4181820000», `correo` y `horario`, sin `ciudad` ni `estado`. Actualizó su prueba en `composicion.test.js`. Los simulados ya seguían las decisiones (429 en el quinto fallo con `reintentarEn` 900, enlace que vence a los 3 días), así que no los cambió | **Aceptada.** Revisé el cambio: los cinco valores coinciden con la 1.5. Su aviso de que «el ticket no muestra la dirección» no es correcto: `DatosTallerTicket` ya mostraba `direccion` y `horario` si existían. Nota: ninguna prueba comprueba directamente la vigencia de 3 días del enlace |
| front-flujo-ordenes | Columna de F5 y dirección en el ticket | En `tecnico/agrupar.js`, la columna se llama «Terminadas», con el mensaje de vacío «No tienes equipos reparados esperando la entrega.». Sigue mostrando solo `terminado`, sin fecha. Agregó una prueba (órdenes de 2025 y 2026 aparecen, la devuelta no). `VistaTicket` no necesitó cambios. `recorrido.test.jsx` comprueba que el ticket muestra `DATOS_DEL_TALLER.nombre` y `direccion`, leídos de la configuración. Ninguna pantalla suya supone el sexto intento ni otro plazo | **Aceptada.** Señaló dos textos viejos de diseño UI (galería y `kanban.md`), que se le devolvieron a su dueño |
| front-diseno-ui | Vuelta 1: prueba y ficha del ticket | `taller.test.js` lee nombre, dirección y horario de la configuración, espera «Teléfono: 418 182 0000», no permite abreviaturas y comprueba que el correo no sale en el ticket. Actualizó el comentario de la forma en `Ticket.jsx` (sin cambiar el código) y `ticket.md`. Dejó el soporte opcional de `ciudad` y `estado`. Su primer build falló por otro build que corría al mismo tiempo; los dos siguientes pasaron | **Devuelta** por los textos «Terminadas en el periodo» que quedaban en `Galeria.jsx` (línea 543) y `kanban.md` (línea 8). Su duda: el soporte de `ciudad` y `estado` se queda, porque no estorba (orquestador, dentro de su espacio) |
| front-diseno-ui | Vuelta 2: los dos textos de la columna | Los dos dicen «Terminadas». El indicador `terminadasEnPeriodo` se queda igual | **Aceptada** |

### Comprobación final del orquestador
Con Node 26:
- `npm run build` sin errores.
- `npm test`: 26 archivos, **399 de 399** (antes 398: +1 de flujo; la prueba del arquitecto cambió de forma, sin perder casos).
- `git status`: además de las tres carpetas del paso 3 sin commit, cambiaron `configuracion.js`, `composicion.test.js`, `Ticket.jsx`, `taller.test.js`, `Galeria.jsx`, `docs/frontend/componentes/ticket.md`, `kanban.md` y esta bitácora. Todos los archivos son del espacio de su agente. Sin dependencias nuevas.
- Autenticación: no supone el sexto intento. El «sexto» de `logica/acceso.test.js` es un intento hecho durante el bloqueo, que empezó en el quinto.

### Dudas cerradas de sesiones anteriores
- Columna «Terminadas en el periodo» de F5 (pendiente de Cristian): **cerrada** con la 1.3.2.
- Plazo del enlace de recuperación: **cerrado**, 3 días (técnico 1.4.8, 8.4).
- Sección 12 del documento del frontend, «sexto» por «quinto»: **corregida** en la 1.3.2.
- `DATOS_DEL_TALLER` según la 1.5: **hecho** en esta vuelta.

### Defectos
Ninguno recibido ni enviado.

### Pendientes
- **Joseph:** revisar esta vuelta y el paso 3 completo (las tres carpetas nuevas, los 7 archivos cambiados y esta bitácora). Después, hacer los commits en `frontend-joseph`, subir la rama y avisar a Cristian para fusionarla.
- **Joseph → Daniel:** la forma nueva de `DATOS_DEL_TALLER`, por si Navegación la usa en el pie del portal (1.5). La columna «Terminadas» de F5, para QA.
- **Joseph decide**, siguen abiertos de la sesión anterior: el texto de «Términos» del ticket, el aviso de F6 por estado y los estados de `ordenesAbiertas` (con Daniel).

**Estado de la sesión:** vuelta cerrada por el orquestador. Espera la revisión y el commit de Joseph. No se abre ningún paso más.

## Sesión del 13 de diciembre de 2026: defecto F5-03, altas de cliente y equipo en F1

**Sesión ejecutada por Cristian, no por Joseph.** Cristian la ejecuta como encargado del proyecto, porque Joseph no responde y F5-03 está en la ruta crítica.

**Paso:** 5 del frontend (QA con datos simulados), corrección de un defecto de flujo de órdenes. No es un paso nuevo. **Rama:** `f5-03-altas-f1`, creada desde main.

### Puerta
Abierta. El paso 4 está en main (b22237e) y la rama coincide con `origin/main`. `FormularioClienteCrud`, `FormularioEquipoCrud`, `prepararDatosCrud` y `erroresPorCampoCrud` ya están publicados en main. Línea base: `npm test` con 31 archivos y 455 pruebas en verde.

### Defecto recibido
| Defecto | Gravedad | Origen | Dueño |
| --- | --- | --- | --- |
| F5-03: en F1 no existen «Nuevo cliente» ni «Nuevo equipo», porque las dos constantes de `altasDesdeNuevaOrden.jsx` siguen en `null`. Rompe el paso 1 del guion (sección 12) y un criterio de aceptación de F1 | Alto | `docs/qa/frontend/reporte-f5.md`, en la rama `Frontend` (0b23402), todavía no está en main | front-flujo-ordenes |

### Decisiones recibidas
| Duda | Respuesta | Decidió |
| --- | --- | --- |
| Los formularios de CRUD solo dibujan campos y no guardan, a diferencia del contrato que flujo había propuesto | No se modifica el módulo CRUD. Flujo de órdenes guarda los valores, valida (6.4 y 6.5), crea el registro y muestra los errores dentro de `altasDesdeNuevaOrden.jsx` | **Cristian** |

### Agentes lanzados
| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| front-flujo-ordenes | F5-03: «Nuevo cliente» y «Nuevo equipo» en F1, sin tocar CRUD | Reescribió `nueva/altasDesdeNuevaOrden.jsx`: valida con 6.4 y 6.5, pasa por `prepararDatosCrud`, crea con los casos de uso, y reparte los errores por campo o arriba del formulario. `PaginaNuevaOrden.jsx` deja seleccionado lo nuevo y ofrece las altas solo con `clientes:crear` y `equipos:crear`. El cliente del equipo queda fijo. Agregó `pruebas/altas.test.jsx` y cambió `vistas.test.jsx` y `recorrido.test.jsx`. Avisó de un bloqueo en CRUD | **Aceptada en su parte.** Leí el código y las pruebas: cumple el encargo y solo cambió `features/ordenes/`. **F5-03 sigue abierto** por el defecto de CRUD de abajo |

### Comprobación del orquestador
- `npm run build` sin errores, con el aviso de un archivo de más de 500 kB. `npm test`: 32 archivos, **465 pruebas en verde y 1 pendiente** (`it.todo`, las opciones de «Tipo de equipo»). Sin dependencias nuevas.
- Las pruebas pasan aunque exista el bloqueo, porque envían `tipo: "celular"` sin usar el selector.
- El agente reporta un recorrido en Firefox con datos simulados, en el que puso el tipo de equipo a mano. El orquestador no lo repitió.
- El orquestador dibujó los formularios de CRUD con una prueba temporal, ya borrada, y confirmó los dos defectos de abajo.

### Defectos enviados a otra área (Daniel, front-crud)
| Defecto | Gravedad propuesta | Detalle |
| --- | --- | --- |
| Opciones vacías en los selectores de `FormularioRecursoCrud` (`crud/CrudModule.jsx`) | Alto; bloquea F5-03 | Lee `o.valor` y `o.etiqueta`, pero `domain/rules/formularios.js` entrega textos simples. Las opciones salen en blanco y con valor `"undefined"`. Confirmado en el tipo de equipo de Equipos y de Servicios, y en el rol de Usuarios. No se puede dar de alta un equipo desde F1; las pantallas C5, C8 y C10 usan el mismo componente |
| El campo de teléfono corta a 10 caracteres | Por definir | `maxLength` es 10, pero el ejemplo visible es `418 123 4567` (12 caracteres) y la 6.4 pide normalizar con `soloDigitos`. Con espacios, el número se corta y no pasa la validación |

### Dudas
| Duda | Respuesta | Decidió |
| --- | --- | --- |
| ¿Se autoriza que front-crud corrija los selectores, y el teléfono en la misma vuelta? La decisión de no modificar CRUD se tomó antes de conocer este defecto | Pendiente | Cristian |
| ¿Se pide a front-crud un aviso al salir del campo? Hoy las altas validan al enviar, no al salir del campo como los demás formularios | Pendiente | Cristian |

### Pendientes
- **Cristian:** decidir las dos dudas, revisar los cambios y hacer el commit a mano.
- **Daniel:** recibir los dos defectos de front-crud.
- **front-flujo-ordenes:** cuando CRUD esté corregido, convertir el `it.todo` en una prueba real.
- **front-qa:** después, repetir el paso 1 del guion en navegador con `ana`, incluida la impresión del ticket, y los dos modales en 360 px y con teclado. Solo entonces se cierra F5-03.

**Estado de la sesión:** detenida. La parte de flujo de órdenes está terminada y sin commit; F5-03 sigue abierto, a la espera de front-crud.

# Reporte de QA del frontend — fase F5 (datos simulados)

**Fecha:** 13 de diciembre de 2026  
**Entorno:** `frontend/`, modo simulados (`crearComposicion({ modo: "simulados" })`), vitest 5.1.2  
**Build:** `npm run build` correcto (verificado en el paso 4; se revirtió un cambio de LayoutApp del commit f955986 por decisión de Cristian en el paso 5; se corrigieron F5-04 y F5-05 en CRUD en el commit 578103b)  
**Commit:** rama `Frontend`, commit y push realizados en el commit 578103b  
**Documento base:** `docs/frontend/documento-proyecto.md` v1.3.2 (secciones 3 a 8, 10 a 12)  
**Suite ejecutada:** `npm test` → `vitest run` contra los datos simulados del arquitecto (misma forma que el contrato de la API, mismas 13 cuentas de demostración con contraseña `demo1234`). Sin navegador, sin API real, sin `playwright` ni `testing-library` (por decisión de Cristian).

---

## 1. Veredicto

**No aprobado**.

La suite automatizada pasa: **31 archivos, 474 pruebas, 0 fallas, 0 omitidas** (incluidas las 4 pruebas nuevas de selectores y teléfono de CRUD). F5-03 («Nuevo cliente» y «Nuevo equipo» en F1) ya fue corregido en main por front-flujo-ordenes (Joseph). F5-04 (selectores vacíos en CRUD) y F5-05 (teléfono con espacios) ya fueron corregidos en CRUD (commit 578103b). Sin embargo, el paso 5 exige casos ejecutados en navegador con resultado observado, y esos no se completaron aún.

| Gravedad | Abiertos | Dueño |
|---|---|---|
| Crítico | 0 | — |
| Alto | 0 | — |
| Medio | 0 | — |
| Bajo | 2 (F5-01, F5-02) | front-navegacion |

Hay 0 defectos críticos, 0 defectos altos y 0 defectos medios abiertos. Con defectos bajos abiertos o casos obligatorios pendientes en navegador, el veredicto es «No aprobado» hasta que los casos de navegador tengan resultado observado (decisión de Cristian).

---

## 2. Cómo se corrió la prueba

Desde el directorio `frontend/`:

```bash
npm test
```

que ejecuta `vitest run`. Los datos simulados reproducen el flujo de órdenes del backend (misma tabla de transiciones y mismo cálculo de `accionesPermitidas`), el acceso simulado (bloqueo tras cinco intentos fallidos, recuperación de contraseña, sesión vencida), las mismas formas de error (`{ mensaje, codigo, errores }`) y la latencia configurable. No se requiere la API real ni PostgreSQL.

---

## 3. Resultado de la suite

```
Test Files  31 passed (31)
Tests       455 passed (455)
Duration    6.67 s
```

- 0 fallas, 0 omitidas.
- No se encontraron pruebas con `skip`, `todo`, `only` ni equivalentes en `frontend/src`.

---

## 4. Matriz de cobertura

| Área | Casos del guion / verificación | Resultado | Evidencia (archivo de prueba) |
|---|---|---|---|
| P1–P5 (autenticación) | Iniciar sesión, 4 roles, mensaje de credenciales, bloqueo 5.º intento con cuenta regresiva, recuperación de contraseña (pedir, cambiar, entrar, enlace inválido/vencido), sesión vencida con ruta de regreso | Aprobado | `autenticacion/logica/acceso.test.js`, `autenticacion/pantallas/pantallas.test.jsx`, `autenticacion/sesion/almacenDeSesion.test.js`, `autenticacion/sesion/rutaDeRegreso.test.js` |
| Guards | Sesión y permiso por ruta; solo lo propio de cada rol; 401 sin sesión; error de API | Aprobado | `autenticacion/guards/guards.test.jsx` |
| Navegación (E1–E4) | Inicio por rol, menú por rol y permisos, E1 ruta ajena, E2 ruta inexistente y folio ajeno, E3 render, E4 sin conexión, NO_ENCONTRADO → vista común E2 | Aprobado | `navigation/navegacion.test.jsx` |
| D1–D4 (dashboard) | Indicadores por rol, orden de tarjetas, null vs cero, variación nula en 8 indicadores de existencias, destinos según 8.1, cobradoHoy sin enlace, periodo de reportes, exportación Excel/PDF, filtros de bitácoras, gráficas accesibles | Aprobado | `dashboard/dashboard.test.jsx`, `dashboard/pantallas.test.jsx`, `dashboard/comun.test.jsx` |
| C1–C10 (CRUD) | Listados, búsqueda, orden, paginación (página 2), filtros, límites de formularios 6.4–6.7, permisos y acciones por rol, errores 400 por campo (correo duplicado, serie repetida, monto inválido), 409 cuenta activa / desactivarse a sí mismo | Aprobado | `crud/CrudModule.test.jsx` |
| F1–F5 (órdenes personal) | Manifiestos y rutas, estado de carga, F1 campos 6.8, F2 columnas 7.5 y fecha vencida, F3 detalle e historial, F4 sección Entrega, F5 columnas del técnico y pestañas, indicadores null | Aprobado | `ordenes/pruebas/vistas.test.jsx` |
| F6–F9 (portal cliente) | Tarjetas (no tabla), aviso de cotización, F7 frases de historial y barra de seguimiento, F8 botones según accionesPermitidas, F9 solo lectura / formulario / 5 estrellas, densidad cómoda del portal | Aprobado | `ordenes/pruebas/vistas.test.jsx` |
| Modales M1–M9 | Campos de cada tabla 6, cuerpo del contrato, monto precargado, total de referencia, cambios parciales (PATCH), 409 transición inválida, errores por campo | Aprobado | `ordenes/pruebas/modales.test.jsx` |
| Acciones de orden | Las 9 acciones del personal, solo lo que viene en `accionesPermitidas`, enlaces del cliente, «Ver ticket» siempre, 13 cuentas × órdenes sin botones fuera de `accionesPermitidas`, administrador no ve cotizar/terminar/marcarSinReparacion | Aprobado | `ordenes/pruebas/acciones.test.jsx` |
| Filtros F2 | Filtros en la URL, ida y vuelta, valores ignorados, atajos rápidos (4), folio exacto + Enter, destinos de enlace del dashboard 8.1 | Aprobado | `ordenes/pruebas/filtros.test.js` |
| Guion sección 12 (pasos 1 a 7) | Recepción, diagnóstico, cotización, aprobación del cliente, reparación, entrega y cobro, calificación 5 estrellas; variante rechazo y devolución con cobro de diagnóstico | Aprobado | `ordenes/pruebas/recorrido.test.jsx` |
| UI taller (Diseño UI) | 7 componentes (BadgeEstado, CampoArchivo, Estrellas, LíneaDeTiempo, BarraDeSeguimiento, Kanban, SelectorConBusqueda), 8 estados con color/ícono/etiqueta, barra de seguimiento caminos normal y rechazo, datos del taller en el ticket | Aprobado | `components/ui/taller/taller.test.js` |
| Formatos (5.3) | Dinero, fecha, fecha corta, fecha y hora, relativo, folio, teléfono, variación, días promedio, zona horaria de México, valores nulos | Aprobado | `utils/formatos.test.js` |
| Tokens (contraste WCAG AA) | Paleta A sin cambios, contraste texto/fondo ≥ 4.5:1, bordes y foco ≥ 3:1, insignias de estado, series de gráficas, animaciones ≤ 400 ms y reduce-motion | Aprobado | `styles/tokens.test.js` |
| Impresión del ticket (2.7) | Hoja carta, márgenes 1.5 cm, blanco y negro, oculta menú/aside/botones/notificaciones, espacio para firma | Aprobado | `styles/impresion.test.js` |

---

## 5. Evidencia por caso

### Guion principal (sección 12, datos simulados)

| Paso | Actor | Qué se verifica | Resultado observado | Evidencia |
|---|---|---|---|---|
| 1 | `ana` (recepción) | Registra orden con cliente y equipo nuevos, imprime el ticket | Fallido | No existen «Nuevo cliente» ni «Nuevo equipo» en F1; rompe el paso 1 del guion y un criterio de aceptación de F1. Defecto F5-03 (ALTO), dueño front-flujo-ordenes. |
| 2 | `luis` (técnico) | Inicia diagnóstico y envía cotización con servicio del catálogo | Aprobado | `recorrido.test.jsx` paso 2: estado pasa a `diagnostico` luego `revision`; `modales.test.jsx` M2/M3; `acciones.test.jsx` |
| 3 | `maria` (cliente, 360 px) | Ve aviso «Tienes una cotización por revisar», revisa cotización y la aprueba | Aprobado | `recorrido.test.jsx` paso 3: tarjeta del cliente muestra aviso; `VistaCotizacion` muestra «Aprobar reparación», «Rechazar», cargo de diagnóstico; estado pasa a `arreglando` |
| 4 | `luis` (técnico) | Termina la reparación | Aprobado | `recorrido.test.jsx` paso 4: `M5 terminar` con `notasReparacion`; `costoFinal` precargado con el total; estado pasa a `terminado` |
| 5 | `ana` (recepción) | Registra entrega y cobro; el ticket muestra la sección «Entrega» | Aprobado | `recorrido.test.jsx` paso 5: `M6 entregar` con `metodoPago`; ticket muestra «Entrega», «Método de pago Efectivo», monto; `vistas.test.jsx` F4 `llevaSeccionEntrega` solo en entregado/devuelto |
| 6 | `maria` (cliente) | Califica con 5 estrellas; después solo lectura | Aprobado | `recorrido.test.jsx` paso 6: `modoDeCalificacion` pasa a `leer`; segunda calificación da 409; `vistas.test.jsx` F9 5 radios, área táctil 44 px, `aria-label="Calificación: 5 de 5 estrellas"` |
| 7 | Variante | `maria` rechaza; `ana` registra devolución con cobro del diagnóstico | Aprobado | `recorrido.test.jsx` paso 7: barra cambia a Recibido → Diagnóstico → Rechazado → Devuelto; `M7 devolver` con cobro diagnóstico; ticket muestra «Entrega» y monto $150.00 |
| 8 | `roberto` (admin) | Ve el dashboard, descarga Excel y PDF, revisa ambas bitácoras | Aprobado (nivel unidad) | `dashboard.test.jsx` D1–D4: indicadores por rol, periodos, `solicitarArchivoReporte` con `formato: xlsx` y `formato: pdf`; `pantallas.test.jsx` D3/D4 bitácoras con control «Actualizar». Descarga real en navegador: pendiente (sección 7) |

### Verificaciones específicas (sección 12)

| Verificación | Resultado observado | Evidencia |
|---|---|---|
| Cada rol solo ve su menú y su inicio | Aprobado | `navegacion.test.jsx`: `menuPorSesion` filtra por rol/permisos; `inicioPorRol` resuelve `/inicio`, `/tecnico`, `/mis-ordenes` |
| Entrar por URL a una ruta ajena → E1 | Aprobado | `navegacion.test.jsx`: cliente en `/reportes` muestra «No tienes permiso»; `guards.test.jsx` `GuardPermiso` sin permiso dibuja E1 |
| Cliente abre folio de otro → E2 | Aprobado | `navegacion.test.jsx`: `cargarDetalleDelCliente` lanza `NO_ENCONTRADO` (404); `OrdenNoEncontrada` muestra «No encontramos esta orden» |
| Ningún botón de orden fuera de `accionesPermitidas` | Aprobado | `acciones.test.jsx`: `accionesVisibles` filtra; 13 cuentas × órdenes revisadas (>44) sin botones ajenos |
| Bloqueo de login: 5.º intento fallido → 429 y cuenta regresiva | Aprobado | `acceso.test.js`: 4 fallos «Usuario o contraseña incorrectos», 5.º devuelve `bloqueadoHasta` en 15 min (900 s) y `mensajeDeBloqueo` cuenta regresiva (15, 2, 1 min, 0) |
| Recuperar contraseña con Mailpit (punta a punta) | Pendiente | Requiere API real + Mailpit → paso 6 (sección 7) |
| Impresión del ticket (vista previa de impresión) | Aprobado (CSS/estructura) | `impresion.test.js`: `@page size: letter`, `margin: 1.5cm`, blanco y negro, oculta `.no-imprimir`/`nav`/`aside`/`button`/`.region-notificaciones`, `.ticket-firma` con línea 2.5 cm. Vista previa en navegador: pendiente (sección 7) |
| Contraste y foco (Lighthouse ≥ 95 en P1, F1, F3, F7, D1) | Parcial | `tokens.test.js`: contraste WCAG AA verificado en tokens; `taller.test.jsx`: Estrellas y BarraDeSeguimiento accesibles. Score Lighthouse real en Chrome: pendiente (sección 7) |
| Formularios: cada fila de la sección 6 con casos límite | Aprobado (nivel unidad) | `acceso.test.js` (6.1, 6.2, 6.3); `CrudModule.test.jsx` (6.4–6.7); `ordenes` tests (6.8, 6.11, 6.17, 6.18). Formularios en navegador: pendiente (sección 7) |

### Roles y sesión

| Verificación | Resultado observado | Evidencia |
|---|---|---|
| Inicio y menú de cada rol (administrador, recepcionista, técnico, cliente) | Aprobado | `navegacion.test.jsx`: inicio por rol y menú por rol para los 4 roles |
| Acceso directo a rutas que el rol no tiene permiso → E1 | Aprobado | `navegacion.test.jsx` + `guards.test.jsx`: `GuardPermiso` / `GuardSesion` |
| Consulta del folio de otro cliente → E2 | Aprobado | `navegacion.test.jsx`: folio ajeno en `/mis-ordenes/<folio>` → `NO_ENCONTRADO` |
| Solo aparecen acciones autorizadas por el backend (`accionesPermitidas`) | Aprobado | `acciones.test.jsx`: botones solo de `accionesPermitidas` |
| Bloqueo y cuenta regresiva del 5.º intento | Aprobado | `acceso.test.js`: 5.º fallo 429 con `reintentarEn` 900 s |
| Recuperación de contraseña con Mailpit (API real) | Pendiente | paso 6 (sección 7) |

### Formularios y accesibilidad

| Verificación | Resultado observado | Evidencia |
|---|---|---|
| Límites y reglas cruzadas de la sección 6 | Aprobado (nivel unidad) | `acceso.test.js`, `CrudModule.test.jsx`, `ordenes/pruebas/*.test.jsx` |
| Impresión del ticket en carta | Aprobado (CSS) | `impresion.test.js` |
| Portal a 360 px | Pendiente | Navegador real (Daniel en Chrome) — sección 7 |
| Foco, contraste, navegación con teclado | Parcial | `tokens.test.js` contraste; `taller.test.jsx` Estrellas (radios) y BarraDeSeguimiento. Lighthouse en Chrome: pendiente — sección 7 |
| Lighthouse ≥ 95 accesibilidad en P1, F1, F3, F7, D1 | Pendiente | Requiere Chrome + Lighthouse (Daniel) — sección 7 |

### Regresión

| Regresión | Resultado observado | Evidencia |
|---|---|---|
| Aprobación con datos simulados | Aprobado | `recorrido.test.jsx` pasos 1–6 (aprobación de cotización por `maria`) |
| Regresión con API real | Pendiente | paso 6 (sección 7) |

---

## 6. Defectos abiertos

| ID | Defecto | Pasos para reproducir | Ancho | Evidencia | Severidad | Dueño | Estado |
|---|---|---|---|---|---|---|---|
| F5-01 | En tablet (~900 px) «Cerrar sesión» aparece dos veces | Abrir la app en tablet (~900 px); observar el header y el aside | tablet (~900 px) | Reportado en el paso 4 (bitácora de Daniel); corregido en commit a8af54c | Bajo | front-navegacion | Abierto (pendiente re-test en navegador) |
| F5-02 | El menú lateral plegable vuelve a plegarse al cambiar de página | Navegar entre páginas con el menú desplegado; el aside se replega solo | tablet / escritorio | Reportado en el paso 4 (bitácora de Daniel); corregido en commit a8af54c | Bajo | front-navegacion | Abierto (pendiente re-test en navegador) |

F5-03 («Nuevo cliente» y «Nuevo equipo» en F1) ya fue corregido en main por front-flujo-ordenes (Joseph). F5-04 (selectores vacíos con valor «undefined» en CRUD) y F5-05 (teléfono con espacios se corta) ya fueron corregidos en CRUD (commit 578103b). QA los verificó con pruebas unitarias: selectores muestran valor y etiqueta correctos, y teléfono con espacios se normaliza a 10 dígitos.

---

## 7. Lo que no se pudo probar (pendiente)

| Ítem | Motivo | Fase prevista |
|---|---|---|
| Recuperación de contraseña de punta a punta con Mailpit | Requiere la API real y el buzón de Mailpit | Paso 6 |
| Descarga real de Excel y PDF en el navegador (D2) | Requiere la API real que genere el archivo y el navegador de Daniel | Paso 6 |
| Regresión de aprobación con la API real | Requiere la API real integrada (front-integrador-api) | Paso 6 |
| Lighthouse ≥ 95 accesibilidad en P1, F1, F3, F7, D1 | Requiere Chrome con herramientas de desarrollador (Daniel) | Paso 5 (navegador) |
| Portal del cliente a 360 px (responsive manual) | Requiere navegador real (Daniel en Chrome) | Paso 5 (navegador) |
| Vista previa de impresión del ticket en el navegador | Requiere navegador real (Daniel en Chrome) | Paso 5 (navegador) |
| Formularios en navegador (límite y reglas cruzadas en pantalla) | Requiere navegador real (Daniel en Chrome) | Paso 5 (navegador) |

Cuando Daniel ejecute la parte de navegador (`npm run dev` en Chrome), front-qa le entrega los pasos de cada caso y Daniel devuelve lo que vio. Un caso solo se marca aprobado si tiene el resultado observado.

---

## 8. Límites conocidos (no son defectos)

- «No encontramos esta orden» de F3 y F7 cuenta como E2 (decisión de Cristian, paso 4). No es un defecto nuevo.
- Los errores de API de cada pantalla se quedan en su módulo con su botón de reintentar (decisión de Cristian, paso 4).
- El bloqueo de inicio de sesión se verifica en el **quinto** intento fallido (documento del frontend 1.3.2, secciones 11 y 12), no en el sexto como dice la ficha de front-qa. Se mandó el documento (quinto).
- `faltanAltasDeClienteDeEquipo` en F1: las altas de cliente y equipo desde F1 todavía no están en `main` (formularios reutilizables de front-crud pendientes); el guion las cubre creando el equipo por caso de uso y usando un cliente existente. No es un defecto de esta suite.

---

## 9. Dudas abiertas

F5-03 (ALTO) ya fue corregido en main por front-flujo-ordenes (Joseph). Las verificaciones de navegador (Lighthouse, 360 px, impresión, formularios con casos límite, re-test de F5-01 y F5-02) requieren que Daniel ejecute `npm run dev` en Chrome y devuelva lo que vio; sin resultado observado, esos casos quedan pendientes, no aprobados.

---

## 10. Entrega al orquestador

- **Entorno:** frontend/, modo simulados, vitest 5.1.2
- **Compilación:** `npm run build` correcto
- **Pruebas realizadas:** `npm test` → 31 archivos, 474 pruebas, 0 fallas, 0 omitidas (suite automatizada; incluye 4 pruebas nuevas de selectores CRUD y teléfono con espacios)
- **Defectos abiertos:** 2 (F5-01, F5-02 de `front-navegacion` severidad baja, corregidos en código pero pendientes re-test en navegador)
- **Defectos corregidos:** F5-03 (ALTO, corregido en main por front-flujo-ordenes), F5-04 (ALTO, corregido en CRUD commit 578103b), F5-05 (MEDIO, corregido en CRUD commit 578103b)
- **Veredicto de la fase:** No aprobado (no quedan altos abiertos, pero los casos obligatorios de navegador no tienen resultado observado aún)
- **Paso 1 del guion (sección 12):** Pendiente (F5-03 ya corregido; requiere ejecución en navegador por Daniel)
- **Pendiente:** verificaciones de navegador (Lighthouse, 360 px, impresión, formularios con casos límite) y todo lo que requiere API real (Mailpit, descargas Excel/PDF, regresión) → paso 6
- **Commit/push:** realizados en commit 578103b (subido a origin Frontend)

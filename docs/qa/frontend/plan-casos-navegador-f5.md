# Plan de casos de navegador — Paso 5 (QA con datos simulados)

**Entrega de:** front-qa → orquestador → Daniel (Chrome, `npm run dev`)  
**Fecha:** 13 de diciembre de 2026  
**Repositorio:** rama `Frontend`, commit `a8af54c` (origin/Frontend)  
**Entorno:** `frontend/`, modo simulados (`crearComposicion({ modo: "simulados" })`), `npm run dev`, Chrome  
**Documento base:** `docs/frontend/documento-proyecto.md` v1.3.2 (secciones 3 a 8, 10 a 12)  
**Veredicto fase F5:** No aprobado (pendiente de resultado observado en navegador)

---

## 1. Cómo usar este plan

Daniel ejecuta cada caso en Chrome contra `http://localhost:5173` con `npm run dev` (datos simulados, sin API real).  
Para cada caso anote: **resultado observado** (qué vio realmente), **evidencia** (captura de pantalla o descripción del estado), **ancho de pantalla** usado y si el caso queda **Aprobado / Fallido / Pendiente**.

**Regla de aceptación:** un caso solo se marca **Aprobado** si tiene el resultado observado registrado. Sin resultado observado, queda **Pendiente**.

**Credenciales de demostración (datos simulados):** contraseña `demo1234` para todas las cuentas.
| Usuario | Rol | Pantalla de inicio |
|---|---|---|
| `roberto` | Administrador | `/inicio` |
| `ana` | Recepcionista | `/inicio` |
| `luis` | Técnico (celulares) | `/tecnico` |
| `maria` | Cliente | `/mis-ordenes` |

**Datos existentes en la semilla (usar en F1, NO "Nuevo cliente" ni "Nuevo equipo" por defecto F5-03):**
- Cliente existente: **María López Hernández** (teléfono 418 555 2001, cliente de `maria`).
- Equipo existente de ese cliente: **Samsung Galaxy A54** (color Negro) y **iPad 9ª generación** (color Gris).
- Órdenes de la semilla (folios fijos 1001-1006):
  - `1001`: `maria`, Samsung Galaxy A54, estado `revision`, **cotización pendiente** (cargo de diagnóstico $150.00).
  - `1002`: José Luis García Torres, Samsung Galaxy A14, estado `recibido`, asignada a `luis`.
  - `1003`: Ana Karen Sánchez Morales, Samsung Galaxy Tab A8, estado `terminado`.
  - `1004`: José Luis García Torres, Lenovo Tab M10, estado `rechazado`.
  - `1005`: `maria`, iPad 9ª generación, estado `entregado` hace 5 días, **sin calificar**.
  - `1006`: Ana Karen Sánchez Morales, Lenovo Tab M10, estado `entregado` hace 45 días, calificada con 4.

---

## 2. Casos de navegador (pasos 2 a 7 del guion, sin el paso 1)

### Caso 5-NV-1 — Guion pasos 2 y 3: crear orden con cliente y equipo existentes, diagnóstico, cotización y aprobación del cliente

**ID:** 5-NV-1  
**Qué verifica:** F1 crea una orden usando cliente y equipo que YA EXISTEN (sustituye al paso 1 bloqueado por F5-03); `luis` inicia diagnóstico y envía cotización con servicio del catálogo; `maria` (cliente, 360 px) ve el aviso, revisa la cotización y la aprueba.  
**Rol y usuario:** `ana` (crea), `luis` (diagnostica y cotiza), `maria` (aprueba).  
**Ancho:** escritorio para `ana`/`luis`; **360 px** para `maria` (portal primero móvil).  
**Entorno:** datos simulados.  
**Precondición:** app cargada en modo simulados; semilla limpia.

**Pasos:**
1. Iniciar sesión como `ana` (demo1234). Verificar inicio en `/inicio`.
2. Ir a **Nueva orden** (`/ordenes/nueva`, F1).
3. En el selector de cliente, elegir **María López Hernández** (cliente existente). NO usar "Nuevo cliente".
4. En el selector de equipo, elegir **Samsung Galaxy A54** (equipo existente de ese cliente). NO usar "Nuevo equipo".
5. Asignar técnico `luis`. Completar: falla reportada, categoría de falla, fecha estimada de entrega (no anterior a hoy), prioridad.
6. Guardar la orden. Verificar que se crea y se abre el ticket (F4) o el detalle (F3). **Anotar el folio creado** (se usa en 5-NV-2 a 5-NV-4).
7. Cerrar sesión. Iniciar sesión como `luis`.
8. Ir a **Mi panel** (`/tecnico`) u Órdenes y buscar el folio creado.
9. Abrir el detalle (F3). Verificar que aparece la acción **Iniciar diagnóstico** (solo lo que viene en `accionesPermitidas`).
10. Abrir modal **M2 Iniciar diagnóstico**, guardar. Verificar que el estado pasa a `diagnostico`.
11. Abrir modal **M3 Enviar cotización**, elegir un servicio del catálogo (ej. "Cambio de pantalla"), revisar montos precargados, guardar. Verificar que el estado pasa a `revision` y que aparece la cotización.
12. Cerrar sesión. Iniciar sesión como `maria`.
13. Cambiar el ancho de la ventana a **360 px** (portal del cliente).
14. Ir a **Mis órdenes** (`/mis-ordenes`). Verificar tarjeta (no tabla) con el aviso destacado **"Tienes una cotización por revisar"**.
15. Abrir el seguimiento de la orden (F7). Verificar barra de progreso Recibido → Diagnóstico → Cotización → Reparación → Listo → Entregado.
16. Ir a **Revisar cotización** (F8). Verificar diagnóstico en texto claro, desglose de montos y botones "Aprobar reparación" (primario) y "Rechazar".
17. Pulsar **Aprobar reparación**. Verificar que el estado pasa a `arreglando` (Esperando al cliente / En reparación según flujo).

**Resultado esperado:** la orden se crea con cliente y equipo existentes sin salir de F1; `luis` puede diagnosticar y cotizar (acciones de `accionesPermitidas`); `maria` en 360 px ve el aviso, aprueba la cotización y el estado avanza a `arreglando`.

**Resultado observado (Daniel completa):**  
**Evidencia:**  
**Ancho verificado:**  
**Estado:** □ Aprobado □ Fallido □ Pendiente

---

### Caso 5-NV-2 — Guion paso 4: `luis` termina la reparación

**ID:** 5-NV-2  
**Qué verifica:** el técnico termina la reparación (modal M5) y el estado pasa a `terminado`.  
**Rol y usuario:** `luis`.  
**Ancho:** escritorio.  
**Precondición:** haber ejecutado 5-NV-1 (orden en `arreglando`, folio anotado) o usar una orden en `arreglando` asignada a `luis`.

**Pasos:**
1. Iniciar sesión como `luis`. Ir a Mi panel (`/tecnico`).
2. Abrir el detalle de la orden (estado `arreglando`).
3. Abrir modal **M5 Terminar reparación**. Completar "Qué se hizo" (mínimo 10 caracteres) y **Costo final** (precargado con el total de la cotización).
4. Guardar. Verificar que el estado pasa a `terminado`.

**Resultado esperado:** `luis` ve la acción Terminar solo si está en `accionesPermitidas`; al guardar, la orden pasa a `terminado` y el costo final se acepta (máximo $100,000.00, hasta 2 decimales).

**Resultado observado (Daniel completa):**  
**Evidencia:**  
**Folio usado:**  
**Estado:** □ Aprobado □ Fallido □ Pendiente

---

### Caso 5-NV-3 — Guion paso 5: `ana` entrega y cobra; el ticket muestra la sección «Entrega»

**ID:** 5-NV-3  
**Qué verifica:** recepción registra entrega y cobro (modal M6); el ticket (F4) muestra la sección «Entrega» (fecha, método de pago, monto).  
**Rol y usuario:** `ana`.  
**Ancho:** escritorio.  
**Precondición:** orden en `terminado` (folio de 5-NV-1 o folio `1003`).

**Pasos:**
1. Iniciar sesión como `ana`. Ir a Órdenes y buscar la orden en `terminado`.
2. Abrir el detalle (F3). Verificar la acción **Entrega y cobro**.
3. Abrir modal **M6 Entrega y cobro**. Verificar que muestra, en solo lectura, el monto a cobrar (`costoFinal`) y "Garantía de 30 días a partir de hoy".
4. Elegir **Método de pago** (efectivo / tarjeta / transferencia) y guardar.
5. Verificar que el estado pasa a `entregado`.
6. Abrir el **ticket imprimible** (F4, botón "Ver ticket" siempre presente).
7. Verificar que el ticket muestra la sección **«Entrega»** con fecha, método de pago y monto.

**Resultado esperado:** solo aparece Entrega y cobro si está en `accionesPermitidas`; el ticket muestra la sección Entrega solo cuando la orden está `entregado` o `devuelto`.

**Resultado observado (Daniel completa):**  
**Evidencia:**  
**Folio usado:**  
**Estado:** □ Aprobado □ Fallido □ Pendiente

---

### Caso 5-NV-4 — Guion paso 6: `maria` califica con 5 estrellas; luego solo lectura

**ID:** 5-NV-4  
**Qué verifica:** el cliente califica el servicio (F9) con 5 estrellas y, tras calificar, la pantalla queda en solo lectura (no permite calificar de nuevo → 409).  
**Rol y usuario:** `maria`.  
**Ancho:** 360 px (portal) y escritorio.  
**Precondición:** orden `entregado` sin calificar (folio de 5-NV-1 o folio `1005`).

**Pasos:**
1. Iniciar sesión como `maria`. Ancho 360 px.
2. Ir a Mis órdenes y abrir la orden entregada sin calificar.
3. Ir a **Calificar servicio** (F9).
4. Seleccionar **5 estrellas** (área táctil grande) y enviar ("Enviar calificación").
5. Verificar que la calificación se registra y la pantalla pasa a **solo lectura** (muestra su calificación, no permite enviar de nuevo).
6. Intentar calificar de nuevo: verificar que la acción no aparece / responde 409.

**Resultado esperado:** 5 estrellas grandes con área táctil de 44 px; comentario opcional; tras calificar, solo lectura; segundo intento da 409 ("ya calificada").

**Resultado observado (Daniel completa):**  
**Evidencia:**  
**Folio usado:**  
**Estado:** □ Aprobado □ Fallido □ Pendiente

---

### Caso 5-NV-5 — Guion paso 7 (variante): `maria` rechaza; `ana` devuelve con cobro de diagnóstico

**ID:** 5-NV-5  
**Qué verifica:** variante de rechazo: el cliente rechaza la cotización y la barra cambia a Recibido → Diagnóstico → Rechazado → Devuelto; `ana` registra la devolución cobrando el diagnóstico.  
**Rol y usuario:** `maria` (rechaza), `ana` (devuelve).  
**Ancho:** `maria` a 360 px; `ana` escritorio.  
**Precondición:** orden en `revision` con cotización pendiente, propiedad de `maria` (usar folio `1001`).

**Pasos:**
1. Iniciar sesión como `maria`. Ancho 360 px.
2. Abrir la orden `1001` (estado `revision`, cotización pendiente).
3. Ir a **Revisar cotización** (F8). Pulsar **Rechazar** (comentario opcional, confirmar).
4. Verificar que el estado pasa a `rechazado` y la barra de seguimiento cambia a: Recibido → Diagnóstico → Rechazado → Devuelto.
5. Cerrar sesión. Iniciar sesión como `ana`. Ancho escritorio.
6. Abrir la orden `1001` (ahora en `rechazado`).
7. Abrir modal **M7 Devolución sin reparar**. Verificar que el monto a cobrar es el **cargo de diagnóstico** ($150.00) o $0.00.
8. Elegir método de pago y guardar.
9. Verificar que el estado pasa a `devuelto`.

**Resultado esperado:** el cliente puede rechazar desde su portal; la devolución cobra el diagnóstico; el estado avanza `rechazado → devuelto`.

**Resultado observado (Daniel completa):**  
**Evidencia:**  
**Estado:** □ Aprobado □ Fallido □ Pendiente

---

## 3. Casos de verificación específica (sección 12)

### Caso 5-NV-6 — Portal del cliente a 360 px (responsive manual)

**ID:** 5-NV-6  
**Qué verifica:** el portal del cliente funciona a 360 px (celular): menú mínimo, tarjetas (no tabla), aviso de cotización, seguimiento, cotización y calificación; controles siguen disponibles al cambiar de ancho u orientación.  
**Rol y usuario:** `maria`.  
**Ancho:** **360 px**, luego cambiar a horizontal y volver a vertical.  
**Precondición:** `maria` tiene una orden con cotización pendiente (folio `1001`) o una entregada sin calificar (`1005`).

**Pasos:**
1. Iniciar sesión como `maria`. Ajustar ventana a 360 px de ancho.
2. Ir a Mis órdenes (`/mis-ordenes`). Verificar que se muestran tarjetas (no tabla) con equipo, folio, estado y aviso de cotización si aplica.
3. Abrir el seguimiento de una orden (F7). Verificar barra de progreso y botones según `accionesPermitidas`.
4. Si hay cotización, ir a Revisar cotización (F8) y aprobar/rechazar. Si está entregada, ir a Calificar (F9).
5. Cambiar a orientación horizontal y volver a vertical. Verificar que los controles siguen disponibles (no se ocultan ni se solapan).
6. Verificar que no hay texto cortado, controles superpuestos ni desplazamiento horizontal de toda la página.

**Resultado esperado:** portal usable a 360 px sin romper el layout al cambiar ancho u orientación.

**Resultado observado (Daniel completa):**  
**Evidencia:**  
**Estado:** □ Aprobado □ Fallido □ Pendiente

---

### Caso 5-NV-7 — Tablet ~900 px (re-test de defectos F5-01 y F5-02)

**ID:** 5-NV-7  
**Qué verifica:** se re-testan los defectos Bajo ya corregidos por `front-navegacion` (commit `a8af54c`):
- **F5-01 (Bajo):** en tablet ~900 px, «Cerrar sesión» aparece **una sola vez** (no duplicado).
- **F5-02 (Bajo):** el menú lateral plegable **no se replega al cambiar de página**.

Además, verificar diseño adaptable en tablet: sin texto cortado, controles superpuestos ni desplazamiento horizontal.  
**Rol y usuario:** `ana` y `roberto` (cualquier rol con menú lateral).  
**Ancho:** **~900 px (tablet)**.  
**Entorno:** datos simulados.

**Pasos (F5-01):**
1. Ajustar ventana a ~900 px. Iniciar sesión como `ana`.
2. Observar el header y el aside. Verificar que «Cerrar sesión» aparece **una sola vez**.
3. Recorrer pantallas del menú (Órdenes, Clientes, Equipos, Inicio) y confirmar que no reaparece un segundo botón.

**Pasos (F5-02):**
1. Con el menú lateral **desplegado**, navegar entre páginas (ej. Inicio → Órdenes → Clientes).
2. Verificar que el aside **no se replega solo** al cambiar de página (se mantiene desplegado hasta que el usuario lo cierre).

**Pasos (diseño adaptable tablet):**
3. En cada pantalla del menú, verificar que no hay texto cortado, controles superpuestos ni barra de desplazamiento horizontal de la página.

**Resultado esperado:** un solo «Cerrar sesión» en tablet; menú lateral estable entre cambios de página; layout limpio sin desbordes.

**Resultado observado (Daniel completa):**  
**Evidencia:**  
**Estado F5-01:** □ Aprobado □ Fallido □ Pendiente  
**Estado F5-02:** □ Aprobado □ Fallido □ Pendiente  
**Estado adaptable tablet:** □ Aprobado □ Fallido □ Pendiente

---

### Caso 5-NV-8 — Escritorio (inicio y menú por rol)

**ID:** 5-NV-8  
**Qué verifica:** cada rol ve su inicio y su menú solo (tabla 3.2); entrar por URL a una ruta ajena muestra E1; un cliente que abre el folio de otro muestra E2; ningún botón de orden aparece fuera de `accionesPermitidas`.  
**Roles y usuarios:** `roberto`, `ana`, `luis`, `maria`.  
**Ancho:** escritorio.  
**Entorno:** datos simulados.

**Pasos:**
1. Por cada rol, iniciar sesión y verificar la pantalla de inicio correcta (roberto/ana → `/inicio`; luis → `/tecnico`; maria → `/mis-ordenes`).
2. Verificar que el menú lateral muestra solo los elementos de su rol (tabla 3.2) y ningún elemento de otro rol.
3. Entrar por URL directa a una ruta ajena (ej. `ana` abre `/reportes` o `/usuarios`): verificar **E1** («No tienes permiso»).
4. `maria` abre `/mis-ordenes/1002` (folio de otro cliente): verificar **E2** («No encontramos esta orden»).
5. Abrir el detalle de varias órdenes y verificar que los botones de acción coinciden exactamente con `accionesPermitidas` (ningún botón de más; «Ver ticket» siempre presente).
6. Bloqueo de login: 5.º intento fallido → 429 con cuenta regresiva (verificar en pantalla de login).

**Resultado esperado:** menú e inicio por rol; E1 en ruta ajena; E2 en folio ajeno; acciones solo de `accionesPermitidas`; bloqueo en el 5.º intento con cuenta regresiva.

**Resultado observado (Daniel completa):**  
**Evidencia:**  
**Estado:** □ Aprobado □ Fallido □ Pendiente

---

### Caso 5-NV-9 — Vista previa de impresión del ticket

**ID:** 5-NV-9  
**Qué verifica:** la vista previa de impresión del ticket (F4) en hoja carta, márgenes 1.5 cm, blanco y negro, sin menú ni botones, folio grande y espacio para firma.  
**Rol y usuario:** `ana` (o `roberto`).  
**Ancho:** escritorio.  
**Precondición:** orden `entregado` (folio `1003` o el de 5-NV-1).

**Pasos:**
1. Abrir el detalle de una orden `entregado`.
2. Pulsar **Ver ticket** (F4, `/ordenes/:folio/ticket`).
3. Abrir la vista previa de impresión del navegador (Ctrl+P o menú → Imprimir).
4. Verificar en la vista previa: hoja **carta**, márgenes de **1.5 cm**, blanco y negro, sin menú, sin barra superior, sin botones, sin notificaciones.
5. Verificar folio en grande y espacio para la firma del cliente.
6. Verificar que, al estar entregada, aparece la sección «Entrega» (fecha, método de pago, monto).

**Resultado esperado:** el ticket se imprime en una hoja carta sin elementos de navegación ni botones.

**Resultado observado (Daniel completa):**  
**Evidencia:**  
**Estado:** □ Aprobado □ Fallido □ Pendiente

---

### Caso 5-NV-10 — Formularios con casos límite en pantalla

**ID:** 5-NV-10  
**Qué verifica:** en pantalla (no solo en pruebas unitarias), los límites y reglas cruzadas de la sección 6: mínimos/máximos, formato, reglas cruzadas (contraseñas no coinciden, `hasta` no anterior a `desde`, fecha estimada no anterior a hoy) y errores de API por campo (correo duplicado 400, serie repetida 400).  
**Rol y usuario:** `ana` y `roberto`.  
**Ancho:** escritorio.  
**Entorno:** datos simulados.

**Pasos (sugeridos, elegir al menos 3 pantallas):**
1. **Login (P1):** usuario/correo menor a 3 caracteres; contraseña vacía → error de campo inmediato.
2. **Nueva orden (F1):** falla reportada menor a 10 caracteres; fecha estimada anterior a hoy → error. Categoría válida.
3. **Cliente (C2 / modal F1):** nombre menor a 3 caracteres; teléfono no 10 dígitos; correo duplicado → 400 en el campo.
4. **Equipo (C5 / modal F1):** marca menor a 2 caracteres; número de serie menor a 4 caracteres o con caracteres no permitidos; serie repetida para el mismo cliente → 400 en `numeroSerie`.
5. **Cotización (M3):** diagnóstico menor a 10 caracteres; montos con más de 2 decimales o mayor a $100,000.00.
6. **Reportes (D2):** `hasta` anterior a `desde`; rango mayor a 366 días → error de regla cruzada.
7. **Recuperar contraseña (P4):** contraseña y confirmación no coinciden → «Las contraseñas no coinciden».

**Resultado esperado:** cada campo muestra el error correspondiente al superar el límite o violar la regla cruzada; los errores de API por campo se muestran en el campo afectado.

**Resultado observado (Daniel completa):**  
**Evidencia:**  
**Pantallas probadas:**  
**Estado:** □ Aprobado □ Fallido □ Pendiente

---

### Caso 5-NV-11 — Lighthouse: accesibilidad ≥ 95 en P1, F1, F3, F7 y D1

**ID:** 5-NV-11  
**Qué verifica:** puntaje de **Accesibilidad ≥ 95** en Lighthouse (Herramientas de desarrollo de Chrome) en las pantallas P1, F1, F3, F7 y D1.  
**Ancho:** escritorio (y, opcionalmente, repetir en móvil para F7).  
**Entorno:** datos simulados.

**Pasos:**
1. Abrir **P1 /login** (público, sin iniciar sesión). Ejecutar Lighthouse → categoría Accesibilidad. Registrar puntaje.
2. Iniciar sesión como `ana`. Abrir **F1 /ordenes/nueva**. Lighthouse → Accesibilidad. Registrar puntaje.
3. Abrir **F3 /ordenes/1001** (u otro folio visible para el rol). Lighthouse → Accesibilidad. Registrar puntaje.
4. Iniciar sesión como `maria`. Abrir **F7 /mis-ordenes/1001**. Lighthouse → Accesibilidad. Registrar puntaje.
5. Iniciar sesión como `roberto` (o `ana`/`luis`). Abrir **D1 /inicio**. Lighthouse → Accesibilidad. Registrar puntaje.

**Resultado esperado:** puntuación de accesibilidad ≥ 95 en cada una de las 5 pantallas.

**Resultado observado (Daniel completa):**  
| Pantalla | URL | Puntaje Accesibilidad | ¿≥ 95? |
|---|---|---|---|
| P1 | `/login` | | □ Sí □ No |
| F1 | `/ordenes/nueva` | | □ Sí □ No |
| F3 | `/ordenes/<folio>` | | □ Sí □ No |
| F7 | `/mis-ordenes/<folio>` | | □ Sí □ No |
| D1 | `/inicio` | | □ Sí □ No |

**Evidencia:** capturas de los reportes de Lighthouse.  
**Estado:** □ Aprobado □ Fallido □ Pendiente

---

## 4. Resumen de entrega para el orquestador

| Ítem | Estado |
|---|---|
| Entorno | `frontend/`, `npm run dev`, Chrome, datos simulados |
| Build | `npm run build` correcto (verificado en paso 4) |
| Suite automatizada | 31 archivos, 455 pruebas, 0 fallas (pendiente de navegador) |
| Guion paso 1 (sección 12) | **Fallido / bloqueado** por F5-03 (no existen "Nuevo cliente" ni "Nuevo equipo" en F1) |
| Guion pasos 2–7 | Casos 5-NV-1 a 5-NV-5 (pendiente de ejecución por Daniel) |
| Verificaciones específicas | Casos 5-NV-6 a 5-NV-11 (pendiente de ejecución por Daniel) |
| Re-test F5-01 y F5-02 | Caso 5-NV-7 (pendiente de confirmación visual en navegador) |
| Defectos abiertos | F5-01 (Bajo), F5-02 (Bajo) — `front-navegacion`; F5-03 (ALTO) — `front-flujo-ordenes` |
| Veredicto fase F5 | **No aprobado** hasta que F5-03 esté en `main` y el paso 1 del guion pase en navegador, y los casos de navegador tengan resultado observado |
| Paso 6 | **No abrir** (recuperación con Mailpit, descargas Excel/PDF reales, regresión con API real) |
| Commit / push | Pendiente de Daniel (QA no hace commit ni push) |

---

## 5. Instrucciones para Daniel

1. Levantar `npm run dev` en `frontend/` y abrir Chrome en `http://localhost:5173`.
2. Ejecutar los casos en el orden indicado (5-NV-1 a 5-NV-11), anotando el resultado observado de cada uno.
3. Para los casos encadenados (5-NV-1 a 5-NV-4), conservar el folio creado en 5-NV-1 y usarlo en los siguientes.
4. Devolver al orquestador: qué vio en cada caso, capturas de evidencia, ancho usado y el estado (Aprobado/Fallido/Pendiente) de cada caso.
5. No hacer commit ni push. Eso lo hace el integrante al final.

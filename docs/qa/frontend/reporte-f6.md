# Reporte QA Frontend — Paso 6 (regresión contra la API real)

**Fecha:** 14 de diciembre de 2026
**Rama:** `paso-6-integracion`, con los cambios del paso 6 todavía sin commit; código congelado
**Responsable:** front-qa
**Plan de casos:** `docs/qa/frontend/plan-casos-navegador-f6.md`

## Veredicto: No aprobado, pendiente de ejecución

Las pruebas automáticas y los dos paquetes pasan, y las lecturas por HTTP coinciden con el contrato. **Ningún caso de navegador se ha ejecutado**: los 64 esperan lo que observe Cristian.

**Cómo se decide (decisión de Cristian):** el bloque A del plan es obligatorio y decide el veredicto si se acaba el tiempo. Son `preparar_demo`, el guion de la sección 12 con los 4 roles, las 8 descargas y la recuperación con Mailpit (15 casos). Lo que no se alcance del bloque B queda pendiente, nunca aprobado. El paso no se aprueba con casos obligatorios sin resultado observado ni con defectos altos o críticos abiertos. Hoy no hay defectos altos ni críticos registrados.

## 1. Entorno

| Pieza | Estado |
|---|---|
| Frontend | React 19, Vite 8.4.2; modo api con `VITE_DATOS=api npm run dev`, sin `.env.local` |
| Backend | Django en `:8000`, entorno de desarrollo; responde |
| PostgreSQL y Mailpit | Contenedores encendidos; responden |
| Base en las comprobaciones HTTP | La que dejó el integrador: 27 clientes, 37 equipos, 47 órdenes |
| Base en los casos de navegador | Recién hecha con `preparar_demo`. Es el primer paso del plan y lo corre Cristian |

## 2. Comprobaciones automáticas (sin navegador)

### 2.1 Pruebas y compilación, con el código congelado

Corridas finales de front-qa; coinciden con las del orquestador.

| Comprobación | Resultado observado |
|---|---|
| `npm test` (modo simulado) | 36 archivos y 687 pruebas pasan, 0 fallan, 1 marcada `todo` |
| Compilación por defecto (simulados) | Termina sin errores |
| Compilación con `VITE_DATOS=api` | Termina sin errores; no incluye los datos simulados ni la contraseña de demostración |

Queda un aviso de Vite: un paquete de JavaScript pesa más de 500 kB. No bloquea.

Las pruebas usan datos o respuestas simuladas: no prueban la pantalla contra el servidor.

### 2.2 HTTP real contra `:8000`

Solo lecturas, directo al backend, **sin pasar por el proxy de Vite ni por las pantallas**. Los inicios y cierres de sesión y las 8 descargas dejaron entradas en la bitácora de seguridad, como corresponde. No hubo inicios fallidos ni recuperaciones.

| Caso | Comprobación | Resultado observado |
|---|---|---|
| 6-HTTP-1 | Rutas sin sesión | 401 en las 11 rutas probadas y en `/api/auth/me/` |
| 6-HTTP-2 | Permisos por rol | roberto: 200 en todo. ana: 403 en usuarios, reportes y bitácoras. luis: 403 además en clientes y técnicos. maria: 200 solo en órdenes |
| 6-HTTP-3 | Folio ajeno | maria recibe 404 en 1002, 1003, 1004 y 1006; luis en 1004, 1005, 1006 y 1040. Igual que el 9999, que no existe |
| 6-HTTP-4 | `accionesPermitidas` | Cambian por rol y estado. Garantía: la 1005 la ofrece a ana, la 1006 no |
| 6-HTTP-5 | Reportes en Excel y PDF | 8 respuestas 200 con tipo y nombre correctos. Los 8 abren, con título, periodo y tablas; las cifras revisadas coinciden entre formatos |
| 6-HTTP-6 | Límites de reportes | Más de 366 días, o fechas invertidas: 400 |
| 6-HTTP-7 | Filtros de bitácoras | `estado=devuelto` da 8 de 188; `estadoNuevo` se ignora. Fechas invertidas o texto en número: 400 con mensaje por campo |
| 6-HTTP-8 | Cookies | `sessionid` con HttpOnly; `csrftoken` legible, como pide el diseño |

## 3. Matriz de casos de navegador

Todos están **pendientes**: falta que Cristian los ejecute, en el orden del plan.

| Bloque | Área | Casos | Estado |
|---|---|---|---|
| **A** | Guion, pasos 1 a 6 (con maria a 360 px e impresión del ticket) | 6-NV-1 a 8 | Pendiente |
| **A** | Guion, paso 7: rechazo y devolución | 6-NV-9, 10 | Pendiente |
| **A** | Guion, paso 8: inicio, 8 descargas y ambas bitácoras | 6-NV-11 a 13 | Pendiente |
| **A** | Recuperación con Mailpit y enlace ya usado | 6-NV-59, 60 | Pendiente |
| B1 | Re-pruebas de gestión | 6-NV-24, 28 a 31, 33 | Pendiente |
| B1 | Re-pruebas de reportes y bitácoras | 6-NV-16, 18 a 22 | Pendiente |
| B2 | Conflictos 409 (además de 6-NV-28 a 31) | 6-NV-32, 46 | Pendiente |
| B2 | Menú, E1, E2, folio ajeno y acciones permitidas por rol | 6-NV-14, 15, 27, 35, 52, 55, 58 | Pendiente |
| B2 | Almacenamiento, CSRF y sesión vencida | 6-NV-47 a 49 | Pendiente |
| B3 | Bloqueo con cuenta regresiva | 6-NV-63, 64 | Pendiente |
| B4 | Filtros, garantía y evidencias | 6-NV-17, 41 a 45 | Pendiente |
| B4 | Formularios en sus límites (sección 6) y enlace alterado | 6-NV-23, 25, 26, 37 a 40, 53, 54, 61, 62 | Pendiente |
| B5 | Lighthouse: D1, F1 y F3, F7 y P1 | 6-NV-34, 36, 57 | Pendiente |
| B6 | Diseño adaptable en tres anchos y teclado | 6-NV-50, 51, 56 | Pendiente |

**Bloque A: 15 casos, 0 con resultado. Bloque B: 49 casos, 0 con resultado. Total: 64 pendientes.**

## 4. Defectos

### 4.1 Corregidos y comprobados

| ID | Gravedad | Dueño | Defecto | Evidencia |
|---|---|---|---|---|
| F6-01 | Media | front-arquitecto | Una prueba de `composicion.test.js` daba por hecho que faltaban los adaptadores | Primera corrida: 1 falla. Con la corrección: 0 fallas |
| F6-07 | Baja | front-arquitecto | El comentario del proxy en `vite.config.js` no describía lo que hace Vite | Comentario comparado con el código de Vite; el comportamiento no cambió |

### 4.2 Corregidos en código, pendientes de comprobar en navegador

| ID | Gravedad | Dueño | Defecto | Resultado esperado | Re-prueba |
|---|---|---|---|---|---|
| F6-02 | Media | front-dashboard | El filtro de estado de la bitácora de órdenes no filtraba: mandaba `estadoNuevo` | Solo movimientos con el estado elegido | 6-NV-16 |
| F6-03 | Media | front-crud | El mensaje del 409 quedaba fuera del diálogo | Mensaje de la API dentro del diálogo, también a 360 px, y listado recargado. Al editar, el formulario muestra lo guardado en el servidor; un 400 conserva lo escrito (decisión de Cristian) | 6-NV-28 a 31; el 400, en 6-NV-37 |
| F6-04 | Baja | front-crud | Mensaje equivocado al borrar un equipo | «Equipo eliminado correctamente.» | 6-NV-33 |
| F6-05 | Baja | front-dashboard | Los errores de filtros no decían qué corregir | Mensaje por campo | 6-NV-19 |
| F6-06 | Baja | front-dashboard | Fallas frecuentes repetía categorías | Una barra por categoría, de mayor a menor (decisión de Cristian) | 6-NV-20 |
| F6-08 | Media | front-dashboard | El globo de las barras horizontales daba la posición y podía mostrar otra barra | Barra señalada y valor de «Ver como tabla» | 6-NV-20, 21 |
| F6-09 | Baja | front-dashboard | «Diagnósticos» en Ingresos tomaba un color por defecto | Color propio, ámbar | 6-NV-22 |
| F6-10 | Baja | front-dashboard | Tipo de equipo, método de pago y estados de D3 sin etiqueta | Nombres legibles | 6-NV-16, 22 |
| F6-11 | Baja | front-dashboard | Etiquetas e íconos de D4 distintos de los publicados | «Recuperación de contraseña solicitada» e íconos comunes | 6-NV-18 |
| F6-12 | Media | front-crud | El detalle de equipo mostraba «[object Object]» en Cliente; tipo y rol, sin etiqueta | Nombre del cliente con enlace y etiquetas legibles | 6-NV-24 |
| F6-13 | Media | front-crud | Los detalles de cliente y equipo no traían equipos ni historial (4.5) | «Equipos del cliente» e «Historial de órdenes», 5 por página | 6-NV-24, 44, 52 |
| F6-14 | Baja | front-dashboard | Las gráficas por día del inicio no usaban dd/MM/yyyy (5.3) | 14/12/2026 en gráfica y tabla | 6-NV-11 |
| F6-15 | Baja | front-crud | Cliente en equipos y usuarios era una lista sin búsqueda (6.5 y 6.7) | Buscador | 6-NV-27, 30, 33, 38 |
| F6-16 | Baja | front-crud y front-dashboard | Sus páginas anidaban un `<main>` dentro de otro | Un solo `<main>` | 6-NV-14 |
| F6-17 | Baja | front-navegacion | Las páginas de error anidaban `<main>` | Un solo `<main>` | 6-NV-14 |
| F6-18 | Baja | front-navegacion | Las pantallas de acceso no tenían `<main>` | Un solo `<main>` | 6-NV-63 |
| F6-19 | Media | front-navegacion | maria podía abrir pantallas del personal que comparten su permiso | «No tienes permiso» en `/ordenes`, `/ordenes/:folio`, su ticket, `/ordenes/nueva` y `/tecnico` | 6-NV-55 |

### 4.3 Abiertos: anotados y sin corregir

Por decisión de Cristian, lo que se encuentre desde ahora leyendo el código se anota y no se corrige, salvo que sea alto o crítico o aparezca en el guion de la sección 12. Pasos y evidencia son los que reportaron los dueños; front-qa no los ha reproducido.

| ID | Gravedad | Dueño | Defecto | Cómo se ve |
|---|---|---|---|---|
| F6-20 | Baja | front-crud | El filtro Cliente de la lista de Equipos solo trae 100 clientes, y al técnico le sale vacío | luis > Equipos > filtro Cliente |
| F6-21 | Baja | front-crud | Las clases `sm:` no tienen efecto: en celulares grandes algunos elementos ocupan todo el ancho | Gestión entre 640 y 767 px |
| F6-22 | Baja | front-arquitecto | Los datos simulados muestran al técnico órdenes ajenas en el historial; con la API no ocurre | Solo en modo simulado |
| F6-23 | Baja | front-diseno-ui | El ícono `mark_email_read` de P3 no está en la lista de íconos | `/recuperar/enviado`, se ve en 6-NV-59 |
| F6-24 | Baja | front-navegacion | El personal puede abrir `/mis-ordenes` por dirección, sin E1 | roberto > `/mis-ordenes`, se observa en 6-NV-14 |

Los defectos nuevos empiezan en F6-25.

**Backend:** ningún defecto encontrado en las lecturas.

## 5. Observaciones

1. **Lighthouse de D1:** el paso 5 se aprobó con 94 y el documento pide 95. Se mide en 6-NV-34. Si no llega, queda como defecto bajo y se mide en la QA final del paso 7 (decisión de Cristian).
2. **Bloqueo:** la ficha de front-qa habla del sexto intento; el documento y el backend bloquean en el quinto. El plan usa el quinto.
3. **Guion, paso 1:** maria no puede ver la orden de un cliente nuevo. El plan registra dos órdenes: una literal (1045) y otra con equipo nuevo de maria (1046), que sigue el recorrido.

## 6. Qué falta para el dictamen

1. Que Cristian ejecute el bloque A y lo que alcance del B, y devuelva lo que vio.
2. Que front-qa registre cada resultado y cierre las re-pruebas.
3. Que se corrijan los defectos altos o críticos, y los del guion, y se repitan esos casos.

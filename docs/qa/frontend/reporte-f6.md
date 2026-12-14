# Reporte QA Frontend — Paso 6 (regresión contra la API real)

**Fecha:** 14 de diciembre de 2026
**Rama:** `paso-6-integracion`, commit `adc23f7` más las correcciones de F6-25 a F6-29 y F6-31, todavía sin commit
**Responsable:** front-qa
**Plan de casos:** `docs/qa/frontend/plan-casos-navegador-f6.md`

## Veredicto: Aprobado, con el alcance del paso 6

Los 24 casos del alcance tienen resultado observado correcto contra la API real. No hay defectos altos ni críticos abiertos.

| Casos | Cantidad |
|---|---|
| Del alcance, correctos | 24 |
| Del alcance, fallidos o sin ejecutar | 0 |
| **Pendientes para el paso 7, sin aprobar** | **40** |

**Alcance (decisión de Cristian):** el bloque A completo y las re-pruebas de F6-02, F6-03, F6-08, F6-12, F6-13 y F6-19. La aprobación **no cubre** los 40 casos de la sección 3.3, entre ellos Lighthouse, bloqueo, sesión y CSRF, evidencias, garantía y diseño adaptable en tres anchos.

**Cómo se llegó:** en la primera vuelta, 6-NV-11 falló por F6-25 y el recorrido se detuvo. Con la corrección, la segunda vuelta repitió 6-NV-11 y ejecutó los 13 casos que faltaban. Los casos 6-NV-1 a 10 son de la primera vuelta y no se repitieron sobre el código corregido.

Quedan abiertos 8 defectos, todos bajos (sección 4.3).

## 1. Entorno

| Pieza | Estado |
|---|---|
| Frontend | React 19, Vite 8.4.2; modo api con `VITE_DATOS=api npm run dev`, sin `.env.local` |
| Backend | Django en `:8000`, entorno de desarrollo; responde |
| PostgreSQL y Mailpit | Contenedores encendidos; responden |
| Base en las comprobaciones HTTP | La que dejó el integrador: 27 clientes, 37 equipos, 47 órdenes |
| Base en los casos de navegador | Recién hecha con `preparar_demo`, que corrió Cristian: 44 órdenes al empezar. No se volvió a preparar entre vueltas: quedó con 46, con la 1045, la 1046 entregada y la 1001 devuelta |
| Navegador | Chromium 160.0.8195.19 sin ventana, con Playwright para Python fuera del repositorio. Ejecución automática por decisión de Cristian |
| Anchos usados | 1280 px para el personal y 360 px para maria en el guion; además 360 px en 6-NV-28 a 31 |
| Evidencia | Capturas y PDF en `/tmp/qa-f6/`. Es una carpeta temporal: cópiala si quieres conservarla |

## 2. Comprobaciones automáticas (sin navegador)

### 2.1 Pruebas y compilación, con el código congelado

La fila del código vigente la corrió el orquestador; front-qa no la repitió. Las demás son de front-qa sobre `adc23f7`, en la primera vuelta.

| Comprobación | Resultado |
|---|---|
| **Código vigente** (con F6-25 a F6-29 y F6-31) | 705 pruebas pasan, 0 fallan, 1 marcada `todo`; las dos compilaciones terminan bien |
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

Se actuó por la interfaz: clics, texto y teclado. «Captura» es el archivo en `/tmp/qa-f6/`.

### 3.1 Ejecutados

| Caso | Resultado | Lo que se observó | Captura |
|---|---|---|---|
| 6-NV-1 | Correcto | ana creó cliente y equipo desde `/ordenes/nueva`; ambos quedaron elegidos. Abrió `/ordenes/1045/ticket` con «Orden #1045 registrada», serie `QA6NUEVO01` y teléfono 418 555 9001 | `6-NV-1.png`, `6-NV-1-llenado.png` |
| 6-NV-2 | Correcto, con límite | «Imprimir» lanza la impresión. El PDF en carta con los estilos de impresión tiene una hoja, en blanco y negro, sin menú ni botones y sin sección «Entrega». **No es el diálogo de impresión de Chrome**: ese no se vio | `6-NV-2.pdf`, `6-NV-2-pdf-1.png` |
| 6-NV-3 | Correcto | «Orden #1046 registrada» para María López Hernández, Samsung Galaxy A15 | `6-NV-3.png` |
| 6-NV-4 | Correcto | luis: «Diagnóstico iniciado.» y luego «Cotización enviada. El cliente ya puede revisarla.». El servicio llenó 850.00 y 400.00; total $1,400.00. Solo salieron 7 servicios, todos de celular. Estado «Esperando aprobación» | `6-NV-4.png`, `6-NV-4-cotizacion.png` |
| 6-NV-5 | Correcto | maria, 360 px: tarjetas con «Tienes una cotización por revisar», total $1,400.00 y aviso del cargo de $150.00. Al aprobar: «Aprobaste la reparación. Te avisaremos cuando tu equipo esté listo.», avance en «Reparación». Sin desplazamiento lateral | `6-NV-5.png`, `6-NV-5-lista.png`, `6-NV-5-cotizacion.png` |
| 6-NV-6 | Correcto | Costo final ya decía 1400.00. «Reparación terminada. La orden está lista para entregar.», estado «Listo para entregar» | `6-NV-6.png` |
| 6-NV-7 | Correcto | Diálogo con $1,400.00 y «Garantía de 30 días a partir de hoy.». «Entrega registrada.», estado «Entregado». El ticket trae Entrega: 14/12/2026 03:28, Efectivo, $1,400.00 | `6-NV-7.png`, `6-NV-7-dialogo.png`, `6-NV-7-ticket.png` |
| 6-NV-8 | Correcto | Sin estrellas: «Este campo es obligatorio.». Con 5: «¡Gracias por calificar nuestro servicio!». Al recargar, solo lectura y sin botón de enviar | `6-NV-8.png`, `6-NV-8-gracias.png` |
| 6-NV-9 | Correcto | Al insertar 501 letras quedaron 500. El diálogo avisa del cargo de $150.00. Queda «Rechazado», con avance Recibido, Diagnóstico, Rechazado, Devuelto | `6-NV-9.png`, `6-NV-9-dialogo.png` |
| 6-NV-10 | Correcto | Cobra $150.00. «Devolución registrada.», estado «Devuelto sin reparar». El ticket trae Entrega: Tarjeta, $150.00 | `6-NV-10.png`, `6-NV-10-ticket.png` |
| 6-NV-11 | Correcto, segunda vuelta | 5 tarjetas en 3 columnas, 3 gráficas y actividad con 1001, 1045 y 1046. En los 4 periodos, «Órdenes por estado» empieza en 0 y cada estado tiene su barra, igual que en la tabla. La tarjeta abre `/ordenes?estado=revision` con 2 órdenes. En la primera vuelta falló por F6-25 | `6-NV-11.png`, `6-NV-11-estado-*.png`, `6-NV-11-tarjeta.png` |
| 6-NV-12 | Correcto, con ajuste | Los 4 Excel y 4 PDF abren, con acentos, «Del 01/12/2026 al 14/12/2026» y las mismas cifras que la pantalla (ingresos: $5,650.00). **Ajuste:** se llaman `tecnofix-<reporte>-2026-12`, como dice el documento técnico; el plan tenía mal el nombre esperado | `6-NV-12-*.png`, `tecnofix-*-2026-12.*` |
| 6-NV-13 | Correcto | El folio 1046 da 6 movimientos, cada uno con su usuario, y abre la orden. En seguridad salen los inicios de hoy, «Precio cambiado» de 800.00 a 850.00 y 9 «Reporte exportado»: 8 de esta prueba y 1 de demostración | `6-NV-13-ordenes.png`, `6-NV-13-seguridad.png`, `6-NV-13-detalle.png` |
| 6-NV-59 | Correcto | `malo` no se envía. Llegó un correo con enlace a `localhost:5173`. Mensajes en su campo: «Escribe al menos 8 caracteres.», «La contraseña no puede tener solo números.», «Las contraseñas no coinciden.» y «La contraseña es muy similar a usuario.». Con la válida sale «Listo»; ricardo.campos entró y cerró sesión | `6-NV-59.png`, `6-NV-59-enviado.png`, `6-NV-59-mala-*.png` |
| 6-NV-60 | Correcto | El formulario abre; al guardar dice «El enlace ya no sirve». «Pedir un enlace nuevo» lleva a `/recuperar` y la contraseña de 6-NV-59 sigue sirviendo. Se vieron F6-32 y F6-33 | `6-NV-60.png` |
| 6-NV-16 | Correcto | Con «Devuelto sin reparar» la petición lleva `estado=devuelto` y salen 7 movimientos, todos de Rechazado a Devuelto sin reparar | `6-NV-16.png` |
| 6-NV-20 | Correcto | 90 días: 9 categorías, una barra por cada una, de Pantalla (13) a Teclado (2), con el eje desde 0. El globo acertó en las 7 barras señaladas, incluidas la primera y la última | `6-NV-20.png`, `6-NV-20-globos.png` |
| 6-NV-21 | Correcto | Las 4 barras de Tiempo promedio (Celular 4.4, Tablet 5.0, Jorge 5.0, Luis 4.4 días) y 5 de «Órdenes por estado» dan en el globo el valor de la tabla. Los ejes empiezan en 0 | `6-NV-21.png`, `6-NV-21-globos.png`, `6-NV-21-globos-estado.png` |
| 6-NV-24 | Correcto | Galaxy A14: cliente con enlace, «Celular» y la #1002 con Luis. El cliente trae sus 2 equipos y las órdenes #1002 y #1004. La #1007 dice «Sin asignar». Rol, especialidad y cliente ligado son legibles; ningún «[object Object]» | `6-NV-24-*.png` |
| 6-NV-28 | Correcto | 1280 y 360 px: «No se puede eliminar el cliente porque tiene equipos registrados. Elimina primero sus equipos.» completo dentro del diálogo, que sigue abierto. Después del 409 hay un GET a `/api/clientes/` | `6-NV-28.png`, `6-NV-28-360.png` |
| 6-NV-29 | Correcto | 1280 y 360 px: «No se puede eliminar el equipo porque tiene órdenes registradas. Su historial se conserva.» dentro del diálogo, y el listado se recarga | `6-NV-29.png`, `6-NV-29-360.png` |
| 6-NV-30 | Correcto | 1280 y 360 px: el mensaje del 409 sale dentro del formulario, que vuelve a lo guardado: José Luis García Torres, Galaxy A14 y el color Rojo que puso la otra pestaña | `6-NV-30.png`, `6-NV-30-360.png` |
| 6-NV-31 | Correcto | 1280 y 360 px: roberto no tiene «Desactivar» en su fila. Al cambiarse el rol: «No puedes cambiar tu propio rol. Pide a otro administrador que lo haga.», y Rol vuelve a Administrador | `6-NV-31.png`, `6-NV-31-360.png` |
| 6-NV-55 | Correcto | maria: `/` lleva a `/mis-ordenes`. «No tienes permiso» en `/inicio`, `/clientes`, `/reportes`, `/ordenes`, `/ordenes/1046`, su ticket, `/ordenes/nueva` y `/tecnico`. «No encontramos esta orden» en la 1002, su cotización y la 9999 | `6-NV-55.png` |

**Consola y red:** solo salieron los errores que cada caso provoca: 401 de `/api/auth/me/` sin sesión, 409 en 6-NV-28 a 31, 404 en los folios ajenos y 400 al rechazar una contraseña o un enlace usado. Ningún 5xx. Algunas ejecuciones se cortaron por errores de los scripts de prueba y se repitieron; ninguno es un defecto.

### 3.2 Datos que cambiaron por la propia prueba

- Órdenes nuevas 1045 y 1046, cliente Rosa Elena Prueba y equipos `QA6NUEVO01` y `QA6MARIA01`. La 1001 quedó devuelta.
- El Galaxy A14 de José Luis García Torres quedó en color **Rojo**; era Azul.
- **ricardo.campos tiene otra contraseña**, que no se guardó en ningún lado. Ya no entra con la de demostración. Los 40 casos pendientes no necesitan entrar con la anterior.
- Entradas nuevas en la bitácora de seguridad: inicios y cierres de sesión, exportaciones y una recuperación.

### 3.3 Pendientes para el paso 7

40 casos: 6-NV-14, 15, 17 a 19, 22, 23, 25 a 27, 32 a 54, 56 a 58 y 61 a 64. Incluyen Lighthouse, formularios en sus límites, conflicto por cuenta activa y por orden cambiada, sesión y CSRF, bloqueo, evidencias, garantía y diseño adaptable en tres anchos.

## 4. Defectos

### 4.1 Corregidos y comprobados

| ID | Gravedad | Dueño | Defecto | Evidencia |
|---|---|---|---|---|
| F6-01 | Media | front-arquitecto | Una prueba de `composicion.test.js` daba por hecho que faltaban los adaptadores | Primera corrida: 1 falla. Con la corrección: 0 fallas |
| F6-07 | Baja | front-arquitecto | El comentario del proxy en `vite.config.js` no describía lo que hace Vite | Comentario comparado con el código de Vite; el comportamiento no cambió |
| F6-14 | Baja | front-dashboard | Las gráficas por día del inicio no usaban dd/MM/yyyy (5.3) | En 6-NV-11, las dos gráficas por día y sus tablas muestran 14/12/2026 |
| F6-02 | Media | front-dashboard | El filtro de estado de la bitácora de órdenes no filtraba: mandaba `estadoNuevo` | 6-NV-16 |
| F6-03 | Media | front-crud | El mensaje del 409 quedaba fuera del diálogo | 6-NV-28 a 31, a 1280 y 360 px. Falta ver que un 400 conserva lo escrito: 6-NV-37, paso 7 |
| F6-06 | Baja | front-dashboard | Fallas frecuentes repetía categorías | 6-NV-20 |
| F6-08 | Media | front-dashboard | El globo de las barras horizontales daba la posición y podía mostrar otra barra | 6-NV-20 y 21 |
| F6-12 | Media | front-crud | El detalle de equipo mostraba «[object Object]» en Cliente; tipo y rol, sin etiqueta | 6-NV-24 |
| F6-13 | Media | front-crud | Los detalles de cliente y equipo no traían equipos ni historial (4.5) | 6-NV-24. La paginación de 5 no se vio: 6-NV-44 y 52, paso 7 |
| F6-19 | Media | front-navegacion | maria podía abrir pantallas del personal que comparten su permiso | 6-NV-55 |
| F6-25 | Media | front-dashboard | Las barras horizontales no empezaban en cero y algunos estados quedaban sin barra | 6-NV-11, 20 y 21 |
| F6-26 | Baja | front-dashboard | En escritorio, las tarjetas del inicio salían una debajo de otra | 6-NV-11: 3 columnas a 1280 px, lo esperado |
| F6-27 | Baja | front-navegacion | En escritorio, «Cerrar sesión» salía solo como ícono | 1280 px: ícono y texto, con los cuatro roles |
| F6-28 | Baja | front-flujo-ordenes | Los diálogos abrían con un error ya marcado | luis, «Terminar reparación» de la 1015: abre limpio y marca el campo al salir de él vacío. Se canceló; sigue «En reparación». «Enviar cotización» no se volvió a abrir. `F6-28-abre.png`, `F6-28-sale.png` |
| F6-29 | Baja | front-dashboard | «Órdenes por estado» usaba otros nombres de estado | 6-NV-11: «Listo para entregar», «Esperando aprobación» y «En reparación» |
| F6-31 | Baja | front-dashboard | El ícono de «Recibidas hoy» salía como letra en el inicio de ana | Inicio de ana: se ve el ícono. `F6-31-ana-inicio.png` |

### 4.2 Corregidos en código, su caso va en el paso 7

En F6-09, F6-10 y F6-11 la corrección ya se vio de paso en 6-NV-12, 13 y 16; falta su caso completo.

| ID | Gravedad | Dueño | Defecto | Resultado esperado | Re-prueba |
|---|---|---|---|---|---|
| F6-04 | Baja | front-crud | Mensaje equivocado al borrar un equipo | «Equipo eliminado correctamente.» | 6-NV-33 |
| F6-05 | Baja | front-dashboard | Los errores de filtros no decían qué corregir | Mensaje por campo | 6-NV-19 |
| F6-09 | Baja | front-dashboard | «Diagnósticos» en Ingresos tomaba un color por defecto | Color propio, ámbar | 6-NV-22 |
| F6-10 | Baja | front-dashboard | Tipo de equipo, método de pago y estados de D3 sin etiqueta | Nombres legibles | 6-NV-16, 22 |
| F6-11 | Baja | front-dashboard | Etiquetas e íconos de D4 distintos de los publicados | «Recuperación de contraseña solicitada» e íconos comunes | 6-NV-18 |
| F6-15 | Baja | front-crud | Cliente en equipos y usuarios era una lista sin búsqueda (6.5 y 6.7) | Buscador | 6-NV-27, 30, 33, 38 |
| F6-16 | Baja | front-crud y front-dashboard | Sus páginas anidaban un `<main>` dentro de otro | Un solo `<main>` | 6-NV-14 |
| F6-17 | Baja | front-navegacion | Las páginas de error anidaban `<main>` | Un solo `<main>` | 6-NV-14 |
| F6-18 | Baja | front-navegacion | Las pantallas de acceso no tenían `<main>` | Un solo `<main>` | 6-NV-63 |

### 4.3 Abiertos, todos bajos

Con el código congelado, lo que no es alto ni crítico se anota y no se corrige (decisión de Cristian).

| ID | Dueño | Defecto | Cómo se ve | ¿Lo vio front-qa? |
|---|---|---|---|---|
| F6-20 | front-crud | El filtro Cliente de Equipos solo trae 100 clientes, y al técnico le sale vacío | luis > Equipos > filtro Cliente | No |
| F6-21 | front-crud | Las clases `sm:` no tienen efecto: en celulares grandes algunos elementos ocupan todo el ancho | Gestión entre 640 y 767 px | Solo en escritorio: «Crear cliente» ocupa todo el ancho |
| F6-22 | front-arquitecto | Los datos simulados muestran al técnico órdenes ajenas en el historial; con la API no ocurre | Solo en modo simulado | No |
| F6-23 | front-diseno-ui | El ícono de «Revisa tu correo» (`mark_email_read`) sale como la letra «M» | `/recuperar/enviado` | Sí, `6-NV-59-enviado.png` |
| F6-24 | front-navegacion | El personal puede abrir `/mis-ordenes` por dirección, sin E1 | roberto > `/mis-ordenes` | No |
| F6-30 | front-navegacion | A 360 px se corta el nombre de maria en la barra | maria > Mis órdenes | Sí, `6-NV-5-lista.png` |
| F6-32 | front-autenticacion | En escritorio, los botones de «El enlace ya no sirve» no caben en la tarjeta | Abajo | Sí, `F6-32-usado-1280.png` |
| F6-33 | front-diseno-ui | El ícono de «El enlace ya no sirve» (`link_off`) sale como la letra «L». Misma clase de falla que F6-23 | Abajo | Sí, `F6-32-usado-1280.png` |

**F6-32 y F6-33**
- **Pasos:** sin sesión, a 1280 px, abrir un enlace de recuperación ya usado, escribir una contraseña válida dos veces > Guardar contraseña.
- **Esperado:** los dos botones dentro de la tarjeta y un ícono de enlace roto.
- **Observado:** «Volver a iniciar sesión» sale 34 px por la izquierda de la tarjeta, y el aviso muestra una «L». En «Revisa tu correo» los botones caben en la tarjeta, pero invaden su margen. Los botones funcionan, y a 360 px se acomodan bien uno debajo de otro.

Los próximos defectos empiezan en F6-34.

**Backend:** ningún defecto encontrado en las lecturas.

## 5. Observaciones

1. **Lighthouse de D1:** el paso 5 se aprobó con 94 y el documento pide 95. Se mide en la QA final del paso 7, con 6-NV-34 (decisión de Cristian). Si no llega, queda como defecto bajo.
2. **Bloqueo:** la ficha de front-qa habla del sexto intento; el documento y el backend bloquean en el quinto. El plan usa el quinto.
3. **Guion, paso 1:** maria no puede ver la orden de un cliente nuevo. El plan registra dos órdenes: una literal (1045) y otra con equipo nuevo de maria (1046), que sigue el recorrido.
4. **Mensajes de acceso:** «La contraseña es muy similar a usuario.» viene del servidor y suena raro. Con `malo`, el correo dice «Escribe al menos 5 caracteres.», que es el límite de longitud, no el formato. No se registran como defectos.
5. **Tabla de Clientes a 1280 px:** con la lista completa, «Eliminar» queda cortado y hay que desplazar la tabla hacia un lado. La página no se desplaza. Conviene mirarlo en los casos de diseño adaptable del paso 7.

## 6. Qué falta

1. Que el integrante revise y haga el commit de las correcciones: el veredicto vale para ese código.
2. Conservar la base actual para los casos pendientes: 6-NV-14, 50 y 56 a 58 usan las órdenes 1045 o 1046, que `preparar_demo` borra. Si se vuelve a preparar, primero hay que repetir 6-NV-1 y 6-NV-3 a 10.
3. Ejecutar los 40 casos pendientes en la QA final del paso 7.
4. Decidir qué defectos bajos de la sección 4.3 se corrigen.

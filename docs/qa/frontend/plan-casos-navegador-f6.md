# Plan de casos de navegador — Paso 6 (regresión contra la API real)

**Preparó:** front-qa. **Ejecuta:** front-qa, de forma automática con Playwright para Python y Chromium, por decisión de Cristian. **Fecha:** 14 de diciembre de 2026.
**Base:** `docs/frontend/documento-proyecto.md`, secciones 3 a 8 y 12.

Haz los casos **en el orden en que aparecen**: unos dejan listos los datos de los siguientes. Los números no van seguidos porque se conservaron al reordenar por prioridad. En cada uno escribe **lo que viste**, no solo «bien». Sin eso, el caso queda pendiente. Si algo falla, anótalo, guarda una captura y sigue con el siguiente caso.

«La contraseña de demostración» es la de las cuentas que crea `preparar_demo`. No la pegues en los resultados ni la dejes ver en capturas.

| Bloque | Qué trae | Casos | Tiempo estimado |
|---|---|---|---|
| **A, obligatorio** | Preparar la base, guion con los 4 roles, 8 descargas y recuperación con Mailpit | 15 | 1 h 15 min, con 10 min de preparación |
| **B1** | Re-pruebas de defectos corregidos | 12 | 40 min |
| **B2** | Conflictos, permisos, rutas ajenas, sesión y CSRF | 12 | 45 min |
| **B3** | Bloqueo de inicio de sesión | 2 | 10 min |
| **B4** | Filtros, evidencias, garantía y formularios | 17 | 1 h 15 min |
| **B5** | Lighthouse | 3 | 15 min |
| **B6** | Diseño adaptable y teclado | 3 | 25 min |

**Alcance del paso 6 (decisión de Cristian):** el bloque A completo y los casos 6-NV-16, 20, 21, 24, 28, 29, 30, 31 y 55. Los otros 40 casos, incluido Lighthouse, quedan **pendientes para el paso 7**.

**El bloque A decide el veredicto si se acaba el tiempo.** El bloque B suma unas 3 h 30 min y va de más a menos importante: córtalo donde haga falta y lo que no alcances queda pendiente.

**Ya anotado, no lo reportes otra vez:** el filtro Cliente de la lista de Equipos solo trae 100 clientes y al técnico le sale vacío (F6-20); en celulares grandes algunos elementos ocupan todo el ancho (F6-21); el ícono de «Revisa tu correo» (F6-23); el personal puede abrir `/mis-ordenes` escribiendo la dirección (F6-24); el nombre de maria cortado a 360 px (F6-30); los botones y el ícono de «El enlace ya no sirve» (F6-32 y F6-33).

**Estado:** los 24 casos del alcance ya se ejecutaron y están correctos; los resultados están en `reporte-f6.md`. Para los 40 restantes **conserva la base actual**: 6-NV-14, 50 y 56 a 58 usan las órdenes 1045 o 1046, que `preparar_demo` borra. Si la vuelves a preparar, repite primero 6-NV-1 y 6-NV-3 a 10. En la base actual cambiaron la contraseña de ricardo.campos y el color del Galaxy A14, que quedó en Rojo.

---

## 1. Antes de empezar

### 1.1 Primer paso obligatorio: preparar la base

> **ADVERTENCIA: borra TODO lo que hay en la base de desarrollo**, incluidos los superusuarios, las órdenes 1045 a 1047 que dejó el integrador y cualquier dato tuyo. No se puede deshacer. Si usas el panel de administración, después tendrás que crear otra vez tu superusuario.

PostgreSQL y Mailpit deben estar encendidos. En una terminal:

```bash
cd /home/cristian/tecnofixv2/backend
venv/bin/python manage.py preparar_demo
```

Pregunta antes de borrar: escribe `si` y Enter. Cualquier otra respuesta cancela sin tocar nada.

**Comprueba que quedó bien.** Al final debe decir:

- «Datos de demostración cargados: 13 cuentas, 26 clientes, 36 equipos, 44 órdenes, 17 servicios y 17 eventos de auditoría.»
- «Base lista para la revisión.» y la lista de folios 1001 a 1006.

Si dice «Faltan casos del guion», detente y avisa al orquestador.

| Folio | Cómo empieza | Se usa en |
|---|---|---|
| 1001 | De maria, «Esperando aprobación», cargo por diagnóstico de $150.00 | Rechazo y devolución |
| 1002 | De José Luis García Torres, «Recibido», asignada a luis | Folio ajeno, evidencias, conflictos |
| 1003 | De Ana Karen Sánchez Morales, «Listo para entregar» | Orden cambiada en otra ventana |
| 1004 | De José Luis García Torres, «Rechazado» | Acciones permitidas |
| 1005 | De maria, entregada hace 5 días, sin calificar | Garantía vigente |
| 1006 | De Ana Karen Sánchez Morales, entregada hace 45 días | Garantía vencida |

La última orden de la base es la 1044. **Las nuevas empiezan en la 1045.** El plan supone 1045 (cliente nuevo), 1046 (equipo nuevo de maria) y 1047 (garantía). Si creas alguna de más, usa el folio que te salga y anótalo.

`preparar_demo` no borra los bloqueos de inicio de sesión: un bloqueo anterior dura sus 15 minutos, y el límite de recuperaciones, una hora.

### 1.2 Encender todo

1. Backend: debe responder `http://localhost:8000/api/salud/`. Si está apagado: `cd /home/cristian/tecnofixv2/backend && venv/bin/python manage.py runserver 8000`.
2. Correo: abre `http://localhost:8025`.
3. Frontend con la API real, en otra terminal:

```bash
cd /home/cristian/tecnofixv2/frontend
VITE_DATOS=api npm run dev
```

La variable va en el comando. **No crees `.env.local`**: `npm test` está pensado para el modo simulado y fallaría.

   Si dice que el puerto 5173 está ocupado, ya tienes un Vite abierto en otra terminal. Ciérralo con Ctrl+C y repite el comando.

4. Comprueba el modo: abre `http://localhost:5173/login`, presiona F12, pestaña **Red**, y recarga. Debe aparecer una petición a `/api/auth/me/`. Su 401 es normal: todavía no hay sesión.

### 1.3 Archivos de prueba

Ten a la mano una foto JPG o PNG de menos de 5 MB que no sea personal. Crea los otros tres:

```bash
mkdir -p ~/pruebas-f6 && cd ~/pruebas-f6
head -c 6000000 /dev/urandom > grande.jpg
echo "esto no es una imagen" > texto.txt
cp texto.txt falsa.jpg
```

### 1.4 Cuatro cosas útiles

- **Antes de cambiar de usuario, cierra la sesión.** Todas las pestañas comparten la misma.
- **Máximo 10 inicios de sesión por minuto**, contando los correctos. Si sale «Demasiados intentos… 1 min.» sin haber fallado, espera un minuto.
- **360 px:** F12, botón de dispositivos (Ctrl+Shift+M), «Adaptable», ancho 360.
- **Texto largo:** en la Consola de F12 escribe `copy("a".repeat(501))` y pega. Cambia el número según el caso.

---

## 2. Bloque A — Obligatorio

El guion pide cliente y equipo nuevos, pero maria solo ve sus órdenes. Por eso se registran dos: la 1045, con cliente y equipo nuevos (paso 1 tal como está escrito), y la 1046, con un equipo nuevo de maria, que sigue hasta la calificación.

Al terminar el guion sigue la recuperación de contraseña. Hay un límite de **5 recuperaciones por hora**; aquí se usa una y en el bloque B, dos.

### 6-NV-1 — Orden con cliente y equipo nuevos (guion, paso 1)
**Usuario:** ana. **URL:** `/login`, luego `/ordenes/nueva`
1. Entra como `ana`. Menú > **Nueva orden**.
2. Clic en **Cliente** > **Nuevo cliente**. Nombre completo `Rosa Elena Prueba`, Teléfono `418 555 9001`, Correo electrónico `rosa.prueba@example.com`. **Guardar cliente**.
3. **Nuevo equipo**: Celular, Marca `Motorola`, Modelo `Moto G54`, Número de serie o IMEI `qa6nuevo01`. **Guardar equipo**.
4. Falla `No carga y se calienta al conectarlo.`, Categoría **Carga**, fecha de entrega de mañana, accesorio **Cargador**, Prioridad **Normal**, técnico **Luis Pérez Gómez**.
5. **Registrar orden**.

**Esperado:** cliente y equipo quedan elegidos al guardarlos. Abre el ticket con «Orden #1045 registrada». La serie aparece como `QA6NUEVO01` y el teléfono como 418 555 9001.
**Lo que vi (anota el folio):**

### 6-NV-2 — Impresión del ticket (guion, paso 1)
**Usuario:** ana. **URL:** `/ordenes/1045/ticket`
1. Clic en **Imprimir**. Elige «Guardar como PDF» y papel **Carta**.

**Esperado:** una hoja, en blanco y negro, sin menú, barra ni botones. Trae datos del taller, folio grande, fecha, cliente, equipo con serie, accesorios, falla, fecha estimada, garantía de 30 días y espacio para firma. No hay sección «Entrega».
**Lo que vi:**

### 6-NV-3 — Orden de maria con equipo nuevo
**Usuario:** ana. **URL:** `/ordenes/nueva`
1. Cliente: escribe `María López` y elígela. **Nuevo equipo**: Celular, `Samsung`, `Galaxy A15`, serie `QA6MARIA01`, Color `Blanco`. **Guardar equipo**.
2. Falla `La pantalla tiene líneas y no responde.`, Categoría **Pantalla**, fecha de mañana, técnico Luis. **Registrar orden**. Cierra sesión.

**Esperado:** «Orden #1046 registrada».
**Lo que vi (anota el folio):**

### 6-NV-4 — Diagnóstico y cotización (guion, paso 2)
**Usuario:** luis. **URL:** `/tecnico`
1. Entra como `luis`. En «Por diagnosticar» abre la #1046.
2. **Iniciar diagnóstico** > en el diálogo, **Iniciar diagnóstico**.
3. **Enviar cotización**. Diagnóstico: `La pantalla está dañada y hay que cambiarla.` En **Servicio del catálogo** elige **Cambio de pantalla**. Cargo por diagnóstico `150`. Mira el total y pulsa **Enviar cotización**. Cierra sesión.

**Esperado:** estado «En diagnóstico» y luego «Esperando aprobación». El servicio llena Refacción 850.00 y Mano de obra 400.00; total $1,400.00. Solo se ofrecen servicios de celular. Aviso «Cotización enviada. El cliente ya puede revisarla.»
**Lo que vi:**

### 6-NV-5 — maria aprueba a 360 px (guion, paso 3)
**Usuario:** maria, **360 px**. **URL:** `/mis-ordenes`
1. Entra como `maria`. En la tarjeta de la #1046 pulsa **Revisar cotización**.
2. Revisa el desglose y pulsa **Aprobar reparación**. Cierra sesión.

**Esperado:** tarjetas, no tabla; aviso «Tienes una cotización por revisar»; total $1,400.00; explicación del cargo si rechaza. Al aprobar vuelve al seguimiento con «Aprobaste la reparación…» y la barra en «Reparación». Nada cortado ni desplazamiento lateral.
**Lo que vi:**

### 6-NV-6 — Terminar la reparación (guion, paso 4)
**Usuario:** luis. **URL:** `/ordenes/1046`
1. Entra como `luis`, abre la orden > **Terminar reparación**.
2. Qué se hizo: `Se cambió la pantalla y se probó el táctil.` No cambies Costo final. **Terminar reparación**. Cierra sesión.

**Esperado:** Costo final ya dice 1400.00. La orden queda «Listo para entregar».
**Lo que vi:**

### 6-NV-7 — Entrega y cobro (guion, paso 5)
**Usuario:** ana. **URL:** `/ordenes/1046`
1. Entra como `ana`, abre la orden > **Registrar entrega**. Elige **Efectivo** > **Registrar entrega**.
2. Clic en **Ver ticket con la entrega**. Cierra sesión.

**Esperado:** el diálogo muestra $1,400.00 y «Garantía de 30 días a partir de hoy.». La orden queda «Entregado» y el ticket trae «Entrega» con fecha, Efectivo y $1,400.00.
**Lo que vi:**

### 6-NV-8 — Calificación con 5 estrellas (guion, paso 6)
**Usuario:** maria, 360 px. **URL:** `/mis-ordenes/1046`
1. Entra como `maria`, abre la orden > **Calificar**.
2. Sin elegir estrellas, pulsa **Enviar calificación**. Luego elige 5, escribe `Muy rápidos y amables.` y envía. Recarga.

**Esperado:** primero pide la calificación; después «¡Gracias por calificar nuestro servicio!». Al recargar sigue en solo lectura, sin botón para enviar.
**Lo que vi:**

### 6-NV-9 — Variante: maria rechaza (guion, paso 7)
**Usuario:** maria, 360 px. **URL:** `/mis-ordenes/1001/cotizacion`
1. **Rechazar**. En el comentario pega 501 letras y mira cuántas quedan. Cámbialo por `Me parece caro.`
2. **Rechazar reparación**. Cierra sesión.

**Esperado:** el comentario no pasa de 500. La confirmación avisa del cargo de $150.00. La barra queda Recibido → Diagnóstico → Rechazado → Devuelto.
**Lo que vi:**

### 6-NV-10 — Variante: devolución con cobro (guion, paso 7)
**Usuario:** ana. **URL:** `/ordenes/1001`
1. Entra como `ana`, abre la orden > **Registrar devolución**. Elige **Tarjeta** > **Registrar devolución**. Abre el ticket. Cierra sesión.

**Esperado:** cobra $150.00, no $1,400.00. Queda «Devuelto sin reparar» y el ticket trae «Entrega», Tarjeta y $150.00.
**Lo que vi:**

### 6-NV-11 — Inicio del administrador (guion, paso 8)
**Usuario:** roberto. **URL:** `/inicio`
1. Entra como `roberto`. Cambia **Periodo de consulta** por cada opción.
2. Pulsa la tarjeta **Cotizaciones sin respuesta** y vuelve.
3. Anota cómo salen las fechas bajo las dos gráficas por día (re-prueba F6-14). Pulsa **Ver como tabla** en las dos.

**Esperado:** 5 tarjetas, 3 gráficas y actividad reciente con las órdenes 1045, 1046 y 1001. La tarjeta abre Órdenes filtrada por «Esperando aprobación». No aparece «La respuesta del backend está incompleta». Las fechas de las gráficas y de sus tablas salen como día/mes/año: 14/12/2026.
**Lo que vi:**

### 6-NV-12 — Excel y PDF de los cuatro reportes (guion, paso 8)
**Usuario:** roberto. **URL:** `/reportes`
1. En cada pestaña (Órdenes por técnico, Tiempo promedio, Ingresos, Fallas frecuentes) pulsa **Descargar Excel** y **Descargar PDF**.
2. Abre los 8 archivos y compara un número de cada uno con la tabla de la pantalla.

**Esperado:** 8 archivos con nombre `tecnofix-<reporte>-<periodo>` (por ejemplo `tecnofix-ingresos-2026-12.xlsx`), que abren sin error, con acentos correctos y los mismos números y fechas que la pantalla.
**Lo que vi (di cuáles abriste):**

### 6-NV-13 — Ambas bitácoras (guion, paso 8)
**Usuario:** roberto. **URL:** `/bitacora` y `/auditoria`
1. En **Bitácora de órdenes** escribe Folio `1046` > **Aplicar filtros**. Pulsa el folio de una fila y vuelve.
2. Abre **Bitácora de seguridad**. En una fila «Precio cambiado» pulsa **Ver detalle**. Cierra sesión.

**Esperado:** 6 movimientos de la 1046, del más nuevo al más viejo, con quién los hizo. En seguridad, los inicios de sesión de hoy y 9 «Reporte exportado» (tus 8 descargas y 1 de ejemplo). El detalle muestra Antes y Después.
**Lo que vi:**

**Recuperación de contraseña, sin sesión**

### 6-NV-59 — Recuperar contraseña con Mailpit
**Usuario:** sin sesión. **URL:** `/recuperar`
1. Escribe `malo` y envía. Luego `ricardo.campos@example.com` > **Enviar enlace**.
2. En `http://localhost:8025` abre el correo y su enlace.
3. Prueba, una por una: `abc1234`; `12345678`; dos contraseñas distintas; `ricardo.campos`.
4. Pon una contraseña válida tuya dos veces > **Guardar contraseña**. Entra como `ricardo.campos` con ella y cierra sesión.

**Esperado:** `malo` no se envía. «Si el correo está registrado, te enviamos un enlace.» El correo llega con un enlace a `localhost:5173`. Cada contraseña mala da un mensaje en su campo («Las contraseñas no coinciden.» para las distintas). La válida lleva a «Listo» y permite entrar.
**Lo que vi:**

### 6-NV-60 — Enlace ya usado
**URL:** el mismo enlace del correo
1. Ábrelo otra vez, escribe otra contraseña válida y guarda. Pulsa **Pedir un enlace nuevo**.

**Esperado:** el formulario abre, pero al guardar dice «El enlace ya no sirve». El botón lleva a `/recuperar`. La contraseña de 6-NV-59 sigue funcionando.
**Lo que vi:**

> **Fin del bloque A.** Si no puedes seguir, pega ya los resultados con el formato del final.

---

## 3. Bloque B1 — Re-pruebas

Estos casos comprueban correcciones. La de F6-14 ya se hizo en 6-NV-11; las de F6-16 a F6-19 van en los bloques B2 y B3.

**Entra como `roberto`**

### 6-NV-24 — Re-prueba F6-12 y F6-13: detalle de equipo y de cliente
**URL:** `/equipos` y `/clientes`
1. En Equipos busca `Galaxy A14` > **Ver**. Lee los datos y «Historial de órdenes». Pulsa el nombre del cliente.
2. En el detalle del cliente lee «Equipos del cliente» y «Historial de órdenes».
3. En Equipos busca `A78` > **Ver** y mira la columna Técnico.
4. En Usuarios busca `luis@tecnofix.mx` > **Ver**. Luego busca `maria@example.com` > **Ver**.

**Esperado:** 1: Cliente «José Luis García Torres» con enlace, «Celular» y la orden #1002 con su estado, «Luis Pérez Gómez» y fecha de recibida. 2: dos equipos (Celular Samsung Galaxy A14 y Tablet Samsung Galaxy Tab A8) y dos órdenes (#1002 y #1004). 3: la #1007 dice «Sin asignar». 4: los roles y la especialidad con nombre legible, y «Cliente ligado» con el nombre de María. En ningún lado sale «[object Object]».
**Lo que vi:**

### 6-NV-28 — Conflicto: eliminar cliente con equipos (re-prueba F6-03)
**URL:** `/clientes`
1. Abre F12 > Red. Busca `Juan Carlos` > **Eliminar** > **Eliminar cliente**.
2. Cierra el diálogo, pon **360 px** y repite.

**Esperado:** dentro del diálogo, sin cerrarlo: «No se puede eliminar el cliente porque tiene equipos registrados. Elimina primero sus equipos.». En Red, después del 409 hay otro GET a `/api/clientes/`. A 360 px también se lee completo.
**Lo que vi:**

### 6-NV-29 — Conflicto: eliminar equipo con órdenes (re-prueba F6-03)
**URL:** `/equipos`
1. Busca `Galaxy A14` > **Eliminar** > **Eliminar equipo**.

**Esperado:** dentro del diálogo: «No se puede eliminar el equipo porque tiene órdenes registradas. Su historial se conserva.». El equipo sigue en la lista.
**Lo que vi:**

### 6-NV-30 — Conflicto: cambiar el cliente de un equipo con órdenes (re-prueba F6-03)
**URL:** `/equipos`, en dos pestañas
1. Pestaña A: busca `Galaxy A14` > **Editar**. Déjalo abierto.
2. Pestaña B: mismo equipo > **Editar** > Color `Rojo` > **Guardar cambios**.
3. Pestaña A: en **Cliente** quita a José Luis, escribe `Pineda` y elige **Óscar Pineda Salazar**. Cambia Modelo a `Otro` > **Guardar cambios**. Repite solo el paso 3 a **360 px**.

**Esperado:** en A, dentro del formulario abierto: «No se puede cambiar el cliente de este equipo porque tiene órdenes registradas. Para el otro cliente, da de alta un equipo nuevo.». El formulario pasa a mostrar **lo guardado en el servidor**, no lo que escribiste: el buscador de Cliente vuelve a José Luis García Torres, Modelo Galaxy A14 y Color Rojo. El listado se recarga. A 360 px el mensaje también se ve.
**Lo que vi:**

### 6-NV-31 — Conflicto: cambiar mi propio rol
**URL:** `/usuarios`
1. Busca `roberto` y mira los botones de la fila. **Editar** > Rol **Recepcionista** > **Guardar cambios**. Cancela y recarga.

**Esperado:** no hay «Desactivar» en su fila. Dentro del formulario: «No puedes cambiar tu propio rol. Pide a otro administrador que lo haga.», y Rol vuelve a Administrador, que es lo guardado.
**Lo que vi:**

### 6-NV-33 — Re-prueba F6-04 y F6-15: mensaje al eliminar equipo
**URL:** `/equipos`
1. **Crear equipo**: en **Cliente** escribe `Pineda` y elige **Óscar Pineda Salazar**; Tablet, `Prueba`, `Borrar`, serie `QA6BORRAR`.
2. Elimínalo.

**Esperado:** el buscador encuentra al cliente. «Equipo eliminado correctamente.», no «Cliente eliminado…».
**Lo que vi:**

### 6-NV-16 — Re-prueba F6-02 y F6-10: filtro de estado
**URL:** `/bitacora`
1. Abre la lista **Estado nuevo** y lee las opciones. Elige el de devuelto > **Aplicar filtros**.

**Esperado:** opciones con nombre legible («En diagnóstico», no `diagnostico`). 7 resultados, todos terminan en «Devuelto sin reparar». Antes salían todos los movimientos.
**Lo que vi:**

### 6-NV-20 — Re-prueba F6-06 y F6-08: fallas frecuentes
**URL:** `/reportes?reporte=fallas-frecuentes`
1. Pon Desde de hace 90 días > **Aplicar periodo**. Mira los nombres junto a las barras.
2. Pasa el puntero por **varias** barras, también cerca de sus bordes y por la primera y la última. Compara con **Ver como tabla**.

**Esperado:** cada categoría sale una sola vez, con un color por tipo de equipo, y van **de mayor a menor** total de órdenes. El globo nombra la barra que señalas, no otra, y muestra los números de la tabla, no la posición.
**Lo que vi:**

### 6-NV-21 — Re-prueba F6-08: las otras barras horizontales
**URL:** `/reportes?reporte=tiempo-promedio` y `/inicio`
1. En las dos gráficas de tiempo promedio pasa el puntero por cada barra y compara con **Ver como tabla**.
2. Haz lo mismo en «Órdenes por estado» del inicio, con **Ver como tabla**.

**Esperado:** el globo nombra la barra señalada y su valor coincide con la tabla (días u órdenes).
**Lo que vi:**

### 6-NV-22 — Re-prueba F6-09 y F6-10: colores y etiquetas
**URL:** `/reportes?reporte=ingresos`
1. Pon Desde de hace 90 días > **Aplicar periodo**. Mira los colores de la gráfica y la tabla por método de pago.
2. Mira la columna de tipo de equipo en Tiempo promedio y en Fallas frecuentes.

**Esperado:** «Diagnósticos» en ámbar y «Reparaciones» en verde. Se lee «Efectivo», «Tarjeta», «Transferencia», «Celular», «Laptop», «Tablet», con mayúscula.
**Lo que vi:**

### 6-NV-18 — Re-prueba F6-11 y filtros de la bitácora de seguridad
**URL:** `/auditoria`
1. Abre la lista **Acción** y elige **Recuperación de contraseña solicitada** > **Aplicar filtros**. Luego **Inicio de sesión fallido** > **Aplicar filtros**. **Limpiar**.
2. Búsqueda `robrto` > **Aplicar filtros**. **Limpiar**.
3. ID de usuario `1`, Desde y Hasta de hoy > **Aplicar filtros**.

**Esperado:** la lista y la tabla dicen «Recuperación de contraseña solicitada», no «Recuperación solicitada», y cada acción trae su ícono. Luego solo fallidos; luego la fila de `robrto`; luego solo lo de Roberto de hoy. Nunca se ve una contraseña.
**Lo que vi:**

### 6-NV-19 — Re-prueba F6-05: mensaje de filtros incorrectos
**URL:** `/bitacora` y `/auditoria`
1. En cada una pon Desde de hoy y Hasta de ayer > **Aplicar filtros**.
2. En `/bitacora`, Folio `abc` > **Aplicar filtros**.

**Esperado:** «Revisa los campos marcados.» y debajo «Hasta: La fecha final no puede ser anterior a la inicial.»; para el folio, «Folio: Introduzca un número.». No sale «No se pudo cargar la información».
**Lo que vi:**

---

## 4. Bloque B2 — Conflictos, permisos y sesión

El orden importa: 6-NV-15 va antes de 6-NV-46, que entrega la 1003.

**Sigue como `roberto`**

### 6-NV-32 — Conflicto: cliente con cuenta activa
**URL:** `/clientes` y `/usuarios`
1. **Crear cliente** `Cuenta Activa Prueba`, teléfono `4185559002`.
2. En Usuarios crea `cuenta.prueba`, correo `cuenta.prueba@example.com`, rol Cliente. En **Cliente ligado** escribe `Cuenta` y elige a ese cliente.
3. En Clientes, elimina a `Cuenta Activa Prueba`.
4. En Usuarios, **Desactivar** `cuenta.prueba`. Vuelve a eliminar el cliente.

**Esperado:** la primera vez: «No se puede eliminar el cliente porque tiene una cuenta activa del portal. Desactiva primero su cuenta del portal.». La segunda: «Cliente eliminado correctamente.»
**Lo que vi:**

### 6-NV-27 — Re-prueba F6-15: cuenta del portal para la cliente nueva
**URL:** `/usuarios`
1. **Crear usuario**: `Rosa Elena`, `Prueba`, usuario `rosa.prueba`, correo `rosa.prueba@example.com`, rol **Cliente**, y una contraseña tuya de prueba.
2. En **Cliente ligado** escribe `Rosa`, elige **Rosa Elena Prueba** y pulsa **Crear usuario**.

**Esperado:** Cliente ligado es un buscador: ofrece opciones conforme escribes, con su teléfono. «Usuario creado correctamente.» En Clientes, Rosa Elena dice «Sí» en Acceso al portal.
**Lo que vi:**

### 6-NV-14 — Menú de roberto
**URL:** `/inicio`
1. Lee el menú completo. Abre `/mis-ordenes/1046/calificar` y luego `/no-existe`.
2. Re-prueba F6-16 y F6-17: en `/no-existe`, `/inicio`, `/reportes` y `/clientes` escribe en la Consola `document.querySelectorAll("main").length`.
3. Abre `/mis-ordenes` y anota qué sale (F6-24, ya anotado).

**Esperado:** Inicio; Nueva orden, Órdenes; Clientes, Equipos; Reportes, Catálogo, Usuarios, Bitácora de órdenes, Bitácora de seguridad. No están «Mi panel» ni «Mis órdenes». La primera dirección dice «No tienes permiso»; la segunda, «No encontramos esta página». La Consola responde 1 en las cuatro.
**Lo que vi:**

### 6-NV-15 — Botones del administrador en las órdenes
**URL:** `/ordenes/1002`, `/ordenes/1003`, `/ordenes/1004`, `/ordenes/1006`, `/ordenes/1010`
1. Anota los botones de cada orden, sin pulsarlos.

**Esperado:** además de «Ver ticket» y «Subir evidencia»: 1002, Iniciar diagnóstico y Editar orden; 1003, Registrar entrega y Editar orden; 1004, Registrar devolución y Editar orden; 1006, ninguno más; 1010 («En diagnóstico»), solo Editar orden, sin «Enviar cotización».
**Lo que vi:**

**Cierra sesión y entra como `ana`**

### 6-NV-46 — Orden cambiada en otra ventana
**URL:** `/ordenes/1003`, en dos pestañas
1. En las dos, pulsa **Registrar entrega** y elige Efectivo, sin confirmar.
2. Confirma en A. Después confirma en B.

**Esperado:** A entrega. B muestra «La orden cambió» con el mensaje del servidor, cierra el diálogo y pasa a «Entregado», ya sin ese botón. En el historial hay una sola entrega.
**Lo que vi:**

### 6-NV-35 — Menú, inicio y rutas ajenas de ana
**URL:** `/inicio`
1. Lee el menú y las tarjetas. Abre `/reportes`, `/usuarios`, `/catalogo`, `/bitacora`, `/auditoria` y `/tecnico`.

**Esperado:** menú con Inicio, Nueva orden, Órdenes, Clientes y Equipos. «Cobrado hoy» no es un enlace y suma al menos $1,550.00. Las seis rutas dicen «No tienes permiso». En Clientes no hay botón «Eliminar».
**Lo que vi:**

### 6-NV-47 — Nada sensible en el navegador
**URL:** `/ordenes`
1. F12 > **Aplicación** > Almacenamiento local, Almacenamiento de sesión y Cookies de `http://localhost:5173`.

**Esperado:** los dos almacenamientos sin datos de TecnoFix. Cookies: `csrftoken` y `sessionid`; `sessionid` con marca en HttpOnly. No copies sus valores.
**Lo que vi:**

### 6-NV-48 — Protección CSRF
**URL:** `/ordenes/1007`
1. En la Consola: `fetch("/api/auth/logout/",{method:"POST"}).then(r=>console.log(r.status))`. Recarga.
2. En Aplicación > Cookies borra solo `csrftoken`. Sin recargar, **Editar orden** > Prioridad **Urgente** > **Guardar cambios**.

**Esperado:** 1 responde 403 y la sesión sigue abierta. 2 guarda; en Red se ve un 403, luego `/api/auth/csrf/` y el segundo intento correcto.
**Lo que vi:**

### 6-NV-49 — Sesión vencida a mitad de uso
**URL:** `/ordenes?estado=revision`
1. Borra la cookie `sessionid`. Sin recargar, pulsa **Urgentes**.
2. Mira la dirección y el aviso. Entra otra vez como `ana`.

**Esperado:** va a `/login?regreso=…` con «Tu sesión terminó. Inicia sesión de nuevo.». Al entrar regresa a Órdenes con los filtros.
**Lo que vi:**

**Cierra sesión y entra como `luis`**

### 6-NV-52 — Menú, panel y rutas ajenas de luis
**URL:** `/`
1. Mira a dónde llega, el menú y las columnas. Pon 360 px y regresa.
2. En Equipos busca `Galaxy A14` > **Ver**.
3. Abre `/inicio`, `/clientes`, `/ordenes/nueva` y `/ordenes/1004`.

**Esperado:** llega a `/tecnico`. Menú: Mi panel y Equipos. Cuatro columnas, urgentes arriba; a 360 px son pestañas. El detalle muestra al cliente sin enlace y la orden #1002. Las tres primeras direcciones dicen «No tienes permiso»; la 1004, de otro técnico, «No encontramos esta orden».
**Lo que vi:**

**Cierra sesión**

### 6-NV-55 — Re-prueba F6-19: menú, rutas ajenas y folio de otro
**Usuario:** maria. **URL:** `/`
1. Entra como `maria`. Abre `/inicio`, `/clientes` y `/reportes`.
2. Abre `/mis-ordenes/1002`, `/mis-ordenes/1002/cotizacion` y `/mis-ordenes/9999`.
3. Abre `/ordenes`, `/ordenes/1046` (es suya), `/ordenes/1046/ticket`, `/ordenes/nueva` y `/tecnico`.

**Esperado:** llega a `/mis-ordenes` y solo ve «Mis órdenes». 1: «No tienes permiso». 2: «No encontramos esta orden» en las tres, con el mismo texto. 3: «No tienes permiso» en las cinco, aunque el folio sea suyo; ella lo consulta en `/mis-ordenes/1046`.
**Lo que vi:**

### 6-NV-58 — La cliente nueva ve su orden
**Usuario:** rosa.prueba. **URL:** `/mis-ordenes`
1. Entra con la cuenta de 6-NV-27. Abre `/mis-ordenes/1046`. Cierra sesión.

**Esperado:** solo ve la #1045. La 1046 dice «No encontramos esta orden».
**Lo que vi:**

---

## 5. Bloque B3 — Bloqueo

Usa una cuenta que no hace falta en ningún otro caso.

**Sin sesión**

### 6-NV-63 — Re-prueba F6-18 y bloqueo con cuenta regresiva
**URL:** `/login`
1. En la Consola escribe `document.querySelectorAll("main").length`.
2. Con usuario `veronica.salas` escribe una contraseña incorrecta **cinco** veces.
3. Espera dos minutos sin recargar.
4. Recarga y prueba con la contraseña de demostración.

**Esperado:** la Consola responde 1. Intentos 1 a 4: «Usuario o contraseña incorrectos.». El **quinto**: «Demasiados intentos. Intenta de nuevo en 15 min.», con el botón deshabilitado. El número baja solo. Tras recargar, ni la contraseña correcta entra.
**Lo que vi:**

**Entra como `roberto`**

### 6-NV-64 — El bloqueo queda en la bitácora
**Usuario:** roberto. **URL:** `/auditoria`
1. Filtra por Búsqueda `veronica.salas`.

**Esperado:** cinco «Inicio de sesión fallido» y una «Cuenta bloqueada», sin contraseñas en **Ver detalle**.
**Lo que vi:**

---

## 6. Bloque B4 — Filtros, evidencias, garantía y formularios

Primero filtros, evidencias y garantía de cada rol; después los límites de la sección 6 del documento.

**Sigue como `roberto`**

### 6-NV-17 — Filtros de la bitácora de órdenes
**URL:** `/bitacora`
1. **Limpiar**. Pon Desde y Hasta de hoy > **Aplicar filtros**.
2. Agrega ID de usuario `3` > **Aplicar filtros**. **Limpiar**. Pasa a la página 2.

**Esperado:** solo movimientos de hoy; después, solo los de Luis. Limpiar regresa todo y la paginación cambia las filas. Si el 3 no es Luis, anótalo.
**Lo que vi:**

### 6-NV-23 — Límites del periodo de reportes (6.20)
**URL:** `/reportes`
1. Hasta anterior a Desde > **Aplicar periodo**.
2. Desde de hace 400 días y Hasta hoy > **Aplicar periodo**.
3. Hasta de mañana, escrito a mano > **Aplicar periodo**.

**Esperado:** mensaje bajo la fecha en los tres casos y el reporte no cambia.
**Lo que vi:**

### 6-NV-25 — Límites de servicio (6.6)
**URL:** `/catalogo`
1. **Crear servicio** y guarda vacío.
2. Nombre `ab`, Celular, refacción `-1`, mano de obra `100000.01`. Guarda.
3. Refacción `10.555`. Guarda.
4. Nombre `Servicio de prueba F6`, refacción `0`, mano de obra `100000`. Guarda.
5. En su fila, **Desactivar** y confirma.

**Esperado:** 1 a 3 marcan cada campo (obligatorio, al menos 3 caracteres, mínimo 0, máximo 100000, 2 decimales). El 4 guarda. El 5 lo deja Inactivo.
**Lo que vi:**

### 6-NV-26 — Límites de usuario (6.7)
**URL:** `/usuarios`
1. **Crear usuario** y guarda vacío.
2. Nombre `A1`, Apellidos `B`, Nombre de usuario `a b`, correo `sin-arroba`, teléfono `12345`, Contraseña inicial `12345678`. Guarda.
3. Cambia **Rol** a Técnico y luego a Cliente.
4. Corrige todo, pero usa el correo `ana@tecnofix.mx`, rol Recepcionista y tu contraseña de prueba. Guarda. Cancela.

**Esperado:** un mensaje por campo; la contraseña no acepta solo números. «Especialidad» solo sale con Técnico y «Cliente ligado» solo con Cliente. El correo repetido se marca con «Ya existe un usuario con ese correo.»
**Lo que vi:**

**Cierra sesión y entra como `ana`**

### 6-NV-44 — Orden de garantía (6.15)
**URL:** `/ordenes/1005`
1. **Orden de garantía**: falla `corta` y envía. Corrige: `La batería se volvió a descargar.`, Batería > **Crear orden de garantía**.
2. Abre la orden nueva con el enlace.
3. En Clientes busca `María López` > **Ver**. En «Historial de órdenes» pasa a la página 2 (re-prueba F6-13).

**Esperado:** primero pide 10 caracteres y categoría. Luego crea la #1047 con insignia de garantía, enlace a la 1005 y sin técnico. Maria tiene ahora 6 órdenes: 5 en la primera página y 1 en la segunda.
**Lo que vi (anota el folio):**

### 6-NV-45 — Garantía vencida
**URL:** `/ordenes/1006`
1. Mira los botones y la sección «Reparación y cobro».

**Esperado:** no hay botón «Orden de garantía» y dice «Sin garantía vigente».
**Lo que vi:**

### 6-NV-42 — Evidencia válida (6.16)
**URL:** `/ordenes/1002`
1. **Subir evidencia** > **Guardar foto** sin elegir nada.
2. Elige tu foto, Momento **Recepción** > **Guardar foto**. Pulsa la miniatura.

**Esperado:** pide foto y momento. Luego vista previa, «Evidencia guardada.» y la foto en Evidencias. Al pulsarla abre completa.
**Lo que vi:**

### 6-NV-43 — Evidencias que no se aceptan
**URL:** `/ordenes/1002`
1. **Subir evidencia**, Momento Entrega. Elige `grande.jpg`.
2. Arrastra `texto.txt` al recuadro (o elige «Todos los archivos»).
3. Elige `falsa.jpg` > **Guardar foto**. Cancela.

**Esperado:** «La foto pesa más de 5 MB. Elige una más ligera.»; «Solo se aceptan fotos JPG o PNG.»; y para la falsa, el servidor responde «Sube una foto JPG o PNG.» en el campo. No se agrega ninguna.
**Lo que vi:**

### 6-NV-41 — Búsqueda y filtros de órdenes (6.19)
**URL:** `/ordenes`
1. Escribe `1004` y Enter. Vuelve.
2. Pulsa **Esperando aprobación** y recarga. Apágalo. Pulsa **Urgentes** y luego **Fecha vencida**.
3. **Más filtros**: estados Recibido y Rechazado, técnico Luis > **Aplicar filtros**. Luego Recibidas hasta anterior a Recibidas desde. **Limpiar filtros**.
4. Ordena por Folio.

**Esperado:** Enter abre la 1004. El filtro sigue tras recargar. Los resultados cumplen el filtro y las fechas al revés se rechazan.
**Lo que vi:**

### 6-NV-37 — Límites de cliente (6.4)
**URL:** `/clientes`
1. **Crear cliente** y guarda vacío.
2. Nombre `A1`, teléfono `418 555 90`, correo `malo`. Guarda.
3. Nombre `Límite Prueba`, teléfono `418-555-9003`, correo `maria@example.com`; pega 251 letras en Dirección. Guarda.
4. Borra el correo y guarda.
5. **Editar** a Límite Prueba: Dirección `Calle 5`, correo `maria@example.com` > **Guardar cambios**. Cancela.

**Esperado:** mensajes en cada campo; «Escribe un teléfono de 10 dígitos.». Dirección no pasa de 250. El correo repetido dice «Ya existe un cliente con ese correo.». Sin correo sí guarda. Al editar, el error del correo conserva lo que escribiste (solo un conflicto lo reemplaza).
**Lo que vi:**

### 6-NV-38 — Límites de equipo (6.5)
**URL:** `/equipos`
1. **Crear equipo** y guarda vacío.
2. En **Cliente** escribe `Límite` y elige **Límite Prueba**; Laptop, Marca `A`, Modelo `X`, serie `ab_`. Guarda.
3. Quita el cliente, escribe `María López` y elígela; Marca `AB`, serie `qa6maria01`. Guarda.
4. Vuelve a elegir a Límite Prueba con la misma serie. Guarda.

**Esperado:** marca con mínimo 2; serie con mínimo 4. Con maria: «Este cliente ya tiene un equipo con ese número de serie.». Con el otro cliente sí guarda.
**Lo que vi:**

### 6-NV-39 — Límites de nueva orden (6.8)
**URL:** `/ordenes/nueva`
1. **Registrar orden** sin llenar nada.
2. Falla de 9 letras. Luego pega 501 letras. Fecha de ayer, escrita a mano. En Otros accesorios pega 201 letras.
3. **Cancelar**, sin registrar.

**Esperado:** marca cliente, equipo, falla, categoría y fecha, y el cursor va al primer error. Pide 10 caracteres, corta en 500 y en 200, y rechaza la fecha. Prioridad empieza en Normal.
**Lo que vi:**

### 6-NV-40 — Editar orden (6.9)
**URL:** `/ordenes/1007`
1. **Editar orden**: pon fecha de ayer y guarda. Corrige a mañana, Prioridad **Normal**, técnico Luis. **Guardar cambios**.

**Esperado:** rechaza la fecha pasada. Después «Orden actualizada.», con Normal y Luis.
**Lo que vi:**

**Cierra sesión y entra como `luis`**

### 6-NV-53 — Límites del técnico (6.10, 6.11 y 6.12)
**URL:** `/ordenes/1002`
1. **Iniciar diagnóstico**: en Comentario pega 501 letras, déjalo corto y confirma.
2. **Enviar cotización**: diagnóstico de 9 letras, Refacción `10.555`, Mano de obra `100000.01`, Cargo vacío. Envía y luego cancela.
3. **Marcar sin reparación**: motivo `corto`. Corrige: `La placa está dañada y no hay refacción.` Confirma.

**Esperado:** corta en 500. La cotización marca los cuatro campos. El motivo pide 10 caracteres; después queda «Rechazado».
**Lo que vi:**

### 6-NV-54 — Límites al terminar (6.13)
**URL:** `/ordenes/1015`
1. **Terminar reparación**: notas `corto`, Costo final `100000.01`. Envía. Cancela.

**Esperado:** marca los dos campos y la orden sigue «En reparación».
**Lo que vi:**

**Cierra sesión. Sin sesión**

### 6-NV-61 — Correo que no existe y enlace alterado
**URL:** `/recuperar`
1. Pide el enlace para `nadie@example.com` y mira Mailpit.
2. Pide otro para `ricardo.campos@example.com`. Abre el enlace cambiando su última letra y guarda una contraseña.

**Esperado:** el mismo mensaje que con un correo real y ningún correo nuevo para `nadie`. El enlace alterado dice «El enlace ya no sirve».
**Lo que vi:**

### 6-NV-62 — Límites de inicio de sesión (6.1)
**URL:** `/login`
1. **Iniciar sesión** vacío. Luego usuario `ab` y cualquier contraseña.
2. Entra como `ANA@TECNOFIX.MX` con la contraseña de demostración. Cierra sesión.

**Esperado:** 1 marca los campos sin enviar nada. 2 entra: acepta correo y mayúsculas.
**Lo que vi:**

---

## 7. Bloque B5 — Lighthouse

Cierra otras pestañas antes de medir.

**Entra como `roberto`**

### 6-NV-34 — Lighthouse del inicio (D1)
**URL:** `/inicio`
1. F12 > **Lighthouse**. Modo Navegación, Escritorio, solo **Accesibilidad**. En los ajustes quita «Borrar almacenamiento». Analiza.

**Esperado:** 95 o más. En el paso 5 se anotó 94. Si sale menos de 95, copia los avisos: queda como defecto bajo y se mide otra vez en la QA final del paso 7.
**Lo que vi (puntaje):**

**Cierra sesión y entra como `ana`**

### 6-NV-36 — Lighthouse de F1 y F3
**URL:** `/ordenes/nueva` y `/ordenes/1002`
1. Repite el análisis de 6-NV-34 en cada una.

**Esperado:** 95 o más en las dos.
**Lo que vi (F1 / F3):**

**Cierra sesión y entra como `maria`**

### 6-NV-57 — Lighthouse de F7 y P1
**Usuario:** maria. **URL:** `/mis-ordenes/1046` y `/login`
1. Con los mismos ajustes de 6-NV-34, analiza F7 en modo **Móvil**. Cierra sesión y analiza `/login`.

**Esperado:** 95 o más en las dos.
**Lo que vi (F7 / P1):**

---

## 8. Bloque B6 — Diseño adaptable y teclado

Usa los anchos exactos de cada caso.

**Entra como `maria`**

### 6-NV-56 — Portal en tres anchos
**Usuario:** maria. **URL:** `/mis-ordenes`, `/mis-ordenes/1046`, `/mis-ordenes/1001/cotizacion`, `/mis-ordenes/1005/calificar`
1. Recórrelas a **360**, **820** y **1280** px. En 360, gira a horizontal y regresa. No envíes nada.

**Esperado:** nada cortado ni desplazamiento lateral. A 360 px arriba están el nombre y «Cerrar sesión», y las estrellas se tocan con facilidad. La 1001 ya no tiene botones de aprobar ni rechazar.
**Lo que vi (por ancho):**

**Cierra sesión y entra como `ana`**

### 6-NV-50 — Pantallas del personal en tres anchos
**URL:** `/inicio`, `/ordenes`, `/ordenes/nueva`, `/ordenes/1046`, `/clientes`
1. Recorre las cinco a **360**, **820** y **1280** px. En 360 usa **Menú**. En 820 gira la pantalla.

**Esperado:** sin desplazamiento lateral de toda la página ni texto cortado o encimado. En 360, listas en tarjetas. Un solo «Cerrar sesión» a la vista y todos los botones alcanzables.
**Lo que vi (por ancho):**

### 6-NV-51 — Solo con teclado
**URL:** `/ordenes/nueva`
1. Sin ratón: con Tab llega a Cliente, escribe `maria`, elige con flechas y Enter. Abre **Nuevo equipo** y ciérralo con Escape.

**Esperado:** siempre se ve dónde está el foco. Dentro del diálogo no se escapa, y al cerrar vuelve a «Nuevo equipo».
**Lo que vi:**

---

## 9. Al terminar

Detén el frontend con Ctrl+C para liberar el puerto 5173. La base queda con datos de prueba y dos contraseñas cambiadas; para volver al inicio, corre otra vez `preparar_demo`, con la misma advertencia.

## 10. Formato para pegar los resultados

Una línea por caso: número, `bien`, `mal` o `no pude`, y lo que viste. Si fue `mal`, agrega ancho y captura.

```
Fecha y versión de Chrome:
Última línea de preparar_demo:
Folios creados: cliente nuevo ____ / maria ____ / garantía ____
Lighthouse: P1 __ F1 __ F3 __ F7 __ D1 __

Bloque A terminado: sí / no     Bloque B: llegué hasta 6-NV-__

6-NV-1  | bien | abrió el ticket #1045, serie QA6NUEVO01
6-NV-2  | mal  | salió en dos hojas; captura 6-NV-2.png
6-NV-3  | no pude | motivo
```

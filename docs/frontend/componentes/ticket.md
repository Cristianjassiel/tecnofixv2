# Ticket imprimible (piezas y estilos de impresión)

**Para qué sirve:** las piezas con las que Flujo de órdenes arma F4 y los estilos de papel de 2.7.
**Cuándo se usa:** solo en F4 (`/ordenes/:folio/ticket`).

## Piezas

| Componente | Propiedades | Qué hace |
|---|---|---|
| `HojaTicket` | `children` | En pantalla parece una hoja; en papel ocupa la página |
| `EncabezadoTicket` | `folio`, `fechaRecepcion` (ya formateada), `datosTaller` (por defecto `DATOS_DEL_TALLER`), `children` | Marca y datos del taller a la izquierda; «Orden de servicio» y el folio grande a la derecha |
| `DatosTallerTicket` | `datos` (por defecto `DATOS_DEL_TALLER`, sección 1.5: `{ nombre, direccion, telefono, correo, horario }`; `ciudad` y `estado` sueltos, opcionales) | Bloque «Datos del taller»: nombre, dirección (ya incluye ciudad y estado), teléfono y horario; el correo no se muestra. Los valores vienen de `src/composicion/configuracion.js` (del arquitecto) y no se copian; el teléfono se formatea con `formatearTelefono` («Teléfono: 418 182 0000») |
| `SeccionTicket` | `titulo`, `children` | Sección que no se parte entre hojas |
| `DatosTicket` | `datos: [{ etiqueta, valor }]` | Pares dato y valor |
| `FirmaTicket` | `etiquetas` (por defecto «Firma del cliente», «Recibió (TecnoFix)») | Espacio de 2.5 cm con línea para cada firma |

**Variantes:** con o sin sección «Entrega» (la agrega la pantalla si la orden está entregada o devuelta).
**Tamaños:** carta.

## Impresión (`styles/impresion.css`)

- `@page { size: letter; margin: 1.5cm; }`.
- **Se oculta:** `no-imprimir`, `nav`, `aside`, botones, diálogos, la barra de herramientas y las notificaciones.
- **Blanco y negro:** sin fondos ni sombras, con bordes negros.
- **Montserrat:** 11 pt el cuerpo y 10 pt las etiquetas y los datos del taller.
- **Folio:** 28 pt.
- **Insignias:** pasan a contorno negro, con ícono y etiqueta.
- **Pantalla:** `solo-imprimir` se oculta.

## Estados

- **En pantalla:** hoja con borde.
- **En papel:** sin borde, a toda la página.
- Hover, foco, deshabilitado, cargando y error no aplican (la pantalla muestra los suyos antes de dibujar el ticket).

## Accesibilidad

- `article` con encabezado.
- `address` para los datos del taller.
- Títulos de sección como `h2`.

## Responsivo

- En pantalla, los pares dato y valor van en una columna en pequeño y en dos desde mediano.
- En papel, siempre en dos columnas.

## Verificación

El ticket de la galería, impreso a PDF desde Edge en modo headless, ocupa **una hoja carta** (612 × 792 pt), en blanco y negro, con las dos firmas.

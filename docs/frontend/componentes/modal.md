# Modal

**Para qué sirve:** abrir una tarea corta encima de la pantalla sin perder el contexto.
**Cuándo se usa:**
- Las acciones de la orden M1–M9 (desde F3).
- «Nuevo cliente» y «Nuevo equipo» en F1.
- «Ver detalle» de la bitácora de seguridad.

## Propiedades

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `abierto` | booleano | — | Controlado |
| `alCerrar` | función | — | Escape, botón «Cerrar» y fondo (si se permite) |
| `titulo` | texto | — | Encabezado; da nombre al diálogo |
| `descripcion` | texto | — | Bajo el título |
| `pie` | nodo | — | Botones; el principal al final |
| `tamano` | `sm` · `md` · `lg` | `md` | Ancho máximo desde mediano: 448, 512 o 672 px |
| `cerrarConFondo` | booleano | `false` | Si un clic fuera lo cierra (no conviene en formularios) |
| `ocupado` | booleano | `false` | Mientras se envía: no se puede cerrar |

**Variantes:** con o sin pie. **Tamaños:** `sm`, `md` y `lg`.

## Estados

| Estado | Comportamiento |
|---|---|
| Abriendo | Aparece subiendo y el fondo se oscurece (250 ms; nada con reducir movimiento) |
| Abierto | El resto de la página queda inerte |
| Ocupado | «Cerrar» deshabilitado y Escape ignorado |
| Error | Lo muestra el formulario de adentro |
| Hover, foco, deshabilitado y cargando | Los de los botones y campos de adentro |

## Accesibilidad

- Usa `<dialog>` nativo con `showModal()`: el foco no sale del modal.
- El título se liga con `aria-labelledby` y la descripción con `aria-describedby`.
- Al abrir, el foco va al elemento con `data-enfoque-inicial` o al primer campo.
- Al cerrar, el foco vuelve al botón que lo abrió.
- Escape cierra.
- La página de atrás no se desplaza mientras el modal está abierto.

## Responsivo

- En pequeño ocupa el ancho menos 12 px por lado, con alto máximo de la pantalla.
- El cuerpo se desplaza y los botones se apilan a todo el ancho.
- Desde mediano tiene ancho máximo y los botones van en fila a la derecha.

**Impresión:** no se imprime.

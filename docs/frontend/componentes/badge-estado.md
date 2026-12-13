# BadgeEstado

**Para qué sirve:** mostrar el estado de una orden (2.3), la información más vista del sistema.
**Cuándo se usa:**
- **Siempre que aparece un estado:** F2, F3, F5, F6, D1 (actividad reciente), D3 (anterior → nuevo) y la línea de tiempo.
- **Nunca** se pinta un estado con otro componente.

## Propiedades

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `estado` | valor de la API | — | `recibido`, `diagnostico`, `revision`, `arreglando`, `terminado`, `entregado`, `rechazado`, `devuelto` |
| `tamano` | `sm` · `md` | `sm` | `md` en el encabezado de F3 y en F7 |

## Variantes: los ocho estados

| Valor | Etiqueta | Color | Ícono | Contraste |
|---|---|---|---|---|
| `recibido` | Recibido | sky | `move_to_inbox` | 6.59 |
| `diagnostico` | En diagnóstico | amber | `troubleshoot` | 6.37 |
| `revision` | Esperando aprobación | violet | `request_quote` | 7.57 |
| `arreglando` | En reparación | indigo | `build` | 8.06 |
| `terminado` | Listo para entregar | emerald | `task_alt` | 6.78 |
| `entregado` | Entregado | slate | `handshake` | 13.35 |
| `rechazado` | Rechazado | red | `cancel` | 6.80 |
| `devuelto` | Devuelto sin reparar | orange | `assignment_return` | 6.38 |

- Los textos salen de `etiquetaEstadoOrden` (formatos.js).
- Un valor desconocido se muestra neutral con el valor tal cual.
- El color es el de la tabla 2.3: entregado usa slate (tranquilo, ya no requiere acción) y devuelto, orange.

**Tamaños:** `sm` y `md`.

## Estilos por estado (`taller/estadosOrden.js`)

Para los componentes que necesitan el color o el ícono de un estado sin pintar una insignia (la línea de tiempo, la barra de seguimiento, las columnas del tablero):

| Exportación | Qué es |
|---|---|
| `ESTILOS_ESTADO_ORDEN` | Objeto congelado: por cada valor, `{ icono, insignia, marca }`. `insignia` son las clases de fondo y texto; `marca` agrega el borde del mismo tono |
| `estiloEstadoOrden(estado)` | Devuelve el estilo del estado o, si el valor es desconocido, el respaldo neutral con el ícono `info` |

- Las clases van escritas completas para que Tailwind las encuentre; salen de los tokens `estado-*-texto` y `estado-*-fondo`.
- Nunca se usan para pintar solo un color: junto al estilo siempre va la etiqueta de `etiquetaEstadoOrden`.

## Estados

Solo normal: no es interactiva (hover, foco, deshabilitado, cargando y error no aplican).

## Accesibilidad

- Color, ícono y etiqueta: se distinguen también en blanco y negro y para personas con daltonismo.
- El ícono es decorativo.

## Responsivo

No se parte ni se estira.

**Impresión:** contorno negro con ícono y etiqueta.

# Boton

**Para qué sirve:** ejecutar una acción o navegar con el aspecto de botón.
**Cuándo se usa:**
- **Primario:** la acción principal de la pantalla o del modal; solo uno por vista.
- **Secundario:** contorno, para las acciones alternas («Cancelar», «Rechazar» en F8).
- **Peligro:** acciones destructivas, siempre con ConfirmarAccion.
- **Fantasma:** acciones de poco peso, en filas de tabla y en barras.

El texto dice la acción: «Registrar entrega», «Enviar cotización», nunca «Aceptar».

## Propiedades

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `variante` | `primario` · `secundario` · `peligro` · `fantasma` | `primario` | Estilo |
| `tamano` | `sm` · `md` · `lg` | `md` | 32 px, alto de control (40 o 44 px) y 48 px |
| `icono` / `iconoFinal` | texto | — | Ícono antes o después del texto |
| `cargando` | booleano | `false` | Muestra los puntos, deshabilita y pone `aria-busy` |
| `textoCargando` | texto | — | Texto mientras carga («Guardando…») |
| `soloIcono` + `etiqueta` | booleano + texto | — | Botón cuadrado; `etiqueta` es obligatoria (aria-label y título) |
| `anchoAutomatico` | booleano | `false` | No ocupa todo el ancho en pequeño |
| `como` | componente | `"button"` | Dibuja otro elemento, por ejemplo el `Link` del router |
| `type` | texto | `"button"` | `"submit"` para enviar formularios |
| resto | — | — | Se pasan al elemento (`onClick`, `to`, `disabled`…) |

También se exporta `clasesBoton({ variante, tamano, soloIcono, anchoAutomatico })`.

**Variantes:** primario, secundario, peligro y fantasma.
**Tamaños:** `sm`, `md` y `lg`.

## Estados

| Estado | Cómo se ve |
|---|---|
| Normal | Según la variante |
| Hover | Primario y peligro se oscurecen (800); secundario y fantasma toman `primario-suave` |
| Foco | Anillo `foco` de 2 px con separación blanca |
| Deshabilitado | Fondo `neutral-suave`, texto `texto-deshabilitado`, cursor no permitido |
| Cargando | Tres puntos en lugar del ícono, `textoCargando` si se da, deshabilitado y `aria-busy="true"` |
| Error | No aplica (el error se muestra en el formulario o en una notificación) |

## Accesibilidad

- Es un `<button>` real con `type="button"` por defecto, para no enviar formularios por accidente.
- Con `soloIcono`, la `etiqueta` es su nombre accesible.
- Con `como` (enlace), «deshabilitado» se marca con `aria-disabled`: quien lo usa debe evitar la navegación.

## Responsivo

- En pequeño ocupa todo el ancho (`w-full md:w-auto`), salvo con `anchoAutomatico` o `soloIcono`.
- El alto sigue la densidad: 44 px en pantallas táctiles y en el portal, 40 px desde 1024 px para el personal.

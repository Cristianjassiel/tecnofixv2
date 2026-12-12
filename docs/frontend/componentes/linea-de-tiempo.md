# LineaDeTiempo

**Para qué sirve:** mostrar el historial de la orden (bitácora de estados).
**Cuándo se usa:**
- **F3:** sección «Historial», variante `personal`.
- **F7:** historial en lenguaje sencillo, variante `cliente`.

## Propiedades

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `eventos` | `EventoHistorial[]` del contrato | `[]` | `{ id, estadoAnterior, estadoNuevo, usuario: { id, nombre }, fecha, comentario }` |
| `variante` | `personal` · `cliente` | `personal` | El cliente no ve nombres del personal ni el estado anterior |
| `textoCliente(evento)` | función | — | Frase para el cliente («Tu equipo está en reparación»); sin ella se muestra el BadgeEstado |
| `ahora` | fecha | ahora | Para pruebas del tiempo relativo |

Los eventos se pintan en el orden recibido: la pantalla decide si el más reciente va arriba.

**Variantes:** personal y cliente. **Tamaños:** uno.

## Estados

| Estado | Cómo se ve |
|---|---|
| Con eventos | Punto con el ícono y el color del estado, BadgeEstado, «desde …», tiempo relativo, usuario y comentario |
| Vacío | EstadoVacio «Sin movimientos» |
| Cargando y error | La pantalla muestra Esqueleto o EstadoError |
| Hover, foco y deshabilitado | No aplica (no es interactiva) |

## Accesibilidad

- Lista ordenada (`<ol>`).
- `<time datetime>` con la fecha completa en el título y para lectores de pantalla.
- El punto de color es decorativo: el estado va en texto.

## Responsivo

- Una columna en todos los tamaños.
- Los comentarios respetan los saltos de línea.

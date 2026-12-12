# FiltroChip y GrupoChips

**Para qué sirve:** activar y desactivar filtros rápidos con un toque.
**Cuándo se usa:** F2: «Listas para entregar», «Esperando aprobación», «Urgentes» y «Fecha vencida».

## Propiedades

**FiltroChip**

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `activo` | booleano | `false` | — |
| `alCambiar(nuevoValor)` | función | — | — |
| `icono` | texto | `filter_list` | Ícono cuando está inactivo |
| `children` | texto | — | Nombre del filtro |

**GrupoChips**

| Propiedad | Tipo | Descripción |
|---|---|---|
| `etiqueta` | texto | Nombre del grupo («Filtros rápidos») |

**Variantes:** activo e inactivo. **Tamaños:** uno (36 px de alto).

## Estados

| Estado | Cómo se ve |
|---|---|
| Inactivo | Borde `borde-fuerte`, ícono de filtro |
| Activo | Fondo `primario-suave`, borde `primario` e ícono de palomita (no solo color) |
| Hover | Borde y texto `primario` |
| Foco | Anillo `foco` |
| Deshabilitado, cargando y error | No aplica |

## Accesibilidad

- `<button aria-pressed>`: el lector dice «presionado» o «no presionado».
- El grupo tiene `role="group"` con nombre.

## Responsivo

- En pequeño, la fila se desplaza de lado.
- Desde mediano, los chips bajan a otra línea si no caben.

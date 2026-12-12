# BotonFlotante

**Para qué sirve:** tener a mano la acción principal de un listado en el celular.
**Cuándo se usa:** «Nuevo cliente», «Nuevo equipo» o «Nueva orden» en los listados, solo en pantallas pequeñas.

## Propiedades

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `etiqueta` | texto | — | Obligatoria |
| `icono` | texto | `add` | — |
| `mostrarTexto` | booleano | `true` | Con `false` queda redondo, solo con el ícono (la etiqueta pasa a `aria-label`) |
| `como` | componente | `"button"` | `Link` del router para navegar |

**Variantes:** extendido (con texto) o solo ícono.
**Tamaños:** uno, al menos 56 px.

## Estados

| Estado | Cómo se ve |
|---|---|
| Normal | `primario` con sombra grande, abajo a la derecha |
| Hover | `primario-hover` |
| Foco | Anillo `foco` |
| Aparece | Sube con desvanecimiento |
| Deshabilitado, cargando y error | No aplica: si la acción no está permitida, no se dibuja |

## Accesibilidad

- Nombre visible o `aria-label`.
- Va al final del orden de Tab; la pantalla debe tener también la acción en su encabezado.

## Responsivo

- Solo se ve en pequeño (`md:hidden`); desde mediano la pantalla muestra su Boton normal.
- La pantalla deja espacio abajo (por ejemplo `pb-24`) para que no tape la última fila.

**Impresión:** no se imprime.

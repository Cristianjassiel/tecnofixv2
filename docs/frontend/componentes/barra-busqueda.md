# BarraBusqueda

**Para qué sirve:** buscar en un listado mientras se escribe, sin pedir a la API en cada tecla.
**Cuándo se usa:** C1, C4, C7, C9, F2 y D4 (búsqueda).

## Propiedades

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `etiqueta` | texto | «Buscar» | Nombre del campo (oculto salvo `etiquetaVisible`) |
| `placeholder` | texto | — | «Folio, cliente o número de serie» |
| `valorInicial` | texto | `""` | Lo que viene en la URL |
| `retraso` | ms | `300` | Espera tras la última tecla |
| `maxLength` | número | `100` | 6.19 |
| `alBuscar(texto)` | función | — | Con el texto ya recortado; no se repite si no cambió |
| `alPresionarEnter(texto)` | función | — | Atajo de F2: un folio exacto abre la orden |

Para reiniciar el valor desde fuera, cambia la `key` del componente.

**Variantes:** con etiqueta visible u oculta. **Tamaños:** alto de control.

## Estados

| Estado | Cómo se ve |
|---|---|
| Normal | Lupa a la izquierda |
| Con texto | Botón «Limpiar búsqueda» a la derecha |
| Foco | Anillo `foco` |
| Hover | Borde `texto` |
| Cargando | La tabla muestra su estado |
| Deshabilitado y error | No aplica |

## Accesibilidad

- `role="search"` con `label`.
- El botón de limpiar tiene nombre.
- Enter busca de inmediato.

## Responsivo

A todo el ancho de su contenedor.

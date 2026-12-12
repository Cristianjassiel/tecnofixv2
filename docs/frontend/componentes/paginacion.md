# Paginacion

**Para qué sirve:** moverse entre páginas de un listado.
**Cuándo se usa:** debajo de toda Tabla con datos paginados por la API.

## Propiedades

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `total` | número | `0` | `total` de la respuesta |
| `pagina` | número | `1` | `pagina` de la respuesta |
| `porPagina` | número | `20` | `porPagina` de la respuesta |
| `alCambiar(pagina)` | función | — | La pantalla pide la página (y la guarda en la URL) |

Si todo cabe en una página, no se muestra.

**Variantes:** ninguna. **Tamaños:** botones del alto de control.

## Estados

| Estado | Cómo se ve |
|---|---|
| Normal | «Anterior», números y «Siguiente» |
| Hover | Fondo `neutral-suave` |
| Página actual | Fondo `primario` con texto blanco y `aria-current="page"` |
| Foco | Anillo `foco` |
| Deshabilitado | «Anterior» en la primera y «Siguiente» en la última, en gris |
| Cargando y error | No aplica (la tabla muestra su estado) |

## Accesibilidad

- `nav` con nombre «Paginación».
- Cada número tiene el nombre «Página N».
- Los puntos suspensivos se ocultan a los lectores de pantalla.

## Responsivo

- En pequeño: «Anterior», «Página 2 de 7» y «Siguiente».
- Desde mediano: también los números (primera, última y vecinas de la actual), con el texto «Mostrando 21–40 de 132» a la izquierda.

# Tabla

**Para qué sirve:** mostrar un listado con columnas, orden y acciones por fila.
**Cuándo se usa:** C1, C4, C7, C9, F2, D3 y D4, con la configuración de la sección 7.

## Propiedades

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `titulo` | texto | — | Obligatorio: `caption` de la tabla y nombre de la región |
| `tituloVisible` | booleano | `false` | Muestra el título (si no, solo para lectores de pantalla) |
| `columnas` | arreglo | — | `{ clave, titulo, movil?, ordenable?, alinear?: "inicio" \| "fin", celda?: (fila) => nodo }` |
| `filas` | arreglo | `[]` | Registros |
| `claveFila` | función | `fila => fila.id` | — |
| `orden` | `{ campo, direccion: "asc" \| "desc" }` | — | Orden actual (de la URL o la API) |
| `alOrdenar` | función | — | Recibe `{ campo, direccion }` |
| `acciones` | `(fila) => nodo` | — | Botones de la fila (normalmente fantasma `sm` con `soloIcono`) |
| `cargando` | booleano | `false` | Esqueleto |
| `vacio` | nodo | EstadoVacio genérico | Mensaje cuando no hay filas |

- **Variantes:** con o sin orden, con o sin acciones.
- **Tamaños:** filas del alto `--alto-fila` (44 px en grande, 56 px en táctil o con densidad cómoda).

## Estados

| Estado | Cómo se ve |
|---|---|
| Normal | Encabezado en `fondo`, filas con divisiones |
| Hover | Fila en `fondo` |
| Foco | Botones de orden y de la fila con anillo; el marco desplazable también recibe foco |
| Cargando | Cinco líneas de esqueleto y «Cargando…» para lectores |
| Vacía | EstadoVacio (pasa uno propio con `vacio`, por ejemplo «No encontramos equipos» con ícono `search_off`) |
| Error | La pantalla muestra EstadoError en lugar de la tabla |
| Deshabilitado | No aplica |

## Accesibilidad

- `<table>` con `caption`, `th scope="col"` y `aria-sort` en las ordenables.
- El botón de orden dice su dirección («ordenado de mayor a menor»).
- El marco desplazable es una región con nombre y foco, para moverlo con el teclado.

## Responsivo

- **Desde mediano:** tabla. Si no cabe, se desplaza dentro de su marco, no la página.
- **En pequeño:** una tarjeta por fila. Muestra solo las columnas con `movil: true` (sección 7): la primera como título y las demás como pares «dato: valor». Las acciones van al pie de la tarjeta.
- Si hay columnas ordenables, en pequeño aparece el selector «Ordenar por».

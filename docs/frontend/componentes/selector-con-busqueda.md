# SelectorConBusqueda

**Para qué sirve:** elegir un registro de una lista larga buscándolo por texto.
**Cuándo se usa:**
- **Cliente:** en F1 y C5, «Busca por nombre o teléfono», con la acción «Nuevo cliente».
- **Cliente ligado:** en C10.
- **Servicio del catálogo:** en M3.
- **Equipo:** si la lista del cliente es larga.

## Propiedades

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `etiqueta` | texto | — | Obligatoria |
| `valor` | `{ valor, etiqueta, detalle? }` o `null` | `null` | Opción elegida (controlada) |
| `alCambiar(opcion \| null)` | función | — | `null` al quitar o al volver a escribir |
| `buscar(texto)` | función (puede ser asíncrona) | — | Caso de uso del arquitecto; devuelve `[{ valor, etiqueta, detalle? }]` |
| `opciones` | arreglo | — | Sin `buscar`: filtra en memoria, sin importar mayúsculas ni acentos |
| `retraso` | ms | `300` | Espera antes de llamar a `buscar` |
| `minimoCaracteres` | número | `0` | Letras mínimas antes de buscar |
| `accionExtra` | `{ etiqueta, icono?, alActivar(texto) }` | — | Última opción de la lista; recibe lo escrito (para precargar el nuevo cliente) |
| `textoSinResultados` | texto | «No hay resultados.» | — |
| `placeholder`, `obligatorio`, `ayuda`, `error`, `disabled` | — | — | — |

- **Variantes:** con búsqueda en el servidor o en memoria; con o sin acción extra.
- **Tamaños:** alto de control.

## Estados

| Estado | Cómo se ve |
|---|---|
| Normal | Lupa y campo |
| Foco | Anillo `foco`; abre la lista si no hay valor y no hay mínimo |
| Buscando | Puntos y «Buscando…» en la lista |
| Con resultados | Opciones con su detalle (teléfono, precio); la activa en `primario-suave` y la elegida con palomita |
| Sin resultados | «No hay resultados.» y la acción extra |
| Falla de búsqueda | «No se pudo buscar. Intenta de nuevo.» |
| Elegido | El campo muestra la etiqueta y aparece «Quitar …» |
| Deshabilitado | Gris |
| Error | Borde `peligro` y mensaje |

## Accesibilidad

Patrón combobox de WAI-ARIA 1.2: `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, `listbox` y `option` con `aria-selected`. La cantidad de resultados se anuncia en una región `status`.

| Tecla | Acción |
|---|---|
| Flecha abajo y arriba | Recorrer la lista |
| Enter | Elegir (o activar la acción extra) |
| Escape | Cerrar; si ya estaba cerrada, limpiar |
| Tab | Salir |

## Responsivo

- La lista se abre debajo del campo con el mismo ancho y alto máximo de 288 px.
- En pequeño, las opciones miden al menos 44 px.

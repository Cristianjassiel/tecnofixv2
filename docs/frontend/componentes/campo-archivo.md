# CampoArchivo

**Para qué sirve:** el control `archivo` (6.16), con vista previa de la foto.
**Cuándo se usa:** M9 «Subir evidencia».

## Propiedades

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `etiqueta` | texto | «Foto» | — |
| `valor` | `File` o `null` | `null` | Controlado |
| `alCambiar(file \| null)` | función | — | Al elegir, arrastrar o quitar |
| `aceptar` | texto | `image/jpeg,image/png` | Atributo `accept` |
| `descripcionFormatos` | texto | «JPG o PNG» | Texto visible de requisitos |
| `tamanoMaximo` | bytes | 5 MB | Solo para el texto «hasta 5 MB»; la validación es de la regla del arquitecto |
| `captura` | `"environment"` · `"user"` | — | En el celular abre la cámara directamente |
| `obligatorio`, `ayuda`, `error`, `nombre`, `disabled` | — | — | — |

**Variantes:** vacío (zona para elegir) y con archivo (vista previa).
**Tamaños:** uno.

## Estados

| Estado | Cómo se ve |
|---|---|
| Vacío | Zona punteada con `add_a_photo` y «Elige una foto o arrástrala aquí» («Toca para elegir o tomar una foto» en pequeño) |
| Hover | Borde `primario` y fondo `primario-suave` |
| Arrastrando | Igual que hover |
| Foco | Anillo `foco` en la zona |
| Con archivo | Vista previa, nombre, tamaño, «Cambiar foto» y «Quitar» |
| Deshabilitado | Zona gris, sin acciones |
| Error | Borde `peligro` y mensaje |
| Cargando | Lo muestra el botón de enviar del modal |

## Accesibilidad

- `input type="file"` real, oculto a la vista pero alcanzable con Tab: Enter o Espacio abren el selector.
- La etiqueta, los requisitos, la ayuda y el error se ligan al input.
- La vista previa tiene `alt` con el nombre del archivo.

## Responsivo

- En pequeño, la vista previa ocupa todo el ancho y los botones se apilan.
- Desde mediano, todo va en una fila.

**Memoria:** la dirección temporal de la vista previa se libera al cambiar o quitar el archivo.

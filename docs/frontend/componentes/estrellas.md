# Estrellas

**Para qué sirve:** calificar el servicio del 1 al 5 (6.18) y mostrar una calificación.
**Cuándo se usa:**
- **F9:** editable, `tamano="lg"`.
- **F9 ya calificado, F3 y el dashboard:** `soloLectura`.

## Propiedades

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `leyenda` | texto | «¿Cómo calificas el servicio?» | — |
| `valor` | 1–5 o `null` | — | Controlado |
| `alCambiar(numero)` | función | — | — |
| `soloLectura` | booleano | `false` | Imagen con texto «Calificación: 4 de 5 estrellas» |
| `tamano` | `lg` · `sm` | `lg` | `lg`: área táctil de 44 px (4.7, F9) |
| `obligatorio`, `ayuda`, `error`, `nombre`, `disabled` | — | — | — |

**Variantes:** editable y solo lectura. **Tamaños:** `lg` y `sm`.

## Estados

| Estado | Cómo se ve |
|---|---|
| Vacío | Cinco estrellas de contorno |
| Hover | Se rellenan hasta la estrella bajo el puntero (vista previa) |
| Elegido | Estrellas rellenas hasta el valor (forma distinta, no solo color) y el texto «4 de 5» |
| Foco | Anillo `foco` en la estrella enfocada |
| Deshabilitado | Grises |
| Error | Mensaje debajo |
| Cargando | Lo muestra el botón «Enviar calificación» |

## Accesibilidad

- Es un grupo de 5 radios dentro de `fieldset` y `legend`.
- Tab entra al grupo y las flechas cambian el valor.
- Cada estrella se anuncia como «1 de 5, muy malo» … «5 de 5, excelente».
- En solo lectura es `role="img"` con su texto.

## Responsivo

- Cabe en 360 px (5 × 44 px).
- No cambia entre tamaños.

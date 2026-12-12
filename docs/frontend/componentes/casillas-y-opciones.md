# Casilla, Interruptor, GrupoCasillas y GrupoOpciones

---

## Casilla

**Para qué sirve:** marcar o desmarcar un sí o no.
**Cuándo se usa:** sola («Enviar aviso») o dentro de GrupoCasillas.

### Propiedades

| Propiedad | Tipo | Descripción |
|---|---|---|
| `etiqueta` | texto | Texto a la derecha (también es zona de clic) |
| `ayuda`, `error` | texto | Debajo |
| resto | — | `checked`, `onChange`, `name`, `value`, `disabled` |

**Variantes:** ninguna. **Tamaños:** uno (20 px dentro de una fila del alto de control).

### Estados

| Estado | Cómo se ve |
|---|---|
| Normal | Casilla nativa con color `primario` al marcarla (palomita) |
| Hover | Cursor de mano |
| Foco | Anillo `foco` |
| Deshabilitado | Casilla y texto grises |
| Cargando | No aplica |
| Error | Mensaje con ícono debajo |

- **Accesibilidad:** casilla nativa con `label`.
- **Responsivo:** la fila mide al menos el alto de control (44 px en táctil).

---

## Interruptor

**Para qué sirve:** activar o desactivar algo que tiene efecto inmediato o claro (servicio «Activo», 6.6 y 7.3).
**Cuándo se usa:** para el estado «Activo». No se usa para aceptar términos.

| Propiedad | Tipo | Descripción |
|---|---|---|
| `etiqueta` | texto | «Activo» |
| `checked`, `onChange`, `disabled` | — | Controlado |
| `ayuda`, `error` | texto | — |

### Estados

| Estado | Cómo se ve |
|---|---|
| Apagado / encendido | Perilla a la izquierda o a la derecha (posición, no solo color); pista gris o `primario` |
| Foco | Anillo `foco` alrededor de la pista |
| Deshabilitado | Pista y texto grises |
| Cargando, error | Igual que Casilla |

- **Accesibilidad:** `input type="checkbox" role="switch"`; el lector anuncia «activado» o «desactivado». Espacio lo cambia.
- **Responsivo:** no cambia.

---

## GrupoCasillas

**Para qué sirve:** elegir varias opciones de una lista.
**Cuándo se usa:** accesorios recibidos (6.8) y filtro de estados (6.19).

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `leyenda` | texto | — | Título del grupo |
| `opciones` | `[{ valor, etiqueta }]` | — | — |
| `valores` | arreglo | `[]` | Marcados |
| `alCambiar` | función | — | Recibe el nuevo arreglo |
| `columnas` | 1–4 | `2` | Columnas desde mediano |
| `obligatorio`, `ayuda`, `error`, `nombre` | — | — | — |

- **Estados:** los de Casilla; el error va al final del grupo.
- **Accesibilidad:** `fieldset` con `legend`; el error y la ayuda se ligan al grupo.
- **Responsivo:** una columna en pequeño; `columnas` desde mediano.

---

## GrupoOpciones

**Para qué sirve:** elegir una sola opción entre pocas, visibles a la vez (control «opciones» de la sección 6).
**Cuándo se usa:** tipo de equipo, prioridad, método de pago y momento de la evidencia.

| Propiedad | Tipo | Descripción |
|---|---|---|
| `leyenda` | texto | Título |
| `opciones` | `[{ valor, etiqueta, icono? }]` | Puede llevar ícono (por ejemplo, tipo de equipo) |
| `valor`, `alCambiar` | — | Controlado |
| `obligatorio`, `ayuda`, `error`, `nombre`, `disabled` | — | — |

**Variantes:** con o sin ícono.

### Estados

| Estado | Cómo se ve |
|---|---|
| Normal | Tarjeta con borde y radio visible |
| Hover | Borde `primario` |
| Elegida | Radio marcado, borde `primario` y fondo `primario-suave` (no solo color: el radio marcado) |
| Foco | Anillo `foco` en el radio |
| Deshabilitado | Gris |
| Error | Bordes `peligro` y mensaje |

- **Accesibilidad:** `fieldset` y `legend` con radios nativos. Tab entra al grupo y las flechas cambian de opción.
- **Responsivo:** apiladas a todo el ancho en pequeño; en fila desde mediano.

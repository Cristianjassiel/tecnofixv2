# ConfirmarAccion

**Para qué sirve:** pedir confirmación antes de una acción destructiva o que no se puede deshacer.
**Cuándo se usa:**
- Eliminar un cliente (C1).
- Activar o desactivar un servicio o un usuario (7.3, 7.4).
- Rechazar la cotización (F8, con comentario opcional en `children`).

## Propiedades

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `abierto` | booleano | — | Controlado |
| `titulo` | texto | — | Pregunta concreta: «¿Eliminar a María López?» |
| `mensaje` | texto | — | Consecuencia: «Esta acción no se puede deshacer.» |
| `textoConfirmar` | texto | — | La acción exacta: «Eliminar cliente», «Rechazar» |
| `textoCancelar` | texto | «Cancelar» | — |
| `variante` | `peligro` · `primario` | `peligro` | `primario` para confirmaciones no destructivas |
| `cargando` | booleano | `false` | Mientras se ejecuta; no se puede cerrar |
| `alConfirmar`, `alCancelar` | funciones | — | — |
| `children` | nodo | — | Campo extra (comentario de F8) |

**Variantes:** peligro (con ícono de advertencia) y primario.
**Tamaños:** uno (modal `sm`).

## Estados

| Estado | Comportamiento |
|---|---|
| Normal | Foco inicial en «Cancelar», o en el campo extra si existe |
| Cargando | Botón de confirmar con puntos; «Cancelar» y Escape deshabilitados |
| Error | La pantalla cierra el modal y muestra la notificación con el mensaje de la API |
| Hover, foco, deshabilitado | Los de los botones |

## Accesibilidad

La de Modal. El foco empieza en la opción segura.

## Responsivo

La de Modal: botones apilados en pequeño, con la acción arriba.

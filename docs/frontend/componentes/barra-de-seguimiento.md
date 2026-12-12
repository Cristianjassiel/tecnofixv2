# BarraDeSeguimiento

**Para qué sirve:** que el cliente vea en qué paso va su equipo (F7).
**Cuándo se usa:** en F7, arriba del historial.

## Propiedades

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `estado` | valor de la API | — | El estado actual de la orden |
| `etiqueta` | texto | «Avance de tu orden» | Nombre del grupo |

También exporta `pasosDeSeguimiento(estado)`, que devuelve los pasos con su situación (`hecho`, `actual`, `pendiente`); la usan las pruebas.

## Variantes (4.7, F7)

| Camino | Pasos | Estados |
|---|---|---|
| Normal | Recibido → Diagnóstico → Cotización → Reparación → Listo → Entregado | recibido, diagnostico, revision, arreglando, terminado, entregado |
| Rechazo | Recibido → Diagnóstico → Rechazado → Devuelto | rechazado y devuelto |

`entregado` y `devuelto` marcan todos los pasos como completos. El componente solo ubica el estado: no decide nada más.

**Tamaños:** uno.

## Estados de cada paso

| Situación | Cómo se ve |
|---|---|
| Hecho | Círculo `primario` con palomita y el texto «Completado» |
| Actual | Círculo con borde `primario` y su número, el texto «En este paso» y `aria-current="step"` |
| Pendiente | Círculo gris con su número |
| Rechazado | Círculo `peligro` con `cancel` |

Hover, foco, deshabilitado, cargando y error no aplican (no es interactiva).

## Accesibilidad

- Lista ordenada con nombre.
- Cada paso dice «paso 3 de 6, en curso» para lectores de pantalla.
- No depende del color: ícono, número y texto.

## Responsivo

- Vertical en pequeño (el cliente está en celular, 360 px).
- Horizontal desde mediano.

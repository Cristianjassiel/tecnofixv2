# Insignia, InsigniaPredefinida, InsigniaActivo e InsigniaRol

**Para qué sirve:** marcar una característica corta de un registro: prioridad, garantía, activo, rol.
**Cuándo se usa:** en tablas, tarjetas y encabezados. Para el estado de la orden se usa BadgeEstado.

## Propiedades

**Insignia**

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `variante` | `exito` · `advertencia` · `peligro` · `info` · `neutral` | `neutral` | Color (texto 800 sobre fondo 100) |
| `icono` | texto | — | Siempre se recomienda uno |
| `tamano` | `sm` · `md` | `sm` | 12 o 14 px de texto |
| `children` | texto | — | Etiqueta |

**Las demás**

- **`InsigniaPredefinida tipo`:**
  - `urgente` (peligro, `priority_high`)
  - `ordenGarantia` (info, `verified_user`)
  - `enGarantia` (éxito, `shield`)
  - `cotizacionPendiente` (advertencia, `hourglass_top`)
  - `activo` (éxito, `check_circle`)
  - `inactivo` (neutral, `block`)
- **`InsigniaActivo activo`:** «Activo» o «Inactivo».
- **`InsigniaRol rol`:** neutral con el ícono de cada rol (2.4).
- **`clasesInsignia(tamano)`:** clases base, para quien construya otra insignia.
- **`INSIGNIAS`:** objeto congelado con la variante, el ícono y la etiqueta de cada `tipo` de InsigniaPredefinida (las seis de arriba). Sirve, por ejemplo, para poner la misma etiqueta e ícono en un filtro o en una leyenda sin repetirlos. No se modifica: si hace falta otra insignia, se pide al orquestador.

**Variantes:** exito, advertencia, peligro, info y neutral.
**Tamaños:** `sm` y `md`.

## Estados

Solo normal: no es interactiva (hover, foco, deshabilitado, cargando y error no aplican).

## Accesibilidad

- Ícono y texto, nunca solo color.
- El ícono es decorativo: el texto lo dice todo.
- Contraste de 6.37:1 a 13.35:1.

## Responsivo

- No se parte en dos líneas (`whitespace-nowrap`).
- No se estira dentro de columnas flexibles (`w-fit`).

**Impresión:** pierde el fondo y toma un contorno negro; conserva ícono y texto.

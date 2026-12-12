# Indicadores de carga: IndicadorCarga, Esqueleto, EsqueletoLineas y Puntos

**Para qué sirve:** decir que algo se está cargando, sin pantallas en blanco (1.4).
**Cuándo se usa:**
- **`IndicadorCarga`:** bloques sin forma conocida (una pantalla o un panel).
- **`Esqueleto` y `EsqueletoLineas`:** listas y tarjetas cuya forma se conoce.
- **`Puntos`:** dentro de botones y del selector con búsqueda.

## Propiedades

| Componente | Propiedades |
|---|---|
| `IndicadorCarga` | `texto` (por defecto «Cargando…»), `className` |
| `Esqueleto` | `className`, con el tamaño: `h-4 w-1/2` |
| `EsqueletoLineas` | `lineas` (3), `texto` para lectores |
| `Puntos` | `className` (toma el color del texto) |

**Variantes:** con texto (IndicadorCarga) o con forma (Esqueleto).
**Tamaños:** los que dé `className`.

## Estados

Solo «cargando»: es su único estado (hover, foco, deshabilitado y error no aplican).

## Accesibilidad

- `IndicadorCarga` y `EsqueletoLineas` usan `role="status"` con texto.
- Los esqueletos y los puntos sueltos son decorativos (`aria-hidden`).

## Movimiento

- Solo se anima la opacidad, con ciclos de 400 ms.
- Con «reducir movimiento» quedan quietos y el texto sigue diciendo que se carga.

## Responsivo

No cambia.

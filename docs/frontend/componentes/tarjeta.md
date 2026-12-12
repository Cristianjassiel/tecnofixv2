# Tarjeta y TarjetaIndicador

---

## Tarjeta

**Para qué sirve:** agrupar contenido sobre una superficie blanca con borde y sombra suave.
**Cuándo se usa:** secciones de F3 («Cliente y equipo», «Diagnóstico y cotización»), tarjetas de F6, bloques del dashboard.

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `titulo` | texto | — | Encabezado |
| `nivelTitulo` | 2–6 | `2` | Nivel del encabezado, para respetar la jerarquía de la página |
| `descripcion` | texto | — | Bajo el título |
| `acciones` | nodo | — | Botones a la derecha del título |
| `relleno` | booleano | `true` | Margen interior de 16 o 24 px |
| `como` | elemento | `"section"` | Por ejemplo `"article"` o `"li"` |

- **Variantes:** con o sin título y acciones.
- **Tamaños:** uno.
- **Estados:** solo normal; no es interactiva (para una tarjeta enlace usa un enlace dentro o TarjetaIndicador).
- **Accesibilidad:** sección con encabezado real.
- **Responsivo:** relleno de 16 px en pequeño y 24 px desde mediano; las acciones se apilan en pequeño.

---

## TarjetaIndicador

**Para qué sirve:** mostrar un indicador del dashboard (8.1) con su variación y, si el rol puede, un enlace al listado filtrado.
**Cuándo se usa:** D1, F5 (indicadores del técnico) y D2.

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `etiqueta` | texto | — | «Órdenes abiertas» |
| `valor` | texto | — | Ya formateado (`formatearIndicador`) |
| `icono` | texto | — | Ver `ICONOS_INDICADOR` |
| `variacion` | texto | — | `formatearVariacion(…)`: lleva flecha |
| `tendencia` | `buena` · `mala` · `neutral` | `neutral` | La decide el dashboard («subir es bueno», 8.1) |
| `descripcionVariacion` | texto | «respecto al periodo anterior» | — |
| `cargando` | booleano | `false` | Esqueleto en lugar del valor |
| `como` + props | componente | — | Con `como` (por ejemplo `Link` y `to`), toda la tarjeta es enlace. Sin `como`, no hay enlace («sin enlace» de 8.1) |

### Estados

| Estado | Cómo se ve |
|---|---|
| Normal | Valor grande |
| Hover (solo con enlace) | Borde `primario` y fondo `primario-suave`; aparece «Ver detalle» |
| Foco (solo con enlace) | Anillo `foco` en toda la tarjeta |
| Cargando | Esqueleto y texto oculto «Cargando…» |
| Error | No aplica: el dashboard muestra EstadoError en el bloque |
| Deshabilitado | No aplica |

- **Accesibilidad:** la tendencia no es solo color: la flecha ▲▼ y el signo están en el texto.
- **Responsivo:** pensada para la cuadrícula de 1 columna (pequeño), 2 (mediano) y 4 (grande): `grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4`.

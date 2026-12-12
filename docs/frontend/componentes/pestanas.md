# Pestanas

**Para qué sirve:** alternar entre vistas hermanas sin salir de la pantalla.
**Cuándo se usa:** los cuatro reportes de D2 y las columnas del Kanban en pequeño (F5).

## Propiedades

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `etiqueta` | texto | — | Nombre de la lista de pestañas |
| `pestanas` | `[{ clave, etiqueta, icono?, contador? }]` | — | — |
| `activa` | texto | — | Controlada; sin ella, el componente la recuerda |
| `alCambiar(clave)` | función | — | — |
| `children` | nodo o `(clave) => nodo` | — | Contenido del panel activo |

**Variantes:** con o sin ícono y contador. **Tamaños:** alto de control.

## Estados

| Estado | Cómo se ve |
|---|---|
| Activa | Barra inferior `primario`, texto en negritas y `primario` (no solo color: la barra y el peso) |
| Inactiva | Texto `texto-secundario` |
| Hover | Barra gris y texto `texto` |
| Foco | Anillo `foco` |
| Deshabilitado, cargando y error | No aplica; el panel muestra el suyo |

## Accesibilidad

Patrón de pestañas de WAI-ARIA:

- `tablist`, `tab` con `aria-selected` y `tabpanel` ligado.
- Las flechas izquierda y derecha cambian de pestaña; Inicio y Fin van a la primera y la última.
- Solo la activa recibe Tab.

## Responsivo

Si no caben, las pestañas se desplazan de lado.

# EstadoVacio y EstadoError

**Para qué sirve:** que ninguna pantalla quede vacía sin explicación.
**Cuándo se usa:**
- **`EstadoVacio`:** listas sin registros, búsquedas sin resultados y columnas del Kanban.
- **`EstadoError`:** cuando falla la carga, con «Reintentar».
- **Navegación (E1–E4):** E1 sin permiso (`lock`), E2 no encontrado (`search_off`), E3 error inesperado (`error`) y E4 sin conexión (`cloud_off`).

## Propiedades

**EstadoVacio**

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `icono` | texto | `inbox` | — |
| `titulo` | texto | — | «Aún no hay órdenes» |
| `mensaje` | texto | — | Qué hacer |
| `accion` | nodo | — | Boton («Nueva orden»), solo si el rol puede |
| `nivelTitulo` | 2–6 | `2` | — |

**EstadoError**

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `icono` | texto | `error` | — |
| `titulo` | texto | «No se pudo cargar la información» | — |
| `mensaje` | texto | «Revisa tu conexión e inténtalo de nuevo.» | El `mensaje` de la API si lo hay |
| `alReintentar` | función | — | Muestra «Reintentar» |
| `textoReintentar` | texto | «Reintentar» | — |
| `nivelTitulo` | 2–6 | `2` | — |

**Variantes:** vacío (neutral) y error (peligro). **Tamaños:** uno.

## Estados

Solo normal (hover, foco, deshabilitado, cargando y error no aplican); los botones de adentro tienen los suyos.

## Accesibilidad

- Encabezado real.
- `EstadoError` usa `role="alert"`.
- Ícono decorativo, con el texto que lo explica.

## Responsivo

- Centrado.
- La acción ocupa todo el ancho en pequeño.

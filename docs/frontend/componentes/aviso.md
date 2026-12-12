# Aviso

**Para qué sirve:** un mensaje en línea, dentro de la página, que se queda visible.
**Cuándo se usa:**
- Error de inicio de sesión y bloqueo con cuenta regresiva (P1).
- «Tienes una cotización por revisar» (F6).
- El cargo por diagnóstico al rechazar (F8).
- El error general de un formulario.

Para mensajes pasajeros después de una acción, usa Notificaciones.

## Propiedades

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `variante` | `exito` · `advertencia` · `peligro` · `info` | `info` | Color e ícono |
| `titulo` | texto | — | En negritas |
| `children` | nodo | — | Mensaje |
| `icono` | texto | el de la variante | `check_circle`, `warning`, `error`, `info` |
| `accion` | nodo | — | Botón debajo («Revisar cotización») |

**Variantes:** las cuatro de arriba. **Tamaños:** uno.

## Estados

Solo normal. Hover, foco, deshabilitado, cargando y error no aplican; la acción interna tiene los estados de Boton.

## Accesibilidad

- `peligro` usa `role="alert"` (se anuncia de inmediato); las demás variantes, `role="status"`.
- Barra lateral de color, ícono y texto: no depende solo del color.
- Texto 800 sobre fondo 100.

## Responsivo

- A todo el ancho.
- La acción ocupa todo el ancho en pequeño (es un Boton).

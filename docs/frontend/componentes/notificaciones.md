# Notificaciones (ProveedorNotificaciones y useNotificaciones)

**Para qué sirve:** avisar el resultado de una acción sin interrumpir («Orden registrada», «No se pudo guardar»).
**Cuándo se usa:**
- Después de guardar, cambiar de estado o descargar.
- En errores de la API que no son de un campo (409, 500, sin conexión).

## Uso

Navegación monta `<ProveedorNotificaciones>` una sola vez alrededor de la aplicación. Las pantallas:

```js
const { notificar, cerrar } = useNotificaciones();
notificar({ tipo: "exito", titulo: "Orden registrada", mensaje: "Folio #1004" });
```

Fuera del proveedor, `useNotificaciones` lanza un error claro.

## Propiedades de `notificar`

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `tipo` | `exito` · `info` · `advertencia` · `peligro` | `info` | Color e ícono |
| `titulo` | texto | — | En negritas |
| `mensaje` | texto | — | Detalle (el `mensaje` de la API en errores) |
| `duracion` | ms o `null` | éxito e info 5000, advertencia 8000, peligro `null` | `null`: no se cierra sola |

Devuelve el id, para cerrarla con `cerrar(id)`. Se muestran como máximo 4 a la vez.

**Variantes:** los cuatro tipos. **Tamaños:** uno.

## Estados

| Estado | Comportamiento |
|---|---|
| Aparece | Sube con desvanecimiento (250 ms) |
| Hover o foco | El tiempo se detiene; sigue al salir |
| Cerrar | Botón «Cerrar notificación» |
| Error | No se cierra sola |
| Deshabilitado y cargando | No aplica |

## Accesibilidad

- La región es `aria-live="polite"`.
- Los errores usan `role="alert"` y las demás `role="status"`.
- Ícono, borde de color y título: no depende solo del color.

## Responsivo

- En pequeño, abajo y a todo el ancho.
- Desde mediano, arriba a la derecha con 384 px de ancho.

**Impresión:** no se imprime.

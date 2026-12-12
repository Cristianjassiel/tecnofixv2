# Icono

**Para qué sirve:** dibujar un ícono de Material Symbols Rounded con el tamaño y el relleno del sistema.
**Cuándo se usa:** junto a un texto (botones, insignias, menú) o solo, si lleva `etiqueta`.

## Propiedades

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `nombre` | texto | — | Nombre del ícono (`build`, `search`…). Debe estar en la lista de `global.css` |
| `tamano` | `sm` · `md` · `lg` · `xl` · `2xl` | `md` | 16, 20, 24, 32 y 48 px |
| `relleno` | booleano | `false` | Versión rellena (activo, elegido) |
| `etiqueta` | texto | — | Si se da, se anuncia como imagen con ese texto; si no, es decorativo |
| `className` | texto | — | Para el color (`text-primario`…) |

**Variantes:** contorno (por defecto) y relleno.
**Tamaños:** `sm`, `md`, `lg`, `xl` y `2xl`.

## Estados

Normal, hover, foco, deshabilitado, cargando y error: no aplica. Toma el color del texto que lo rodea.

## Accesibilidad

- Por defecto lleva `aria-hidden="true"`: el texto de al lado ya lo dice.
- Con `etiqueta` lleva `role="img"` y `aria-label`.
- `translate="no"` para que el traductor del navegador no cambie el nombre del ícono.

## Responsivo

No cambia por tamaño.

## Íconos por valor (`iconos.js`)

| Tabla | Valores |
|---|---|
| `ICONOS_TIPO_EQUIPO` | celular `smartphone`, laptop `laptop`, tablet `tablet` |
| `ICONOS_ROL` | cliente `person`, recepcionista `support_agent`, técnico `engineering`, administrador `admin_panel_settings` |
| `ICONOS_ACCION_AUDITORIA` | `login_correcto` login, `login_fallido` gpp_bad, `cuenta_bloqueada` lock, `logout` logout, `recuperacion_solicitada` mail, `contrasena_cambiada` key, `usuario_creado` person_add, `usuario_editado` edit, `usuario_activado` person_check, `usuario_desactivado` person_off, `precio_cambiado` price_change, `servicio_activado` toggle_on, `servicio_desactivado` toggle_off, `reporte_exportado` download |
| `ICONOS_INDICADOR` | Sugeridos para las tarjetas del dashboard (8.1) |

`iconoDe(tabla, valor, respaldo)` devuelve el ícono o el de respaldo.

Los íconos del menú (3.2), de los estados (2.3) y de las insignias (2.4) ya están en la lista.

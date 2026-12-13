# Formulario, NotaObligatorios, FilaCampos y AccionesFormulario

**Para qué sirve:** dar a todos los formularios el mismo comportamiento.
**Cuándo se usa:** en P1–P4, C2, C5, C8, C10, F1, los modales M1–M9, F8 y F9.

## Comportamiento estándar

1. **Validación:** sin la del navegador (`noValidate`). La pantalla valida con las reglas del arquitecto al enviar (y, si quiere, al salir del campo) y pasa los mensajes en `error` de cada campo.
2. **Foco:** cuando llegan errores (`errores` cambia y tiene alguno), el foco va al primer campo con `aria-invalid="true"`.
3. **Errores del servidor:** el formato único del backend (`{ mensaje, codigo, errores }`):
   - `errores` va por campo;
   - `mensaje` va en `errorGeneral`, como aviso de peligro arriba.
4. **Envío:** el botón de enviar es `<Boton type="submit" cargando={enviando}>`, que impide el doble envío.
5. **Obligatorios:** `*` en la etiqueta y la nota «Los campos marcados con * son obligatorios.» arriba.
6. **Botones:** la acción principal es primaria y va a la derecha (al final en el código); «Cancelar» es secundario.

## Propiedades

**Formulario**

| Propiedad | Tipo | Descripción |
|---|---|---|
| `alEnviar(evento)` | función | Ya trae `preventDefault` |
| `errores` | objeto `{ campo: mensaje }` | Si cambia y tiene errores, se enfoca el primero |
| `errorGeneral` | texto | Aviso de peligro arriba |
| `tituloError` | texto | Por defecto «No se pudo guardar» |

**Las demás piezas**

- **`FilaCampos`:** `columnas` (1–3, por defecto 2) desde mediano.
- **`AccionesFormulario`:** fila de botones.
- **`NotaObligatorios`:** sin propiedades.

**Variantes:** ninguna. **Tamaños:** no aplica.

## Estados

| Estado | Cómo se ve |
|---|---|
| Normal | Sin avisos |
| Enviando | Botón de enviar con «cargando» |
| Error | Aviso general y campos marcados; foco en el primero |
| Hover, foco, deshabilitado | Los de cada campo |

## Accesibilidad

- El aviso general es `role="alert"`.
- Cada campo liga su error.
- El foco va al primer error.

## Responsivo

- Campos en 1 columna en pequeño (2 desde mediano con `FilaCampos`).
- Botones apilados a todo el ancho con la acción principal arriba; desde mediano, en fila a la derecha.

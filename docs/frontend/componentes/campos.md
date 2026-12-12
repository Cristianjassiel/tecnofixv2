# Campos: EnvolturaCampo, CampoTexto, AreaTexto y Selector

Todos comparten la misma envoltura: etiqueta arriba, control, error y ayuda debajo. Los límites y los mensajes salen de las reglas del arquitecto (sección 6). Estos componentes solo muestran el `error` que reciben.

---

## EnvolturaCampo

**Para qué sirve:** dar a cualquier control la etiqueta, la marca de obligatorio, la ayuda y el error con el mismo aspecto.
**Cuándo se usa:** solo para construir un control nuevo; las pantallas usan los campos de abajo.

| Propiedad | Tipo | Descripción |
|---|---|---|
| `id` | texto | Id del control (lo liga a la etiqueta) |
| `etiqueta` | texto | Texto de la etiqueta (sección 6) |
| `obligatorio` | booleano | Agrega `*` y «(obligatorio)» para lectores de pantalla |
| `etiquetaOculta` | booleano | Deja la etiqueta solo para lectores de pantalla |
| `ayuda` | texto | Ayuda visible (sección 6) |
| `error` | texto | Mensaje de error |
| `contador` | nodo | Contador de caracteres a la derecha |

También exporta `CLASES_CONTROL`, `idsDescripcion`, `MensajeError`, `TextoAyuda` y `MarcaObligatorio`.

---

## CampoTexto

**Para qué sirve:** un `<input>` de una línea: texto, correo, contraseña, número, fecha o búsqueda.
**Cuándo se usa:** en los formularios de la sección 6 con control `texto`, `correo`, `contrasena`, `numero` o `fecha`.

### Propiedades

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `etiqueta` | texto | — | Obligatoria |
| `tipo` | texto | `"text"` | `email`, `password`, `number`, `date`, `search`… |
| `obligatorio` | booleano | `false` | Marca y `aria-required` |
| `ayuda` / `error` | texto | — | Debajo del campo |
| `prefijo` / `sufijo` | texto | — | Por ejemplo `$` en los montos |
| `etiquetaOculta` | booleano | `false` | — |
| resto | — | — | `value`, `onChange`, `name`, `maxLength`, `inputMode`, `autoComplete`, `placeholder`… |

**Variantes:** con prefijo o sufijo.
**Tamaños:** uno, el alto de control según la densidad.

### Estados

| Estado | Cómo se ve |
|---|---|
| Normal | Borde `borde-fuerte` (4.76:1), fondo blanco |
| Hover | Borde `texto` |
| Foco | Anillo `foco` con cualquier foco, también con el ratón |
| Deshabilitado | Fondo `neutral-suave`, texto y borde grises; no lleva información |
| Solo lectura | Fondo `fondo`; el texto se puede leer y copiar |
| Cargando | No aplica |
| Error | Borde `peligro` doble, ícono `error` y mensaje en rojo, `aria-invalid="true"` |

### Accesibilidad

- `label` ligado al campo.
- `aria-describedby` apunta al error y a la ayuda.
- `aria-required` y `aria-invalid`.
- Texto de 16 px.

### Responsivo

Ocupa todo el ancho de su columna. Usa `FilaCampos` para tener 1 columna en pequeño y 2 desde mediano.

---

## AreaTexto

**Para qué sirve:** texto de varias líneas con contador «123 / 500».
**Cuándo se usa:** en los controles `area` de la sección 6 (falla reportada, diagnóstico, comentarios).

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `etiqueta`, `obligatorio`, `ayuda`, `error` | — | — | Igual que CampoTexto |
| `maxLength` | número | — | Activa el contador. Se pone en `advertencia` al pasar del 90 % |
| `value` | texto | — | Necesario para el contador |
| `filas` | número | `4` | Alto inicial; la persona puede agrandarlo |

- **Estados:** los mismos que CampoTexto.
- **Accesibilidad:** el contador también está en `aria-describedby`.
- **Responsivo:** a todo el ancho.

---

## Selector

**Para qué sirve:** elegir una opción de una lista corta y fija con el `<select>` nativo.
**Cuándo se usa:** en rol, tipo, especialidad, prioridad, técnico y filtros. Para buscar entre muchos registros se usa SelectorConBusqueda.

| Propiedad | Tipo | Descripción |
|---|---|---|
| `etiqueta`, `obligatorio`, `ayuda`, `error` | — | Igual que CampoTexto |
| `opciones` | `[{ valor, etiqueta, deshabilitada? }]` | `opcionesDe(ETIQUETAS_…)` de formatos.js |
| `textoVacio` | texto | Primera opción sin valor («Sin asignar», «Todas», «Selecciona…») |
| resto | — | `value`, `onChange`, `name`… |

- **Estados:** los mismos que CampoTexto; la flecha `expand_more` es decorativa.
- **Accesibilidad:** control nativo, que funciona con teclado y lector de pantalla sin trabajo extra.
- **Responsivo:** a todo el ancho; en el celular abre la lista del sistema.

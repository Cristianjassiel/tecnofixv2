# Formatos de presentación (`src/utils/formatos.js`)

**Para qué sirve:** que ninguna pantalla formatee por su cuenta (sección 5.3). Cualquier dato que se muestra pasa por aquí.

**Cuándo se usa:** siempre que se muestre dinero, una fecha, un folio, un teléfono, un indicador o el texto de un valor que manda la API (estado, rol, tipo de equipo…).

## Funciones

| Función | Entrada | Salida |
|---|---|---|
| `formatearDinero(valor)` | `1250` o `"1250.00"` | `$1,250.00` |
| `formatearFecha(valor)` | `"2026-12-03"` o fecha y hora ISO | `3 de diciembre de 2026` |
| `formatearFechaCorta(valor)` | igual | `03/12/2026` |
| `formatearFechaHora(valor)` | fecha y hora ISO | `03/12/2026 10:15` (24 h, hora de México) |
| `formatearRelativo(valor, ahora?)` | fecha y hora ISO | `hace un momento`, `hace 5 minutos`, `hace 2 horas`, `hace 3 días`; desde 7 días, la fecha corta; a futuro, `dentro de 2 días` |
| `fechaIsoEnMexico(fecha?)` | `Date` | `2026-12-03` (hoy en México, para mandarlo a la API) |
| `formatearFolio(n)` | `1004` | `#1004` |
| `formatearTelefono(t)` | `"4181234567"` | `418 123 4567` (si no son 10 dígitos, se muestra como viene) |
| `formatearVariacion(p)` | `12`, `-5`, `0` | `▲ +12 %`, `▼ −5 %`, `= 0 %` |
| `formatearDias(d)` | `3.4` | `3.4 días` |
| `formatearCalificacion(p)` | `4.6` | `4.6 de 5` |
| `formatearEntero(n)` | `1250` | `1,250` |
| `formatearIndicador(valor, unidad)` | unidad del contrato: `ordenes`, `mxn`, `dias`, `estrellas` | el formato que toca |
| `formatearTamanoArchivo(bytes)` | `5242880` | `5 MB` |

Valores vacíos (`null`, `undefined`, `""`) o inválidos se muestran como `—`.

## Reglas de fechas

- Las fechas solas (`AAAA-MM-DD`, como `fechaEntregaEstimada`) son de calendario: no se convierten de zona y no se corren un día.
- Las fechas con hora se muestran en America/Mexico_City.

## Textos de las listas de valores

La API manda el valor y el frontend decide el texto. Tablas congeladas y funciones `etiqueta…(valor)`:

| Tabla | Función | Fuente |
|---|---|---|
| `ETIQUETAS_ESTADO_ORDEN` | `etiquetaEstadoOrden` | 2.3 (textos amables: «Esperando aprobación», «Listo para entregar»…) |
| `ETIQUETAS_TIPO_EQUIPO` | `etiquetaTipoEquipo` | Contrato, `TipoEquipoEnum` |
| `ETIQUETAS_CATEGORIA_FALLA` | `etiquetaCategoriaFalla` | `CategoriaFallaEnum` |
| `ETIQUETAS_METODO_PAGO` | `etiquetaMetodoPago` | `MetodoPagoEnum` |
| `ETIQUETAS_ROL` | `etiquetaRol` | `RolEnum` |
| `ETIQUETAS_ESPECIALIDAD` | `etiquetaEspecialidad` | `EspecialidadEnum` |
| `ETIQUETAS_MOMENTO_EVIDENCIA` | `etiquetaMomentoEvidencia` | `MomentoEnum` |
| `ETIQUETAS_PRIORIDAD` | `etiquetaPrioridad` | `PrioridadEnum` |
| `ETIQUETAS_ACCION_AUDITORIA` | `etiquetaAccionAuditoria` | `AccionEnum` |
| `ETIQUETAS_UNIDAD` | `etiquetaUnidad` | `UnidadEnum` |

Además: `etiquetaActivo(bool)` («Activo» / «Inactivo»), `etiquetaSiNo(bool)` y `opcionesDe(tabla)`, que da `[{ valor, etiqueta }]` para `Selector`, `GrupoOpciones` y `GrupoCasillas`. Un valor desconocido se muestra tal como llega.

**Pruebas:** `src/utils/formatos.test.js` (cada ejemplo de 5.3, zona horaria, vacíos y textos).

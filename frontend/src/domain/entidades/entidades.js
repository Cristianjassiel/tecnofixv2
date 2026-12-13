// Entidades del dominio. Dueño: front-arquitecto.
//
// Tienen exactamente la forma del JSON de la API: los nombres, tipos, nulos y
// campos obligatorios salen de components.schemas de docs/api/openapi.yaml
// (documento del frontend, 5.1). No se inventa ningún campo. Si el contrato
// cambia, se cambia aquí y en los datos simulados, y la prueba
// pruebas/contrato.test.js avisa si no coinciden.
//
// Convenciones del contrato (contratos.md, sección 1):
// - Fecha y hora: texto ISO 8601 con zona («2026-12-03T10:15:00-06:00»).
// - Solo fecha: texto «2026-12-05».
// - Dinero: número con 2 decimales, nunca texto.
// - Texto libre opcional vacío: "". Opción o referencia opcional vacía: null.

// ---------------------------------------------------------------- Comunes

/**
 * @typedef {Object} Persona  Esquema Persona (técnico, recibidaPor, usuario del historial).
 * @property {number} id
 * @property {string} nombre  Nombre completo.
 */

/**
 * @template T
 * @typedef {Object} Pagina  Respuesta de todo listado (técnico 5.3).
 * @property {T[]} items
 * @property {number} total
 * @property {number} pagina
 * @property {number} porPagina
 */

/**
 * @typedef {Object} Paginacion  Parámetros de un listado.
 * @property {number} [pagina]     Desde 1.
 * @property {number} [porPagina]  20 por defecto; máximo 100.
 * @property {string} [orden]      Campo en camelCase; con «-» delante es descendente.
 * @property {string} [q]          Búsqueda libre (máximo 100 caracteres).
 */

// ---------------------------------------------------------------- Sesión

/**
 * @typedef {Object} UsuarioDeSesion
 * @property {number} id
 * @property {string} nombre  Nombre completo.
 * @property {string} correo
 * @property {"cliente"|"recepcionista"|"tecnico"|"administrador"} rol  Nunca null: una
 *   cuenta sin exactamente un rol no entra por la API (401 CREDENCIALES_INVALIDAS) y
 *   GET /api/auth/me/ con una sesión así responde 401 SESION_EXPIRADA (técnico 8.2).
 */

/**
 * @typedef {Object} Sesion  Esquema Sesion (técnico 8.2).
 * @property {UsuarioDeSesion} usuario
 * @property {string[]} permisos  Permisos «entidad:accion» del rol.
 * @property {string} expiraEn    Fecha y hora.
 */

// ---------------------------------------------------------------- Clientes y equipos

/**
 * @typedef {Object} Cliente  Esquema Cliente.
 * @property {number} id
 * @property {string} nombreCompleto
 * @property {string} telefono        10 dígitos.
 * @property {string|null} correo     null si no tiene.
 * @property {string} [direccion]     "" si no tiene.
 * @property {string} fechaRegistro   Fecha y hora.
 * @property {number} numeroEquipos
 * @property {boolean} tieneCuenta    Si tiene usuario para el portal.
 */

/**
 * @typedef {Object} ClienteResumen  Esquema ClienteResumen y ClienteDeOrden.
 * @property {number} id
 * @property {string} nombreCompleto
 */

/**
 * @typedef {Object} Equipo  Esquema Equipo.
 * @property {number} id
 * @property {ClienteResumen} cliente
 * @property {"celular"|"laptop"|"tablet"} tipo
 * @property {string} marca
 * @property {string} modelo
 * @property {string} numeroSerie  En mayúsculas. Único por cliente (no en todo el taller).
 * @property {string} [color]      "" si no tiene.
 * @property {number} numeroOrdenes
 */

// ---------------------------------------------------------------- Catálogo

/**
 * @typedef {Object} Servicio  Esquema Servicio.
 * @property {number} id
 * @property {string} nombre
 * @property {"celular"|"laptop"|"tablet"} tipoEquipo
 * @property {number} precioRefaccion
 * @property {number} precioManoObra
 * @property {boolean} [activo]
 */

/**
 * @typedef {Object} Accesorio  Esquema Accesorio. /api/accesorios/ no se pagina.
 * @property {number} id
 * @property {string} nombre
 */

// ---------------------------------------------------------------- Usuarios

/**
 * @typedef {Object} Usuario  Esquema Usuario (técnico 8.5). La contraseña nunca sale.
 * @property {number} id
 * @property {string} nombre
 * @property {string} apellidos
 * @property {string} usuario
 * @property {string} correo
 * @property {string} telefono     10 dígitos o "".
 * @property {"cliente"|"recepcionista"|"tecnico"|"administrador"} rol
 * @property {"celulares"|"laptops_tablets"|"general"|null} especialidad  Solo técnicos.
 * @property {number|null} cliente  id del cliente ligado; solo con rol cliente.
 * @property {boolean} activo
 */

/**
 * @typedef {Object} Tecnico  Esquema Tecnico (/api/tecnicos/, paginado).
 * @property {number} id
 * @property {string} nombre  Nombre completo.
 * @property {"celulares"|"laptops_tablets"|"general"} especialidad
 * @property {number} ordenesAbiertas  Asignadas que no están entregadas ni devueltas.
 */

// ---------------------------------------------------------------- Órdenes

/**
 * @typedef {Object} OrdenCorta  Esquema OrdenCorta (listados, técnico 9.4).
 * @property {number} folio
 * @property {string} estado         Valor de ESTADOS_ORDEN.
 * @property {string} estadoEtiqueta
 * @property {"normal"|"urgente"} prioridad
 * @property {{id:number, nombreCompleto:string}} cliente
 * @property {{id:number, tipo:string, marca:string, modelo:string}} equipo
 * @property {Persona|null} tecnico
 * @property {string} fechaRecepcion        Fecha y hora.
 * @property {string} fechaEntregaEstimada  Solo fecha.
 */

/**
 * @typedef {Object} Cotizacion  Esquema Cotizacion.
 * @property {{id:number, nombre:string}|null} servicio
 * @property {number} costoRefaccion
 * @property {number} costoManoObra
 * @property {number} cargoDiagnostico
 * @property {number} total            Lo calcula el backend.
 * @property {boolean|null} aprobada   null = pendiente.
 * @property {string} fechaCreacion
 * @property {string|null} fechaRespuesta
 */

/**
 * @typedef {Object} Calificacion  Esquema Calificacion.
 * @property {number} puntuacion  1 a 5.
 * @property {string} comentario  "" si no dejó comentario.
 * @property {string} fecha
 */

/**
 * @typedef {Object} OrdenDetalle  Esquema OrdenDetalle (técnico 9.4).
 * @property {number} folio
 * @property {string} estado
 * @property {string} estadoEtiqueta
 * @property {"normal"|"urgente"} prioridad
 * @property {string} categoriaFalla
 * @property {string} fallaReportada
 * @property {string} diagnosticoTecnico  "" si no hay.
 * @property {string} notasReparacion     "" si no hay.
 * @property {{id:number, nombreCompleto:string, telefono:string}} cliente
 * @property {{id:number, tipo:string, marca:string, modelo:string, numeroSerie:string, color:string}} equipo
 * @property {Persona|null} tecnico
 * @property {Persona} recibidaPor
 * @property {Accesorio[]} accesorios
 * @property {string} otrosAccesorios
 * @property {string} fechaRecepcion
 * @property {string} fechaEntregaEstimada
 * @property {string|null} fechaEntrega
 * @property {Cotizacion|null} cotizacion
 * @property {number|null} costoFinal
 * @property {"efectivo"|"tarjeta"|"transferencia"|null} metodoPago
 * @property {number} garantiaDias
 * @property {boolean} enGarantia    Lo calcula el backend.
 * @property {boolean} esDeGarantia
 * @property {number|null} ordenOriginal  Folio de la orden original.
 * @property {Calificacion|null} calificacion
 * @property {string[]} accionesPermitidas  Valores de ACCIONES_ORDEN (técnico 5.5).
 */

/**
 * @typedef {Object} EventoHistorial  Esquema EventoHistorial.
 * @property {number} id
 * @property {string|null} estadoAnterior  null en el registro inicial.
 * @property {string} estadoNuevo
 * @property {Persona} usuario
 * @property {string} fecha
 * @property {string} comentario
 */

/**
 * @typedef {EventoHistorial & {folio:number}} EventoBitacora  Esquema EventoBitacora (/api/bitacora/).
 */

/**
 * @typedef {Object} Evidencia  Esquema Evidencia.
 * @property {number} id
 * @property {string} imagen  Dirección de la foto bajo /media/.
 * @property {"recepcion"|"entrega"} momento
 * @property {string} fecha
 */

// ---------------------------------------------------------------- Bitácora de seguridad

/**
 * @typedef {Object} RegistroAuditoria  Esquema RegistroAuditoria (técnico 8.6).
 * @property {number} id
 * @property {string} fecha
 * @property {Persona|null} usuario
 * @property {string} usuarioTexto  Lo que se tecleó (logins fallidos) o el nombre de usuario.
 * @property {string} accion        Valor de ACCIONES_AUDITORIA.
 * @property {string} objetoTipo    «app.modelo» o "".
 * @property {string} objetoId
 * @property {Object} detalle       Antes y después, cuando aplica.
 * @property {string|null} ip
 */

// ---------------------------------------------------------------- Dashboard y reportes

/**
 * @typedef {Object} Indicador  Esquema Indicador.
 * @property {string} id
 * @property {string} etiqueta
 * @property {number|null} valor  null: promedio sin datos en el periodo («Sin datos»); 0 es un dato real.
 * @property {"ordenes"|"mxn"|"dias"|"estrellas"} unidad
 * @property {number|null} variacion  0.12 = +12 %. Siempre null en los ocho
 *   indicadores de existencias (documento del frontend 8.1): ordenesAbiertas,
 *   cotizacionesPendientes, listasParaEntregar, fechaVencida, misAbiertas,
 *   misUrgentes, porDiagnosticar y enReparacion.
 */

/**
 * @typedef {Object} Resumen  Esquema Resumen (técnico 11.1).
 * @property {Indicador[]} indicadores
 * @property {{ordenesPorDia?: {fecha:string, valor:number}[], ingresosPorDia?: {fecha:string, valor:number}[], ordenesPorEstado: {estado:string, etiqueta:string, valor:number}[]}} series
 * @property {{folio:number, estadoNuevo:string, usuario:string, fecha:string}[]} actividadReciente
 * @property {string} actualizadoEn
 */

/**
 * @typedef {Object} ReporteOrdenesPorTecnico
 * @property {string} desde
 * @property {string} hasta
 * @property {{tecnico:Persona, recibidas:number, terminadas:number, entregadas:number, abiertas:number}[]} filas
 */

/**
 * @typedef {Object} ReporteTiempoPromedio
 * @property {string} desde
 * @property {string} hasta
 * @property {{tipoEquipo:string, diasPromedio:number, ordenes:number}[]} porTipoEquipo
 * @property {{tecnico:Persona, diasPromedio:number, ordenes:number}[]} porTecnico
 */

/**
 * @typedef {Object} ReporteIngresos
 * @property {string} desde
 * @property {string} hasta
 * @property {number} total
 * @property {number} reparaciones  Órdenes entregadas.
 * @property {number} diagnosticos  Órdenes devueltas.
 * @property {{fecha:string, reparaciones:number, diagnosticos:number, total:number}[]} porDia
 * @property {{metodoPago:string, valor:number}[]} porMetodoPago
 */

/**
 * @typedef {Object} ReporteFallasFrecuentes
 * @property {string} desde
 * @property {string} hasta
 * @property {{categoriaFalla:string, tipoEquipo:string, total:number}[]} filas
 */

/**
 * @typedef {Object} ArchivoDescargado  Resultado de descargar un reporte.
 * @property {Blob} blob
 * @property {string} nombreArchivo  El de Content-Disposition (técnico 11.2).
 */

/**
 * @typedef {Object} Salud  Esquema Salud.
 * @property {string} estado
 * @property {"ok"|"error"} baseDatos
 */

export {};

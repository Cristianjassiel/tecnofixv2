// Íconos por valor de las listas del contrato. Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/icono.md
// Los textos de cada valor están en src/utils/formatos.js.

/** Tipo de equipo (7.2). */
export const ICONOS_TIPO_EQUIPO = Object.freeze({
  celular: "smartphone",
  laptop: "laptop",
  tablet: "tablet",
});

/** Rol del usuario (2.4). */
export const ICONOS_ROL = Object.freeze({
  cliente: "person",
  recepcionista: "support_agent",
  tecnico: "engineering",
  administrador: "admin_panel_settings",
});

/** Acciones de la bitácora de seguridad (7.6, AccionEnum del contrato). */
export const ICONOS_ACCION_AUDITORIA = Object.freeze({
  login_correcto: "login",
  login_fallido: "gpp_bad",
  cuenta_bloqueada: "lock",
  logout: "logout",
  recuperacion_solicitada: "mail",
  contrasena_cambiada: "key",
  usuario_creado: "person_add",
  usuario_editado: "edit",
  usuario_activado: "person_check",
  usuario_desactivado: "person_off",
  precio_cambiado: "price_change",
  servicio_activado: "toggle_on",
  servicio_desactivado: "toggle_off",
  reporte_exportado: "download",
});

/** Indicadores del dashboard (8.1). Sugeridos para las tarjetas. */
export const ICONOS_INDICADOR = Object.freeze({
  ordenesAbiertas: "assignment",
  ingresos: "payments",
  cobradoHoy: "point_of_sale",
  tiempoPromedio: "schedule",
  calificacionPromedio: "star",
  cotizacionesPendientes: "request_quote",
  listasParaEntregar: "task_alt",
  fechaVencida: "event_busy",
  recibidasHoy: "move_to_inbox",
  misAbiertas: "assignment",
  misUrgentes: "priority_high",
  porDiagnosticar: "troubleshoot",
  enReparacion: "build",
  terminadasEnPeriodo: "task_alt",
});

/** Busca un ícono en una tabla; si no está, usa el de respaldo. */
export function iconoDe(tabla, valor, respaldo = "info") {
  return tabla[valor] ?? respaldo;
}

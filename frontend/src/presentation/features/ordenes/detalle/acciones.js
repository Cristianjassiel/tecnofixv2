// Botones de acción de una orden. Dueño: front-flujo-ordenes.
//
// Regla de la ficha 10.2 (y AGENTS.md): los botones salen SOLO de
// orden.accionesPermitidas, que calcula el backend para esa persona y esa orden.
// Aquí nunca se mira el rol ni el estado: este archivo solo dice qué texto e
// ícono lleva cada acción y en qué orden se muestran.
//
// Ejemplo: el administrador solo puede iniciar el diagnóstico; no cotiza, no
// termina ni marca sin reparación (decisión del 11 de diciembre, técnico 9.1).
// Eso no está escrito aquí: llega así en accionesPermitidas.

/** Acciones del personal (modales M1–M9 de 4.3), en el orden en que se muestran. */
export const ACCIONES_DEL_PERSONAL = Object.freeze([
  { accion: "iniciarDiagnostico", modal: "M2", etiqueta: "Iniciar diagnóstico", icono: "troubleshoot", variante: "primario" },
  { accion: "cotizar", modal: "M3", etiqueta: "Enviar cotización", icono: "request_quote", variante: "primario" },
  { accion: "terminar", modal: "M5", etiqueta: "Terminar reparación", icono: "task_alt", variante: "primario" },
  { accion: "entregar", modal: "M6", etiqueta: "Registrar entrega", icono: "handshake", variante: "primario" },
  { accion: "devolver", modal: "M7", etiqueta: "Registrar devolución", icono: "assignment_return", variante: "primario" },
  { accion: "marcarSinReparacion", modal: "M4", etiqueta: "Marcar sin reparación", icono: "block", variante: "secundario" },
  { accion: "registrarGarantia", modal: "M8", etiqueta: "Orden de garantía", icono: "verified_user", variante: "secundario" },
  { accion: "editar", modal: "M1", etiqueta: "Editar orden", icono: "edit", variante: "secundario" },
  { accion: "subirEvidencia", modal: "M9", etiqueta: "Subir evidencia", icono: "add_a_photo", variante: "secundario" },
]);

/**
 * Acciones del cliente en su portal (F7). Aprobar y rechazar se hacen en F8,
 * calificar en F9; F7 solo enlaza a esas pantallas.
 */
export const ACCIONES_DEL_CLIENTE = Object.freeze([
  {
    clave: "revisarCotizacion",
    acciones: ["aprobar", "rechazar"],
    etiqueta: "Revisar cotización",
    icono: "request_quote",
    ruta: (folio) => `/mis-ordenes/${folio}/cotizacion`,
  },
  {
    clave: "calificar",
    acciones: ["calificar"],
    etiqueta: "Calificar",
    icono: "star",
    ruta: (folio) => `/mis-ordenes/${folio}/calificar`,
  },
]);

/** Botones del personal que se muestran: solo los que vienen en accionesPermitidas. */
export function accionesVisibles(accionesPermitidas = [], catalogo = ACCIONES_DEL_PERSONAL) {
  const permitidas = new Set(Array.isArray(accionesPermitidas) ? accionesPermitidas : []);
  return catalogo.filter((boton) => permitidas.has(boton.accion));
}

/** Enlaces del cliente que se muestran: cada uno, si alguna de sus acciones viene permitida. */
export function enlacesDelCliente(accionesPermitidas = []) {
  const permitidas = new Set(Array.isArray(accionesPermitidas) ? accionesPermitidas : []);
  return ACCIONES_DEL_CLIENTE.filter((enlace) => enlace.acciones.some((accion) => permitidas.has(accion)));
}

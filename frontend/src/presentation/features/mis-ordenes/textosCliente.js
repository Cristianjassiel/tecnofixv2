// Textos del portal del cliente. Dueño: front-flujo-ordenes.
// Tono 1.3: claros, en segunda persona y sin tecnicismos.

/** Frase sencilla de cada cambio de estado para el historial del cliente (F7). */
export const FRASES_DEL_HISTORIAL = Object.freeze({
  recibido: "Recibimos tu equipo",
  diagnostico: "Estamos revisando tu equipo",
  revision: "Te enviamos la cotización",
  arreglando: "Tu equipo está en reparación",
  terminado: "Tu equipo está listo para recoger",
  entregado: "Te entregamos tu equipo",
  rechazado: "La reparación no se hará",
  devuelto: "Te devolvimos tu equipo sin reparar",
});

/** Frase de un evento del historial (LineaDeTiempo, variante «cliente»). */
export function fraseDelHistorial(evento) {
  return FRASES_DEL_HISTORIAL[evento?.estadoNuevo] ?? "Tu orden cambió";
}

/** Aviso de F6 cuando hay una cotización por revisar (4.7, F6). */
export const AVISO_COTIZACION_POR_REVISAR = "Tienes una cotización por revisar";

/**
 * ¿La tarjeta de F6 lleva el aviso de cotización por revisar?
 * El listado (OrdenCorta) no trae la cotización ni accionesPermitidas; el estado
 * «revision» es justamente «cotización enviada, esperando la respuesta del
 * cliente» (técnico 9.1). El aviso solo informa y lleva a F8, donde los botones
 * de aprobar y rechazar salen de accionesPermitidas.
 */
export function tieneCotizacionPorRevisar(orden) {
  return orden?.estado === "revision";
}

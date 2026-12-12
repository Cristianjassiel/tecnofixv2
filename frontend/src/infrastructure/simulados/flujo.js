// Flujo de órdenes simulado. Dueño: front-arquitecto.
//
// Reproduce el flujo del backend (técnico 9.1 y 9.2, contratos.md 4.4 a 4.6):
// la misma tabla TRANSICIONES y el mismo cálculo de accionesPermitidas. Si
// difieren, las pantallas funcionan con datos simulados y fallan con la API.
//
// Reglas que la tabla 9.1 no fija, decididas por Cristian (duda A3, técnico 1.4.5):
// (a) El administrador puede iniciar el diagnóstico, cotizar, terminar y marcar
//     sin reparación en cualquier orden. Los demás: solo el técnico asignado.
// (b) Sin técnico asignado no se inicia el diagnóstico: primero se asigna con
//     «editar». Sin técnico, «iniciarDiagnostico» no aparece para nadie.
// (c) «subirEvidencia» se permite en cualquier estado.
// (d) Una orden de garantía no genera otra garantía, y cada orden original
//     admite una sola.
// (e) Una orden de garantía cotizada lleva cargoDiagnostico 0 (técnico 9.3).

import { ACCIONES_ORDEN, ESTADOS_CERRADOS } from "../../domain/entidades/opciones.js";
import { puede } from "../../domain/auth/permisos.js";
import { fechaEnMexico, hoyEnMexico, sumarDias } from "../../domain/rules/fechas.js";

/** Tabla TRANSICIONES de flujo.py: «de→a» → permiso. */
export const TRANSICIONES = Object.freeze({
  "recibido→diagnostico": "ordenes:diagnosticar",
  "diagnostico→revision": "ordenes:cotizar",
  "revision→arreglando": "ordenes:aprobar",
  "revision→rechazado": "ordenes:aprobar",
  "arreglando→terminado": "ordenes:terminar",
  "terminado→entregado": "ordenes:entregar",
  "diagnostico→rechazado": "ordenes:diagnosticar",
  "rechazado→devuelto": "ordenes:devolver",
});

/** Acciones que cambian el estado: acción → [de, a] (tabla 9.1). */
export const TRANSICION_DE_ACCION = Object.freeze({
  iniciarDiagnostico: ["recibido", "diagnostico"],
  cotizar: ["diagnostico", "revision"],
  aprobar: ["revision", "arreglando"],
  rechazar: ["revision", "rechazado"],
  terminar: ["arreglando", "terminado"],
  entregar: ["terminado", "entregado"],
  marcarSinReparacion: ["diagnostico", "rechazado"],
  devolver: ["rechazado", "devuelto"],
});

/** Permiso de cada acción (tabla 9.1 y matriz 7.2). */
export const PERMISO_DE_ACCION = Object.freeze({
  editar: "ordenes:editar",
  iniciarDiagnostico: "ordenes:diagnosticar",
  cotizar: "ordenes:cotizar",
  aprobar: "ordenes:aprobar",
  rechazar: "ordenes:aprobar",
  terminar: "ordenes:terminar",
  entregar: "ordenes:entregar",
  marcarSinReparacion: "ordenes:diagnosticar",
  devolver: "ordenes:devolver",
  calificar: "ordenes:calificar",
  registrarGarantia: "ordenes:garantia",
  subirEvidencia: "evidencias:subir",
});

/** Acciones que solo hace el técnico asignado o el administrador (regla a). */
const ACCIONES_DEL_TECNICO = ["iniciarDiagnostico", "cotizar", "terminar", "marcarSinReparacion"];
/** Acciones que solo hace el cliente dueño de la orden. */
const ACCIONES_DEL_DUENO = ["aprobar", "rechazar", "calificar"];

export function estaCerrada(orden) {
  return ESTADOS_CERRADOS.includes(orden.estado);
}

/** Cliente dueño de una orden (por su equipo). */
export function clienteDeOrden(datos, orden) {
  const equipo = datos.equipos.find((e) => e.id === orden.equipoId);
  return datos.clientes.find((c) => c.id === equipo.clienteId);
}

/**
 * ¿Está en garantía? Entregada y dentro de sus días de garantía, contados en
 * hora de México desde el día de la entrega; el último día cuenta
 * (OrdenServicio.en_garantia). Una devuelta nunca tiene garantía.
 */
export function enGarantia(orden, ahora = new Date()) {
  if (orden.estado !== "entregado" || !orden.fechaEntrega) return false;
  const ultimoDia = sumarDias(fechaEnMexico(new Date(orden.fechaEntrega)), orden.garantiaDias);
  return hoyEnMexico(ahora) <= ultimoDia;
}

/** ¿La orden ya tiene una orden de garantía ligada? (regla d) */
export function tieneOrdenDeGarantia(datos, orden) {
  return datos.ordenes.some((otra) => otra.ordenOriginal === orden.folio);
}

/** ¿El usuario ve la orden? (ordenes_visibles, técnico 7.3) */
export function esVisible(datos, orden, usuario) {
  if (!usuario) return false;
  switch (usuario.rol) {
    case "cliente":
      return clienteDeOrden(datos, orden).usuarioId === usuario.id;
    case "tecnico":
      return orden.tecnicoId === usuario.id;
    case "recepcionista":
    case "administrador":
      return true;
    default:
      return false;
  }
}

/** Órdenes que ve el usuario (ordenes_visibles). */
export function ordenesVisibles(datos, usuario) {
  return datos.ordenes.filter((orden) => esVisible(datos, orden, usuario));
}

/** ¿Es el usuario el dueño (para aprobar, rechazar y calificar) o el técnico (o admin)? */
export function cumplePropiedad(datos, orden, usuario, accion) {
  if (ACCIONES_DEL_TECNICO.includes(accion)) {
    return usuario.rol === "administrador" || orden.tecnicoId === usuario.id;
  }
  if (ACCIONES_DEL_DUENO.includes(accion)) {
    return clienteDeOrden(datos, orden).usuarioId === usuario.id;
  }
  return true;
}

/**
 * Motivo por el que una acción no se puede hacer ahora, aunque el usuario tenga
 * el permiso y vea la orden. null si sí se puede. El texto es el que se manda
 * en el 409.
 */
export function motivoDeConflicto(datos, orden, accion, ahora = new Date()) {
  const transicion = TRANSICION_DE_ACCION[accion];
  if (transicion) {
    const [de, a] = transicion;
    if (orden.estado !== de || !TRANSICIONES[`${de}→${a}`]) {
      return "La orden no puede pasar a ese estado desde su estado actual.";
    }
  }
  switch (accion) {
    case "editar":
      return estaCerrada(orden) ? "La orden ya está cerrada y no se puede editar." : null;
    case "iniciarDiagnostico":
      return orden.tecnicoId === null
        ? "Asigna un técnico a la orden antes de iniciar el diagnóstico."
        : null;
    case "aprobar":
    case "rechazar":
      return orden.cotizacion?.aprobada === null ? null : "La cotización ya tiene respuesta.";
    case "calificar":
      if (!estaCerrada(orden)) return "Solo se califica una orden entregada o devuelta.";
      return orden.calificacion ? "Esta orden ya tiene calificación." : null;
    case "registrarGarantia":
      if (orden.estado !== "entregado") return "Solo una orden entregada puede tener garantía.";
      if (orden.ordenOriginal !== null) return "Una orden de garantía no genera otra garantía.";
      if (tieneOrdenDeGarantia(datos, orden)) return "Esta orden ya tiene una orden de garantía.";
      if (!enGarantia(orden, ahora)) return "La garantía de esta orden ya venció.";
      return null;
    default:
      return null;
  }
}

/**
 * accionesPermitidas(orden, usuario): lista, sin repetidos y en el orden de la
 * tabla 9.2, de lo que el usuario puede hacer ahora sobre la orden.
 */
export function accionesPermitidas(datos, orden, usuario, ahora = new Date()) {
  if (!usuario || !esVisible(datos, orden, usuario)) return [];
  return ACCIONES_ORDEN.filter(
    (accion) =>
      puede(usuario.rol, PERMISO_DE_ACCION[accion]) &&
      cumplePropiedad(datos, orden, usuario, accion) &&
      motivoDeConflicto(datos, orden, accion, ahora) === null,
  );
}

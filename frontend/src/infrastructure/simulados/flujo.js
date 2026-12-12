// Flujo de órdenes simulado. Dueño: front-arquitecto.
//
// Reproduce el flujo del backend (técnico 9.1 a 9.3, contratos.md 4.4 a 4.6 y
// backend/apps/ordenes/flujo.py): la misma tabla TRANSICIONES, las mismas
// condiciones de propiedad y el mismo cálculo de accionesPermitidas. Si
// difieren, las pantallas funcionan con datos simulados y fallan con la API.
//
// Reglas del backend (documento del frontend 1.3.1, sección 11; técnico 1.4.6,
// 9.1 y 9.3), que reemplazan a la decisión A3 del 9 de diciembre:
// - Iniciar el diagnóstico: el técnico asignado o el administrador, aunque la
//   orden no tenga técnico asignado.
// - Cotizar, terminar y marcar sin reparación: solo el técnico asignado. El
//   administrador tiene el permiso del rol, pero recibe 403 con
//   MENSAJE_SOLO_TECNICO_ASIGNADO y la acción no le aparece.
// - Aprobar y rechazar: solo el cliente dueño.
// - Subir evidencia: con el permiso del rol, en cualquier estado (flujo.py).
// - Garantía: con el permiso del rol, si la orden está entregada y en garantía.
//   No hay límite de garantías por orden original, y una orden de garantía
//   entregada y en garantía también puede tener la suya.
// - Una orden de garantía cotizada lleva cargoDiagnostico 0 (técnico 9.3).

import { ACCIONES_ORDEN, ESTADOS_CERRADOS } from "../../domain/entidades/opciones.js";
import { CODIGOS_ERROR } from "../../domain/entidades/errores.js";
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

/** Acciones que cambian el estado: acción → [de, a] (ACCION_DE_TRANSICION). */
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

/** Condición extra de propiedad de cada transición (CONDICION_DE_TRANSICION de flujo.py). */
export const CONDICIONES = Object.freeze({
  SOLO_TECNICO_ASIGNADO: "soloTecnicoAsignado",
  TECNICO_ASIGNADO_O_ADMINISTRADOR: "tecnicoAsignadoOAdministrador",
  SOLO_DUENO: "soloDueno",
});

export const CONDICION_DE_TRANSICION = Object.freeze({
  "recibido→diagnostico": CONDICIONES.TECNICO_ASIGNADO_O_ADMINISTRADOR,
  "diagnostico→revision": CONDICIONES.SOLO_TECNICO_ASIGNADO,
  "revision→arreglando": CONDICIONES.SOLO_DUENO,
  "revision→rechazado": CONDICIONES.SOLO_DUENO,
  "arreglando→terminado": CONDICIONES.SOLO_TECNICO_ASIGNADO,
  "diagnostico→rechazado": CONDICIONES.SOLO_TECNICO_ASIGNADO,
});

/** Mensajes de flujo.py y de apps/core/errores.py. */
export const MENSAJE_TRANSICION_INVALIDA = "La orden no puede pasar a ese estado desde su estado actual.";
export const MENSAJE_SOLO_TECNICO_ASIGNADO = "Solo el técnico asignado puede hacer este paso.";

export function estaCerrada(orden) {
  return ESTADOS_CERRADOS.includes(orden.estado);
}

/** Cliente dueño de una orden (por su equipo). */
export function clienteDeOrden(datos, orden) {
  const equipo = datos.equipos.find((e) => e.id === orden.equipoId);
  return datos.clientes.find((c) => c.id === equipo.clienteId);
}

export function esTecnicoAsignado(orden, usuario) {
  return orden.tecnicoId !== null && orden.tecnicoId === usuario.id;
}

export function esDueno(datos, orden, usuario) {
  return clienteDeOrden(datos, orden).usuarioId === usuario.id;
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

/** ¿El usuario ve la orden? (ordenes_visibles, técnico 7.3) */
export function esVisible(datos, orden, usuario) {
  if (!usuario) return false;
  switch (usuario.rol) {
    case "cliente":
      return esDueno(datos, orden, usuario);
    case "tecnico":
      return orden.tecnicoId === usuario.id;
    case "recepcionista":
    case "administrador":
      return true;
    default:
      return false; // sin rol: ninguna
  }
}

/** Órdenes que ve el usuario (ordenes_visibles). */
export function ordenesVisibles(datos, usuario) {
  return datos.ordenes.filter((orden) => esVisible(datos, orden, usuario));
}

/** ¿Cumple el usuario la condición de propiedad de la transición? (cumple_condicion) */
export function cumpleCondicion(datos, orden, usuario, transicion) {
  switch (CONDICION_DE_TRANSICION[transicion]) {
    case CONDICIONES.SOLO_TECNICO_ASIGNADO:
      return esTecnicoAsignado(orden, usuario);
    case CONDICIONES.TECNICO_ASIGNADO_O_ADMINISTRADOR:
      return esTecnicoAsignado(orden, usuario) || usuario.rol === "administrador";
    case CONDICIONES.SOLO_DUENO:
      return esDueno(datos, orden, usuario);
    default:
      return true;
  }
}

/**
 * validar_accion de flujo.py, sin lanzar: revisa que el usuario pueda hacer la
 * transición «accion» sobre la orden. Devuelve null si puede, o el error que
 * responde la API: 409 si la orden no está en el estado de origen; 403 si el
 * rol no tiene el permiso o no cumple la condición de propiedad.
 * @returns {{codigo: string, mensaje?: string}|null}
 */
export function revisarTransicion(datos, orden, accion, usuario) {
  const [de, a] = TRANSICION_DE_ACCION[accion];
  const transicion = `${de}→${a}`;
  if (orden.estado !== de) {
    return { codigo: CODIGOS_ERROR.CONFLICTO, mensaje: MENSAJE_TRANSICION_INVALIDA };
  }
  if (!puede(usuario.rol, TRANSICIONES[transicion])) return { codigo: CODIGOS_ERROR.SIN_PERMISO };
  if (!cumpleCondicion(datos, orden, usuario, transicion)) {
    return { codigo: CODIGOS_ERROR.SIN_PERMISO, mensaje: MENSAJE_SOLO_TECNICO_ASIGNADO };
  }
  return null;
}

/**
 * accionesPermitidas(orden, usuario): lista, sin repetidos y en el orden de la
 * tabla 9.2, de lo que el usuario puede hacer ahora sobre la orden
 * (acciones_permitidas de flujo.py).
 */
export function accionesPermitidas(datos, orden, usuario, ahora = new Date()) {
  if (!usuario || !esVisible(datos, orden, usuario)) return [];
  const rol = usuario.rol;
  const acciones = new Set();
  if (puede(rol, "ordenes:editar") && !estaCerrada(orden)) acciones.add("editar");
  for (const [accion, [de, a]] of Object.entries(TRANSICION_DE_ACCION)) {
    if (de !== orden.estado) continue;
    const transicion = `${de}→${a}`;
    if (puede(rol, TRANSICIONES[transicion]) && cumpleCondicion(datos, orden, usuario, transicion)) {
      acciones.add(accion);
    }
  }
  if (
    puede(rol, "ordenes:calificar") &&
    esDueno(datos, orden, usuario) &&
    estaCerrada(orden) &&
    !orden.calificacion
  ) {
    acciones.add("calificar");
  }
  if (puede(rol, "ordenes:garantia") && enGarantia(orden, ahora)) acciones.add("registrarGarantia");
  if (puede(rol, "evidencias:subir")) acciones.add("subirEvidencia");
  return ACCIONES_ORDEN.filter((accion) => acciones.has(accion));
}

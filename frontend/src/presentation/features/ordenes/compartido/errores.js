// Qué hace cada pantalla del flujo con un error de la API. Dueño: front-flujo-ordenes.
//
// Ficha 10.2: un 409 (transición inválida, ya calificada) muestra el mensaje de
// la API y recarga la orden, porque otra persona pudo haberla cambiado. Lo mismo
// pasa con un 403 o un 404 al actuar: la orden ya no está como la persona la veía.
// Los errores por campo (400) se quedan en el formulario. Lo demás se muestra
// arriba del formulario, sin perder lo escrito, para que se pueda reintentar.

import { CODIGOS_ERROR, MENSAJES_ERROR, esErrorApi } from "../../../../domain/entidades/errores.js";

export const DESTINOS_DE_ERROR = Object.freeze({
  /** Errores por campo: se muestran en el formulario. */
  campos: "campos",
  /** La orden cambió: se cierra el modal, se muestra el mensaje y se recarga. */
  recargar: "recargar",
  /** Cualquier otro: aviso arriba del formulario; la persona puede reintentar. */
  general: "general",
});

const CODIGOS_QUE_RECARGAN = [CODIGOS_ERROR.CONFLICTO, CODIGOS_ERROR.SIN_PERMISO, CODIGOS_ERROR.NO_ENCONTRADO];

/** Clasifica un error de una acción sobre la orden. */
export function clasificarError(error) {
  if (!esErrorApi(error)) return DESTINOS_DE_ERROR.general;
  if (error.codigo === CODIGOS_ERROR.VALIDACION) {
    const porCampo = Object.keys(error.errores ?? {}).filter((campo) => campo !== "general");
    return porCampo.length ? DESTINOS_DE_ERROR.campos : DESTINOS_DE_ERROR.general;
  }
  if (CODIGOS_QUE_RECARGAN.includes(error.codigo)) return DESTINOS_DE_ERROR.recargar;
  return DESTINOS_DE_ERROR.general;
}

/** Mensaje para la persona: el de la API o, si no hay, el genérico. */
export function mensajeDeError(error) {
  if (esErrorApi(error)) return error.errores?.general ?? error.mensaje;
  return MENSAJES_ERROR.DESCONOCIDO;
}

/** ¿La API dijo que no existe o que no es del usuario? (E2) */
export function esNoEncontrado(error) {
  return esErrorApi(error) && error.codigo === CODIGOS_ERROR.NO_ENCONTRADO;
}

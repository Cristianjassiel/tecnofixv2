// Rutas con identificador. Dueño: front-integrador-api.

import { CODIGOS_ERROR, crearErrorApi } from "../../domain/entidades/errores.js";

/**
 * Ruta de un registro: rutaDe("/api/ordenes/", 1001, "cotizar") →
 * «/api/ordenes/1001/cotizar/».
 *
 * El identificador (id o folio) puede venir de la dirección del navegador. Si
 * no es un número no se arma la ruta: con «..» la petición llegaría a otro
 * endpoint. Responde el mismo 404 que da la API (y los datos simulados).
 */
export function rutaDe(base, identificador, accion) {
  const texto = String(identificador ?? "").trim();
  if (!/^\d+$/.test(texto)) throw crearErrorApi(CODIGOS_ERROR.NO_ENCONTRADO);
  return accion ? `${base}${texto}/${accion}/` : `${base}${texto}/`;
}

// Carga de una orden del cliente y su estado «no encontrada». Dueño: front-flujo-ordenes.

import { createElement } from "react";

import { crearErrorApi, CODIGOS_ERROR } from "../../../domain/entidades/errores.js";
import OrdenNoEncontradaGeneral from "../ordenes/compartido/OrdenNoEncontrada.jsx";

/** Orden y su historial (F7). */
export async function cargarDetalleDelCliente(ordenes, folio) {
  if (!folio) throw crearErrorApi(CODIGOS_ERROR.NO_ENCONTRADO);
  const [orden, historial] = await Promise.all([
    ordenes.obtenerOrden(folio),
    ordenes.listarHistorial(folio, { porPagina: 100 }),
  ]);
  return { orden, historial: historial.items };
}

/** Solo la orden (F8 y F9). */
export async function cargarOrdenDelCliente(ordenes, folio) {
  if (!folio) throw crearErrorApi(CODIGOS_ERROR.NO_ENCONTRADO);
  return ordenes.obtenerOrden(folio);
}

/** Folio inexistente o de otro cliente: el mismo mensaje (la API responde 404 en ambos). */
export function OrdenNoEncontrada() {
  return createElement(OrdenNoEncontradaGeneral, { volverA: "/mis-ordenes", textoVolver: "Ir a mis órdenes" });
}

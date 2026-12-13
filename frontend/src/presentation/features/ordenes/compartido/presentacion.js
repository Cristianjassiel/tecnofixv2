// Ayudas de presentación del flujo de órdenes. Dueño: front-flujo-ordenes.
//
// Aquí no hay reglas de negocio: las acciones, la garantía y los totales los manda
// la API. Solo hay lo que el documento del frontend pide pintar:
// - 7.5: la fecha estimada va en «peligro» si ya pasó y la orden sigue abierta.
// - Textos de las opciones (de utils/formatos.js, de Diseño UI).

import { ESTADOS_CERRADOS } from "../../../../domain/entidades/opciones.js";
import { hoyEnMexico } from "../../../../domain/rules/fechas.js";
import {
  ETIQUETAS_CATEGORIA_FALLA,
  ETIQUETAS_ESTADO_ORDEN,
  ETIQUETAS_METODO_PAGO,
  ETIQUETAS_MOMENTO_EVIDENCIA,
  ETIQUETAS_PRIORIDAD,
  etiquetaEspecialidad,
  etiquetaTipoEquipo,
  opcionesDe,
} from "../../../../utils/formatos.js";

/** Opciones con texto de cada lista que usan los formularios del flujo. */
export const OPCIONES = Object.freeze({
  categoriaFalla: opcionesDe(ETIQUETAS_CATEGORIA_FALLA),
  prioridad: opcionesDe(ETIQUETAS_PRIORIDAD),
  metodoPago: opcionesDe(ETIQUETAS_METODO_PAGO),
  momento: opcionesDe(ETIQUETAS_MOMENTO_EVIDENCIA),
  estado: opcionesDe(ETIQUETAS_ESTADO_ORDEN),
});

/**
 * Tabla 7.5: ¿la fecha estimada ya pasó y la orden sigue abierta?
 * Las fechas «AAAA-MM-DD» se comparan como texto, sin convertir de zona (5.3).
 */
export function entregaVencida(orden, hoy = hoyEnMexico()) {
  if (!orden?.fechaEntregaEstimada) return false;
  return orden.fechaEntregaEstimada < hoy && !ESTADOS_CERRADOS.includes(orden.estado);
}

/** «Samsung Galaxy A54». */
export function nombreDelEquipo(equipo) {
  if (!equipo) return "";
  return [equipo.marca, equipo.modelo].filter(Boolean).join(" ");
}

/** «Celular Samsung Galaxy A54». */
export function descripcionDelEquipo(equipo) {
  if (!equipo) return "";
  return `${etiquetaTipoEquipo(equipo.tipo)} ${nombreDelEquipo(equipo)}`.trim();
}

/** Opción del selector de técnico: nombre, especialidad y órdenes abiertas (6.8). */
export function opcionDeTecnico(tecnico) {
  const abiertas = tecnico.ordenesAbiertas === 1 ? "1 orden abierta" : `${tecnico.ordenesAbiertas} órdenes abiertas`;
  return {
    valor: String(tecnico.id),
    etiqueta: `${tecnico.nombre} · ${etiquetaEspecialidad(tecnico.especialidad)} · ${abiertas}`,
  };
}

/** El folio de la ruta, como número, o null si no es un folio. */
export function folioDeRuta(texto) {
  if (typeof texto !== "string" || !/^\d{1,9}$/.test(texto)) return null;
  const folio = Number(texto);
  return folio > 0 ? folio : null;
}

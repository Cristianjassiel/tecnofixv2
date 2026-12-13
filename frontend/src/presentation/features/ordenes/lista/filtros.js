// Filtros de la lista de órdenes (F2) en la dirección. Dueño: front-flujo-ordenes.
//
// Tabla 6.19: los filtros se guardan en la URL para que sobrevivan a la recarga,
// y así los enlaces del dashboard (8.1) abren la lista ya filtrada.
// Los nombres de los parámetros son los mismos de la API (técnico 9.3):
//   q, estado (se repite), tecnico, prioridad, desde, hasta, vencidas=1,
//   orden (fechaRecepcion, folio, prioridad, fechaEntregaEstimada; con «-»
//   delante es descendente) y pagina.
// Lo que llega mal escrito en la dirección se ignora: la lista nunca se rompe
// por un enlace viejo o editado a mano.

import { ESTADOS_CERRADOS, ESTADOS_ORDEN, PRIORIDADES, valoresDe } from "../../../../domain/entidades/opciones.js";
import { esFechaValida } from "../../../../domain/rules/fechas.js";

export const ESTADOS = valoresDe(ESTADOS_ORDEN);
export const ESTADOS_ABIERTOS = ESTADOS.filter((estado) => !ESTADOS_CERRADOS.includes(estado));

/** Campos por los que se puede ordenar la lista (7.5 y técnico 9.3). */
export const CAMPOS_ORDENABLES = Object.freeze(["folio", "prioridad", "fechaRecepcion", "fechaEntregaEstimada"]);

/** Orden por defecto (7.5): la más reciente primero. */
export const ORDEN_POR_DEFECTO = "-fechaRecepcion";

export const MAXIMO_Q = 100;

/** Filtros vacíos. */
export const FILTROS_VACIOS = Object.freeze({
  q: "",
  estado: [],
  tecnico: null,
  prioridad: null,
  desde: null,
  hasta: null,
  vencidas: false,
  orden: ORDEN_POR_DEFECTO,
  pagina: 1,
});

function enteroPositivo(texto) {
  if (typeof texto !== "string" || !/^\d{1,9}$/.test(texto)) return null;
  const numero = Number(texto);
  return numero > 0 ? numero : null;
}

/**
 * Lee los filtros de la dirección.
 * @param {URLSearchParams} parametros
 */
export function leerFiltros(parametros) {
  const q = (parametros.get("q") ?? "").trim().slice(0, MAXIMO_Q);
  const estado = [...new Set(parametros.getAll("estado").filter((valor) => ESTADOS.includes(valor)))];
  const prioridad = parametros.get("prioridad");
  const desde = parametros.get("desde");
  const hasta = parametros.get("hasta");
  const orden = parametros.get("orden");
  const campoDeOrden = orden?.replace(/^-/, "");
  return {
    q,
    estado,
    tecnico: enteroPositivo(parametros.get("tecnico")),
    prioridad: valoresDe(PRIORIDADES).includes(prioridad) ? prioridad : null,
    desde: esFechaValida(desde) ? desde : null,
    hasta: esFechaValida(hasta) ? hasta : null,
    vencidas: parametros.get("vencidas") === "1",
    orden: CAMPOS_ORDENABLES.includes(campoDeOrden) ? orden : ORDEN_POR_DEFECTO,
    pagina: enteroPositivo(parametros.get("pagina")) ?? 1,
  };
}

/**
 * Escribe los filtros en la dirección. Solo aparecen los que tienen valor, y el
 * orden y la página solo si no son los de por defecto.
 * @returns {URLSearchParams}
 */
export function escribirFiltros(filtros) {
  const completos = { ...FILTROS_VACIOS, ...filtros };
  const parametros = new URLSearchParams();
  if (completos.q) parametros.set("q", completos.q);
  for (const estado of ESTADOS) {
    if (completos.estado.includes(estado)) parametros.append("estado", estado);
  }
  if (completos.tecnico) parametros.set("tecnico", String(completos.tecnico));
  if (completos.prioridad) parametros.set("prioridad", completos.prioridad);
  if (completos.desde) parametros.set("desde", completos.desde);
  if (completos.hasta) parametros.set("hasta", completos.hasta);
  if (completos.vencidas) parametros.set("vencidas", "1");
  if (completos.orden && completos.orden !== ORDEN_POR_DEFECTO) parametros.set("orden", completos.orden);
  if (completos.pagina && completos.pagina > 1) parametros.set("pagina", String(completos.pagina));
  return parametros;
}

/** Dirección de la lista con estos filtros: «/ordenes?estado=revision». */
export function rutaDeLista(filtros = {}) {
  const busqueda = escribirFiltros(filtros).toString();
  return busqueda ? `/ordenes?${busqueda}` : "/ordenes";
}

/** Lo que se manda al caso de uso listarOrdenes (sin vacíos). */
export function filtrosParaLaApi(filtros) {
  const resultado = { orden: filtros.orden ?? ORDEN_POR_DEFECTO, pagina: filtros.pagina ?? 1 };
  if (filtros.q) resultado.q = filtros.q;
  if (filtros.estado?.length) resultado.estado = [...filtros.estado];
  if (filtros.tecnico) resultado.tecnico = filtros.tecnico;
  if (filtros.prioridad) resultado.prioridad = filtros.prioridad;
  if (filtros.desde) resultado.desde = filtros.desde;
  if (filtros.hasta) resultado.hasta = filtros.hasta;
  if (filtros.vencidas) resultado.vencidas = 1;
  return resultado;
}

/** ¿Hay algún filtro puesto (sin contar orden y página)? */
export function hayFiltros(filtros) {
  return Boolean(
    filtros.q ||
      filtros.estado?.length ||
      filtros.tecnico ||
      filtros.prioridad ||
      filtros.desde ||
      filtros.hasta ||
      filtros.vencidas,
  );
}

/** Cambia filtros y vuelve a la primera página (otra búsqueda, otras páginas). */
export function cambiarFiltros(actuales, cambios) {
  return { ...actuales, ...cambios, pagina: 1 };
}

// ---------------------------------------------------------------- Atajos rápidos (4.7, F2)

function mismosEstados(a, b) {
  return a.length === b.length && a.every((estado) => b.includes(estado));
}

/**
 * Chips de F2. Cada uno pone su filtro al activarse y lo quita al apagarse.
 * «Listas para entregar» usa el mismo filtro que la tarjeta listasParaEntregar
 * del dashboard (8.1): terminadas y rechazadas, que esperan a que el cliente
 * recoja el equipo.
 */
export const ATAJOS = Object.freeze([
  {
    clave: "listas",
    etiqueta: "Listas para entregar",
    icono: "task_alt",
    activo: (filtros) => mismosEstados(filtros.estado, ["terminado", "rechazado"]),
    activar: () => ({ estado: ["terminado", "rechazado"] }),
    apagar: () => ({ estado: [] }),
  },
  {
    clave: "aprobacion",
    etiqueta: "Esperando aprobación",
    icono: "request_quote",
    activo: (filtros) => mismosEstados(filtros.estado, ["revision"]),
    activar: () => ({ estado: ["revision"] }),
    apagar: () => ({ estado: [] }),
  },
  {
    clave: "urgentes",
    etiqueta: "Urgentes",
    icono: "priority_high",
    activo: (filtros) => filtros.prioridad === "urgente",
    activar: () => ({ prioridad: "urgente" }),
    apagar: () => ({ prioridad: null }),
  },
  {
    clave: "vencidas",
    etiqueta: "Fecha vencida",
    icono: "event_busy",
    activo: (filtros) => filtros.vencidas,
    activar: () => ({ vencidas: true }),
    apagar: () => ({ vencidas: false }),
  },
]);

/** Filtros después de prender o apagar un atajo. */
export function alternarAtajo(filtros, clave) {
  const atajo = ATAJOS.find((actual) => actual.clave === clave);
  if (!atajo) return filtros;
  const cambios = atajo.activo(filtros) ? atajo.apagar() : atajo.activar();
  return cambiarFiltros(filtros, cambios);
}

// ---------------------------------------------------------------- Atajo del folio exacto

/**
 * Si lo escrito es un folio exacto («1004» o «#1004»), devuelve el número.
 * F2: con Enter abre el detalle. La pantalla confirma con la API que la orden
 * existe antes de abrirla (un número también puede ser parte de un IMEI).
 */
export function folioExacto(texto) {
  const limpio = String(texto ?? "").trim();
  const partes = /^#?(\d{1,9})$/.exec(limpio);
  if (!partes) return null;
  const folio = Number(partes[1]);
  return folio > 0 ? folio : null;
}

// Destinos de enlace de las tarjetas del dashboard (documento del frontend, 8.1).
// Dueño: front-flujo-ordenes. Los consume front-dashboard.
//
// Solo están los indicadores que llevan a pantallas de este módulo (la lista de
// órdenes F2 y el panel del técnico F5). Los que van a /reportes (ingresos y
// tiempoPromedio) son de Dashboard, y cobradoHoy y calificacionPromedio no llevan
// enlace (8.1).
//
// Cada destino trae el permiso que pide abrirlo: 8.1 dice que una tarjeta solo
// lleva enlace si el rol que la ve tiene ese permiso (matriz 7.2 del backend).
//
// Uso en el dashboard:
//   import { destinoDeIndicador } from "../ordenes/destinosDeEnlace.js";
//   const destino = destinoDeIndicador(indicador.id);       // { ruta, permiso } o null
//   if (destino && puede(destino.permiso)) <Link to={destino.ruta}>…
//
// No cambia sin avisar al orquestador: Dashboard ya depende de estas rutas.

import { fechaIsoEnMexico } from "../../../utils/formatos.js";
import { ESTADOS_ABIERTOS, rutaDeLista } from "./lista/filtros.js";

const PERMISO_LISTA = "ordenes:ver";
const PERMISO_PANEL_TECNICO = "ordenes:diagnosticar";

const panelDelTecnico = () => ({ ruta: "/tecnico", permiso: PERMISO_PANEL_TECNICO });

/**
 * Indicador → función que arma el destino. «hoy» es la fecha de hoy en hora de
 * México, «AAAA-MM-DD» (8.1, recibidasHoy).
 */
export const DESTINOS_DE_INDICADORES = Object.freeze({
  // «/ordenes sin filtro de cerradas»: todas las abiertas.
  ordenesAbiertas: () => ({ ruta: rutaDeLista({ estado: ESTADOS_ABIERTOS }), permiso: PERMISO_LISTA }),
  cotizacionesPendientes: () => ({ ruta: rutaDeLista({ estado: ["revision"] }), permiso: PERMISO_LISTA }),
  listasParaEntregar: () => ({
    ruta: rutaDeLista({ estado: ["terminado", "rechazado"] }),
    permiso: PERMISO_LISTA,
  }),
  fechaVencida: () => ({ ruta: rutaDeLista({ vencidas: true }), permiso: PERMISO_LISTA }),
  recibidasHoy: ({ hoy }) => ({ ruta: rutaDeLista({ desde: hoy, hasta: hoy }), permiso: PERMISO_LISTA }),
  misAbiertas: panelDelTecnico,
  misUrgentes: panelDelTecnico,
  porDiagnosticar: panelDelTecnico,
  enReparacion: panelDelTecnico,
  terminadasEnPeriodo: panelDelTecnico,
});

/**
 * Destino de una tarjeta del dashboard, o null si no es de este módulo.
 * @param {string} idIndicador  Indicador.id de la API.
 * @param {{hoy?: string}} [opciones]  Por defecto, hoy en hora de México.
 * @returns {{ruta: string, permiso: string}|null}
 */
export function destinoDeIndicador(idIndicador, { hoy = fechaIsoEnMexico() } = {}) {
  const armar = DESTINOS_DE_INDICADORES[idIndicador];
  return armar ? armar({ hoy }) : null;
}

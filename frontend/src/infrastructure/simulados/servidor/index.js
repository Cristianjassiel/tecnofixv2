// Backend simulado: junta los módulos y comparte un solo estado. Responde de
// forma síncrona; la latencia y las fallas las agrega repositorios.js.
// Dueño: front-arquitecto.

import { crearEstadoSimulado } from "../estado.js";
import { crearAutenticacionSimulada } from "./autenticacion.js";
import { crearCatalogoSimulado } from "./catalogo.js";
import { crearClientesSimulados } from "./clientes.js";
import { crearContexto } from "./contexto.js";
import { crearOrdenesSimuladas } from "./ordenes.js";
import { crearReportesSimulados } from "./reportes.js";
import { crearUsuariosSimulados } from "./usuarios.js";

/**
 * @param {{
 *   almacen?: Storage|null,
 *   ahora?: () => Date,
 *   duracionSesionMinutos?: number,
 *   mostrarEnlaces?: boolean,
 * }} [opciones]
 */
export function crearServidorSimulado(opciones = {}) {
  const estado = crearEstadoSimulado({ almacen: opciones.almacen, ahora: opciones.ahora });
  const ctx = crearContexto(estado, opciones);
  const autenticacion = crearAutenticacionSimulada(ctx);
  return {
    estado,
    controlesDeSesion: autenticacion.controles,
    sesion: autenticacion.sesion,
    auditoria: autenticacion.auditoria,
    ...crearClientesSimulados(ctx),
    ...crearCatalogoSimulado(ctx),
    ...crearUsuariosSimulados(ctx),
    ...crearOrdenesSimuladas(ctx),
    ...crearReportesSimulados(ctx),
  };
}

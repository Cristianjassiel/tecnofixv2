// Clientes, equipos, catálogo, usuarios y técnicos (técnico 8.5 y 10;
// contratos.md 5.1 a 5.3). Dueño: front-integrador-api.
//
// Los filtros ya traen los nombres del contrato (q, pagina, porPagina, orden,
// tipoEquipo...) y viajan tal cual; el cliente HTTP quita los vacíos.

import { rutaDe } from "./rutas.js";

const CLIENTES = "/api/clientes/";
const EQUIPOS = "/api/equipos/";
const SERVICIOS = "/api/servicios/";
const ACCESORIOS = "/api/accesorios/";
const USUARIOS = "/api/usuarios/";
const TECNICOS = "/api/tecnicos/";

/** Operaciones comunes de un recurso: listar, obtener, crear y editar (PATCH). */
function operacionesBasicas(cliente, base) {
  return {
    listar: async (filtros) => cliente.get(base, filtros),
    obtener: async (id) => cliente.get(rutaDe(base, id)),
    crear: async (datos) => cliente.post(base, datos),
    editar: async (id, datos) => cliente.patch(rutaDe(base, id), datos),
  };
}

/** Clientes y equipos: se eliminan y tienen historial de órdenes. */
function conBorradoYOrdenes(cliente, base) {
  return {
    ...operacionesBasicas(cliente, base),
    eliminar: async (id) => cliente.eliminar(rutaDe(base, id)),
    listarOrdenes: async (id, paginacion) => cliente.get(rutaDe(base, id, "ordenes"), paginacion),
  };
}

/** Servicios y usuarios: no se eliminan, se activan y desactivan. */
function conActivacion(cliente, base) {
  return {
    ...operacionesBasicas(cliente, base),
    activar: async (id) => cliente.post(rutaDe(base, id, "activar")),
    desactivar: async (id) => cliente.post(rutaDe(base, id, "desactivar")),
  };
}

export function crearRepositoriosDeGestion(cliente) {
  return {
    clientes: conBorradoYOrdenes(cliente, CLIENTES),
    equipos: conBorradoYOrdenes(cliente, EQUIPOS),
    servicios: conActivacion(cliente, SERVICIOS),
    accesorios: {
      /** Lista simple, sin paginación. */
      listar: async () => cliente.get(ACCESORIOS),
    },
    usuarios: conActivacion(cliente, USUARIOS),
    tecnicos: {
      listar: async (paginacion) => cliente.get(TECNICOS, paginacion),
    },
  };
}

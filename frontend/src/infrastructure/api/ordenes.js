// Órdenes, bitácora de órdenes y bitácora de seguridad (técnico 8.6 y 9;
// contratos.md 5.1 y 5.4). Dueño: front-integrador-api.
//
// Las acciones responden la orden completa ya actualizada, con sus
// accionesPermitidas nuevas; registrarGarantia responde la orden nueva.

import { rutaDe } from "./rutas.js";

const ORDENES = "/api/ordenes/";

export function crearRepositoriosDeOrdenes(cliente) {
  /** POST /api/ordenes/{folio}/{accion}/ con su cuerpo. */
  const accion = (nombre) => async (folio, datos) => cliente.post(rutaDe(ORDENES, folio, nombre), datos);

  return {
    ordenes: {
      /** «estado» admite una lista: viaja repetido (estado=a&estado=b). */
      listar: async (filtros) => cliente.get(ORDENES, filtros),
      obtener: async (folio) => cliente.get(rutaDe(ORDENES, folio)),
      crear: async (datos) => cliente.post(ORDENES, datos),
      editar: async (folio, datos) => cliente.patch(rutaDe(ORDENES, folio), datos),
      iniciarDiagnostico: accion("iniciar-diagnostico"),
      cotizar: accion("cotizar"),
      /** Sin cuerpo, como lo declara el contrato. */
      aprobar: async (folio) => cliente.post(rutaDe(ORDENES, folio, "aprobar")),
      rechazar: accion("rechazar"),
      terminar: accion("terminar"),
      entregar: accion("entregar"),
      marcarSinReparacion: accion("marcar-sin-reparacion"),
      devolver: accion("devolver"),
      calificar: accion("calificar"),
      registrarGarantia: accion("garantia"),
      listarHistorial: async (folio, paginacion) => cliente.get(rutaDe(ORDENES, folio, "historial"), paginacion),
      listarEvidencias: async (folio, paginacion) => cliente.get(rutaDe(ORDENES, folio, "evidencias"), paginacion),
      /** multipart/form-data con «imagen» (archivo) y «momento». */
      subirEvidencia: async (folio, { imagen, momento } = {}) =>
        cliente.enviarFormulario(rutaDe(ORDENES, folio, "evidencias"), { imagen, momento }),
    },
    bitacora: {
      listar: async (filtros) => cliente.get("/api/bitacora/", filtros),
    },
    auditoria: {
      listar: async (filtros) => cliente.get("/api/auditoria/", filtros),
    },
  };
}

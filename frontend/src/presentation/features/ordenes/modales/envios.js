// Qué manda cada modal de acción (M1–M9) y con qué valores empieza.
// Dueño: front-flujo-ordenes.
//
// Cada modal valida con su regla de la sección 6 (domain/rules/formularios.js) y
// manda los «datos» que devuelve validarFormulario al caso de uso del arquitecto.
// El cuerpo es exactamente el del contrato (técnico 9.3); las pruebas lo comprueban.
// Ninguno calcula nada del negocio: los montos que se precargan vienen de la API.

import {
  FORMULARIO_COBRO,
  FORMULARIO_COTIZAR,
  FORMULARIO_EDITAR_ORDEN,
  FORMULARIO_EVIDENCIA,
  FORMULARIO_GARANTIA,
  FORMULARIO_INICIAR_DIAGNOSTICO,
  FORMULARIO_SIN_REPARACION,
  FORMULARIO_TERMINAR,
} from "../../../../domain/rules/formularios.js";

/** Monto de la API como texto del campo: 1400 → «1400.00». */
export function montoComoTexto(monto) {
  if (monto === null || monto === undefined || Number.isNaN(Number(monto))) return "";
  return Number(monto).toFixed(2);
}

/**
 * accion → { formulario, iniciales(orden), ejecutar(casosDeUso, folio, datos) }.
 * «accion» es el nombre de accionesPermitidas (técnico 9.2).
 */
export const ENVIOS = Object.freeze({
  // M1 — PATCH /api/ordenes/{folio}/ (tecnico, prioridad, fechaEntregaEstimada).
  editar: {
    formulario: FORMULARIO_EDITAR_ORDEN,
    iniciales: (orden) => ({
      tecnico: orden.tecnico ? String(orden.tecnico.id) : "",
      prioridad: orden.prioridad ?? "normal",
      fechaEntregaEstimada: orden.fechaEntregaEstimada ?? "",
    }),
    ejecutar: (casosDeUso, folio, datos) => casosDeUso.ordenes.editarOrden(folio, datos),
  },
  // M2 — iniciar-diagnostico/ (comentario opcional).
  iniciarDiagnostico: {
    formulario: FORMULARIO_INICIAR_DIAGNOSTICO,
    iniciales: () => ({ comentario: "" }),
    ejecutar: (casosDeUso, folio, datos) => casosDeUso.ordenes.iniciarDiagnostico(folio, datos),
  },
  // M3 — cotizar/ (diagnosticoTecnico, servicio, costoRefaccion, costoManoObra, cargoDiagnostico).
  cotizar: {
    formulario: FORMULARIO_COTIZAR,
    iniciales: (orden) => ({
      diagnosticoTecnico: orden.diagnosticoTecnico ?? "",
      servicio: "",
      costoRefaccion: "",
      costoManoObra: "",
      // Una orden de garantía no lleva cargo de diagnóstico (técnico 9.3); el
      // backend lo pone en 0 de todos modos. Se precarga para que no sorprenda.
      cargoDiagnostico: orden.esDeGarantia ? "0.00" : "",
    }),
    ejecutar: (casosDeUso, folio, datos) => casosDeUso.ordenes.cotizarOrden(folio, datos),
  },
  // M4 — marcar-sin-reparacion/ (comentario obligatorio).
  marcarSinReparacion: {
    formulario: FORMULARIO_SIN_REPARACION,
    iniciales: () => ({ comentario: "" }),
    ejecutar: (casosDeUso, folio, datos) => casosDeUso.ordenes.marcarSinReparacion(folio, datos),
  },
  // M5 — terminar/ (notasReparacion, costoFinal precargado con el total de la cotización, 6.13).
  terminar: {
    formulario: FORMULARIO_TERMINAR,
    iniciales: (orden) => ({
      notasReparacion: orden.notasReparacion ?? "",
      costoFinal: montoComoTexto(orden.cotizacion?.total),
    }),
    ejecutar: (casosDeUso, folio, datos) => casosDeUso.ordenes.terminarReparacion(folio, datos),
  },
  // M6 — entregar/ (metodoPago).
  entregar: {
    formulario: FORMULARIO_COBRO,
    iniciales: () => ({ metodoPago: "" }),
    ejecutar: (casosDeUso, folio, datos) => casosDeUso.ordenes.entregarOrden(folio, datos),
  },
  // M7 — devolver/ (metodoPago).
  devolver: {
    formulario: FORMULARIO_COBRO,
    iniciales: () => ({ metodoPago: "" }),
    ejecutar: (casosDeUso, folio, datos) => casosDeUso.ordenes.devolverOrden(folio, datos),
  },
  // M8 — garantia/ (fallaReportada, categoriaFalla). Devuelve la orden nueva.
  registrarGarantia: {
    formulario: FORMULARIO_GARANTIA,
    iniciales: () => ({ fallaReportada: "", categoriaFalla: "" }),
    ejecutar: (casosDeUso, folio, datos) => casosDeUso.ordenes.registrarGarantia(folio, datos),
  },
  // M9 — POST evidencias/ (multipart: imagen, momento).
  subirEvidencia: {
    formulario: FORMULARIO_EVIDENCIA,
    iniciales: () => ({ imagen: null, momento: "" }),
    ejecutar: (casosDeUso, folio, datos) => casosDeUso.ordenes.subirEvidencia(folio, datos),
  },
});

/**
 * M1: solo se manda lo que cambió (PATCH). Así, cambiar el técnico de una orden
 * con la fecha estimada ya vencida no obliga a mover la fecha.
 * Devuelve la lista de campos que cambiaron, o null si no cambió ninguno.
 */
export function camposQueCambiaron(iniciales, valores) {
  const cambiados = Object.keys(iniciales).filter((campo) => String(valores[campo] ?? "") !== String(iniciales[campo] ?? ""));
  return cambiados.length ? cambiados : null;
}

/** Suma visual de la cotización (6.11): solo ayuda; el total oficial lo da el backend. */
export function totalDeReferencia({ costoRefaccion, costoManoObra, cargoDiagnostico }) {
  const montos = [costoRefaccion, costoManoObra, cargoDiagnostico].map((valor) =>
    typeof valor === "string" && /^\d+(\.\d+)?$/.test(valor.trim()) ? Number(valor) : 0,
  );
  return Math.round(montos.reduce((suma, monto) => suma + monto, 0) * 100) / 100;
}

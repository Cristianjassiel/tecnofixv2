// Columnas del panel del técnico (F5, documento del frontend 4.7). Dueño: front-flujo-ordenes.
//
// La API ya devuelve solo las órdenes asignadas al técnico; aquí solo se reparten
// en las columnas que pide 4.7 y se ponen las urgentes arriba. No se decide qué
// puede hacer el técnico: eso sale de accionesPermitidas en el detalle (F3).

/**
 * Columnas de 4.7 (F5) y los estados de cada una. «Terminadas» no filtra por fecha
 * (la orden corta no trae la fecha de terminación): cuántas terminó en el periodo
 * lo dice el indicador terminadasEnPeriodo de arriba.
 */
export const COLUMNAS_DEL_TECNICO = Object.freeze([
  { clave: "porDiagnosticar", titulo: "Por diagnosticar", icono: "troubleshoot", estados: ["recibido", "diagnostico"], vacio: "No tienes equipos por diagnosticar." },
  { clave: "esperandoCliente", titulo: "Esperando al cliente", icono: "hourglass_top", estados: ["revision"], vacio: "Ninguna cotización espera respuesta." },
  { clave: "enReparacion", titulo: "En reparación", icono: "build", estados: ["arreglando"], vacio: "No tienes reparaciones en curso." },
  { clave: "terminadas", titulo: "Terminadas", icono: "task_alt", estados: ["terminado"], vacio: "No tienes equipos reparados esperando la entrega." },
]);

/** Urgentes primero; después, la fecha estimada más próxima; después, el folio. */
export function compararParaElTecnico(a, b) {
  const urgenciaA = a.prioridad === "urgente" ? 0 : 1;
  const urgenciaB = b.prioridad === "urgente" ? 0 : 1;
  if (urgenciaA !== urgenciaB) return urgenciaA - urgenciaB;
  if (a.fechaEntregaEstimada !== b.fechaEntregaEstimada) {
    return a.fechaEntregaEstimada < b.fechaEntregaEstimada ? -1 : 1;
  }
  return a.folio - b.folio;
}

/** Arma las columnas del Kanban con las órdenes de la API. */
export function agruparParaElTecnico(ordenes = []) {
  return COLUMNAS_DEL_TECNICO.map((columna) => ({
    clave: columna.clave,
    titulo: columna.titulo,
    icono: columna.icono,
    vacio: columna.vacio,
    elementos: ordenes.filter((orden) => columna.estados.includes(orden.estado)).sort(compararParaElTecnico),
  }));
}

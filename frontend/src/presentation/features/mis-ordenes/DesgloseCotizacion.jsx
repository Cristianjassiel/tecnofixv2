// Desglose de la cotización para el cliente (F7 y F8). Dueño: front-flujo-ordenes.
// El total lo calcula el backend (cotizacion.total); aquí solo se muestra.

import { formatearDinero } from "../../../utils/formatos.js";

export default function DesgloseCotizacion({ cotizacion }) {
  if (!cotizacion) return null;
  const filas = [
    { etiqueta: "Refacción", valor: cotizacion.costoRefaccion },
    { etiqueta: "Mano de obra", valor: cotizacion.costoManoObra },
    { etiqueta: "Diagnóstico", valor: cotizacion.cargoDiagnostico },
  ];
  return (
    <dl className="flex flex-col divide-y divide-borde rounded-lg border border-borde">
      {cotizacion.servicio?.nombre && (
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <dt className="text-texto-secundario">Servicio</dt>
          <dd className="text-right font-medium text-texto">{cotizacion.servicio.nombre}</dd>
        </div>
      )}
      {filas.map((fila) => (
        <div key={fila.etiqueta} className="flex items-center justify-between gap-4 px-4 py-3">
          <dt className="text-texto-secundario">{fila.etiqueta}</dt>
          <dd className="font-medium text-texto tabular-nums">{formatearDinero(fila.valor)}</dd>
        </div>
      ))}
      <div className="flex items-center justify-between gap-4 bg-fondo px-4 py-3">
        <dt className="font-semibold text-texto">Total</dt>
        <dd className="text-xl font-bold text-texto tabular-nums">{formatearDinero(cotizacion.total)}</dd>
      </div>
    </dl>
  );
}

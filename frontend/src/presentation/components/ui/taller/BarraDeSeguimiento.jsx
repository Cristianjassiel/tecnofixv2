// Barra de seguimiento de la orden para el cliente (F7). Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/barra-de-seguimiento.md
//
// Pasos (4.7, F7):
// - Camino normal: Recibido → Diagnóstico → Cotización → Reparación → Listo → Entregado.
// - Si la orden se rechaza: Recibido → Diagnóstico → Rechazado → Devuelto.
// Solo recibe el estado que manda la API y lo ubica en su paso; no decide nada más.
// Vertical en pequeño (el cliente está en celular) y horizontal desde mediano.
// Cada paso dice si está hecho, en curso o pendiente con ícono y texto, no solo color.

import Icono from "../Icono.jsx";
import { clases } from "../clases.js";

const CAMINO_NORMAL = [
  { clave: "recibido", etiqueta: "Recibido", estados: ["recibido"] },
  { clave: "diagnostico", etiqueta: "Diagnóstico", estados: ["diagnostico"] },
  { clave: "cotizacion", etiqueta: "Cotización", estados: ["revision"] },
  { clave: "reparacion", etiqueta: "Reparación", estados: ["arreglando"] },
  { clave: "listo", etiqueta: "Listo", estados: ["terminado"] },
  { clave: "entregado", etiqueta: "Entregado", estados: ["entregado"] },
];

const CAMINO_RECHAZO = [
  { clave: "recibido", etiqueta: "Recibido", estados: ["recibido"] },
  { clave: "diagnostico", etiqueta: "Diagnóstico", estados: ["diagnostico"] },
  { clave: "rechazado", etiqueta: "Rechazado", estados: ["rechazado"], alerta: true },
  { clave: "devuelto", etiqueta: "Devuelto", estados: ["devuelto"] },
];

/** Pasos y posición del estado. Exportada para que QA la pruebe. */
export function pasosDeSeguimiento(estado) {
  const rechazo = estado === "rechazado" || estado === "devuelto";
  const pasos = rechazo ? CAMINO_RECHAZO : CAMINO_NORMAL;
  const actual = pasos.findIndex((paso) => paso.estados.includes(estado));
  // Un estado cerrado al final del camino cuenta como completo.
  const terminado = estado === "entregado" || estado === "devuelto";
  return pasos.map((paso, indice) => ({
    ...paso,
    situacion: indice < actual || (terminado && indice === actual) ? "hecho" : indice === actual ? "actual" : "pendiente",
  }));
}

const TEXTO_SITUACION = { hecho: "completado", actual: "en curso", pendiente: "pendiente" };

export default function BarraDeSeguimiento({ estado, etiqueta = "Avance de tu orden", className }) {
  const pasos = pasosDeSeguimiento(estado);
  const total = pasos.length;

  return (
    <div role="group" aria-label={etiqueta} className={className}>
      <ol className="flex flex-col md:flex-row md:items-start">
        {pasos.map((paso, indice) => {
          const ultimo = indice === total - 1;
          const alerta = paso.alerta && paso.situacion !== "pendiente";
          const icono = alerta ? "cancel" : paso.situacion === "hecho" ? "check" : String(indice + 1);
          return (
            <li
              key={paso.clave}
              aria-current={paso.situacion === "actual" ? "step" : undefined}
              className="relative flex gap-3 pb-6 last:pb-0 md:flex-1 md:flex-col md:items-center md:gap-2 md:pb-0 md:text-center"
            >
              {!ultimo && (
                <span
                  aria-hidden="true"
                  className={clases(
                    "absolute top-9 bottom-0 left-4 w-0.5 -translate-x-1/2 md:top-4 md:bottom-auto md:left-1/2 md:h-0.5 md:w-full md:translate-x-0",
                    paso.situacion === "hecho" ? "bg-primario" : "bg-borde",
                  )}
                />
              )}
              <span
                aria-hidden="true"
                className={clases(
                  "relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold",
                  alerta
                    ? "border-peligro bg-peligro text-texto-invertido"
                    : paso.situacion === "hecho"
                      ? "border-primario bg-primario text-texto-invertido"
                      : paso.situacion === "actual"
                        ? "border-primario bg-primario-suave text-primario"
                        : "border-borde-fuerte bg-superficie text-texto-secundario",
                )}
              >
                {/^\d$/.test(icono) ? icono : <Icono nombre={icono} tamano="sm" />}
              </span>
              <span className="flex flex-col pt-1 md:px-1 md:pt-0">
                <span
                  className={clases(
                    "text-sm",
                    paso.situacion === "pendiente" ? "font-medium text-texto-secundario" : "font-semibold text-texto",
                    alerta && "text-peligro",
                  )}
                >
                  {paso.etiqueta}
                </span>
                <span className={clases("text-xs", paso.situacion === "actual" ? "font-semibold text-primario" : "text-texto-secundario")}>
                  {paso.situacion === "actual" ? "En este paso" : paso.situacion === "hecho" ? "Completado" : ""}
                </span>
                <span className="sr-only">
                  , paso {indice + 1} de {total}, {TEXTO_SITUACION[paso.situacion]}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// Chip de filtro rápido (F2: «Listas para entregar», «Urgentes»…). Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/filtro-chip.md
//
// Botón con aria-pressed. Activo: fondo suave, borde primario y ícono de palomita,
// para que no dependa solo del color.

import Icono from "./Icono.jsx";
import { clases } from "./clases.js";

export function FiltroChip({ activo = false, icono, alCambiar, children, className, ...resto }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={() => alCambiar?.(!activo)}
      className={clases(
        "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium whitespace-nowrap transition-colors",
        activo
          ? "border-primario bg-primario-suave text-primario"
          : "border-borde-fuerte bg-superficie text-texto hover:border-primario hover:text-primario",
        className,
      )}
      {...resto}
    >
      <Icono nombre={activo ? "check" : (icono ?? "filter_list")} tamano="sm" />
      {children}
    </button>
  );
}

/** Fila de chips que se desplaza de lado en pantallas pequeñas. */
export function GrupoChips({ etiqueta, children, className }) {
  return (
    <div role="group" aria-label={etiqueta} className={clases("flex gap-2 overflow-x-auto pb-1 md:flex-wrap", className)}>
      {children}
    </div>
  );
}

export default FiltroChip;

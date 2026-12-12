// Insignias. Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/insignia.md
//
// Texto en escala 800 sobre fondo en escala 100, siempre con ícono y etiqueta.
// Para el estado de una orden se usa BadgeEstado (taller/BadgeEstado.jsx).

import { etiquetaRol } from "../../../utils/formatos.js";
import Icono from "./Icono.jsx";
import { ICONOS_ROL } from "./iconos.js";
import { clases } from "./clases.js";

const VARIANTES = {
  exito: "bg-exito-suave text-exito-fuerte",
  advertencia: "bg-advertencia-suave text-advertencia-fuerte",
  peligro: "bg-peligro-suave text-peligro-fuerte",
  info: "bg-info-suave text-info-fuerte",
  neutral: "bg-neutral-suave text-neutral-fuerte",
};

const TAMANOS = {
  sm: "gap-1 px-2 py-0.5 text-xs",
  md: "gap-1.5 px-2.5 py-1 text-sm",
};

/** Clases base de cualquier insignia (también las usa BadgeEstado). */
export function clasesInsignia(tamano = "sm") {
  return clases("insignia inline-flex w-fit items-center rounded-full font-semibold whitespace-nowrap", TAMANOS[tamano]);
}

export default function Insignia({ variante = "neutral", icono, tamano = "sm", className, children }) {
  return (
    <span className={clases(clasesInsignia(tamano), VARIANTES[variante] ?? VARIANTES.neutral, className)}>
      {icono && <Icono nombre={icono} tamano="sm" />}
      <span>{children}</span>
    </span>
  );
}

/** Insignias fijas de la sección 2.4 (y «Activo», confirmada por el orquestador). */
export const INSIGNIAS = Object.freeze({
  urgente: { variante: "peligro", icono: "priority_high", etiqueta: "Urgente" },
  ordenGarantia: { variante: "info", icono: "verified_user", etiqueta: "Orden de garantía" },
  enGarantia: { variante: "exito", icono: "shield", etiqueta: "En garantía" },
  cotizacionPendiente: { variante: "advertencia", icono: "hourglass_top", etiqueta: "Cotización pendiente" },
  activo: { variante: "exito", icono: "check_circle", etiqueta: "Activo" },
  inactivo: { variante: "neutral", icono: "block", etiqueta: "Inactivo" },
});

export function InsigniaPredefinida({ tipo, tamano = "sm", className }) {
  const insignia = INSIGNIAS[tipo];
  if (!insignia) return null;
  return (
    <Insignia variante={insignia.variante} icono={insignia.icono} tamano={tamano} className={className}>
      {insignia.etiqueta}
    </Insignia>
  );
}

/** «Activo» o «Inactivo» según el valor. */
export function InsigniaActivo({ activo, tamano = "sm", className }) {
  return <InsigniaPredefinida tipo={activo ? "activo" : "inactivo"} tamano={tamano} className={className} />;
}

/** Rol del usuario (2.4): variante neutral con el ícono de cada rol. */
export function InsigniaRol({ rol, tamano = "sm", className }) {
  return (
    <Insignia variante="neutral" icono={ICONOS_ROL[rol] ?? "person"} tamano={tamano} className={className}>
      {etiquetaRol(rol)}
    </Insignia>
  );
}

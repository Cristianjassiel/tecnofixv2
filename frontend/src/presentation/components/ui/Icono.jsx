// Ícono de Material Symbols Rounded. Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/icono.md
//
// Es decorativo por defecto (aria-hidden). Si el ícono va solo y dice algo,
// pasa «etiqueta» y se anuncia como imagen. Solo se dibujan los íconos de la
// lista de src/styles/global.css.

import { clases } from "./clases.js";

const TAMANOS = {
  sm: "icono-sm",
  md: "",
  lg: "icono-lg",
  xl: "icono-xl",
  "2xl": "icono-2xl",
};

export default function Icono({ nombre, tamano = "md", relleno = false, etiqueta, className }) {
  return (
    <span
      className={clases("icono", TAMANOS[tamano], relleno && "icono-relleno", className)}
      aria-hidden={etiqueta ? undefined : "true"}
      role={etiqueta ? "img" : undefined}
      aria-label={etiqueta}
      translate="no"
    >
      {nombre}
    </span>
  );
}

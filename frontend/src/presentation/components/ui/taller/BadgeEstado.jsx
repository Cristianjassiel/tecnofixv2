// Insignia del estado de la orden (2.3). Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/badge-estado.md
//
// Color, ícono y etiqueta, nunca solo color. La API manda el valor («revision»)
// y el texto sale de formatos.js («Esperando aprobación»).

import { etiquetaEstadoOrden } from "../../../../utils/formatos.js";
import Icono from "../Icono.jsx";
import { clasesInsignia } from "../Insignia.jsx";
import { clases } from "../clases.js";
import { estiloEstadoOrden } from "./estadosOrden.js";

export default function BadgeEstado({ estado, tamano = "sm", className }) {
  const estilo = estiloEstadoOrden(estado);
  return (
    <span className={clases(clasesInsignia(tamano), estilo.insignia, className)}>
      <Icono nombre={estilo.icono} tamano="sm" />
      <span>{etiquetaEstadoOrden(estado)}</span>
    </span>
  );
}

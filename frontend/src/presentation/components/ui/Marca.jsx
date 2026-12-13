// Marca «TecnoFix» (2.5). Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/marca.md
//
// No hay logo: es texto en Montserrat 700, con «Fix» en primario y el ícono
// build_circle a la izquierda. «plegada» deja solo el ícono (barra lateral plegada)
// y conserva el nombre para lectores de pantalla. «tamano»: "md" (barra lateral)
// o "lg" (LayoutPublico, centrado).

import Icono from "./Icono.jsx";
import { clases } from "./clases.js";

export default function Marca({ plegada = false, tamano = "md", como, className, ...resto }) {
  const Componente = como ?? "span";
  const grande = tamano === "lg";
  return (
    <Componente
      className={clases("inline-flex items-center gap-2 font-bold tracking-tight text-texto", className)}
      {...resto}
    >
      <Icono nombre="build_circle" relleno tamano={grande ? "2xl" : "xl"} className="text-primario" />
      {plegada ? (
        <span className="sr-only">TecnoFix</span>
      ) : (
        <span className={grande ? "text-3xl" : "text-xl"}>
          Tecno<span className="text-primario">Fix</span>
        </span>
      )}
    </Componente>
  );
}

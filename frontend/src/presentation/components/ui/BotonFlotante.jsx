// Botón flotante para la acción principal en pantallas pequeñas («Nuevo cliente»,
// «Nueva orden»). Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/boton-flotante.md
//
// Solo se ve en pequeño: desde mediano la pantalla muestra su botón normal.
// Con «como» se dibuja como enlace (Link del router).

import Icono from "./Icono.jsx";
import { clases } from "./clases.js";

export default function BotonFlotante({ icono = "add", etiqueta, mostrarTexto = true, como, className, ...resto }) {
  const Componente = como ?? "button";
  const extra = Componente === "button" ? { type: "button" } : {};
  return (
    <Componente
      {...extra}
      aria-label={mostrarTexto ? undefined : etiqueta}
      className={clases(
        "no-imprimir fixed right-4 bottom-4 z-30 inline-flex min-h-14 min-w-14 items-center justify-center gap-2 rounded-full",
        "bg-primario px-5 font-semibold text-texto-invertido shadow-lg hover:bg-primario-hover animate-subir md:hidden",
        className,
      )}
      {...resto}
    >
      <Icono nombre={icono} tamano="lg" />
      {mostrarTexto && <span>{etiqueta}</span>}
    </Componente>
  );
}

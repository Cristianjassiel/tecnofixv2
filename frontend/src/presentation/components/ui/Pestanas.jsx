// Pestañas accesibles. Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/pestanas.md
//
// Patrón de pestañas de WAI-ARIA: las flechas izquierda y derecha cambian de
// pestaña, Inicio y Fin van a la primera y la última; solo la activa recibe Tab.
// La pestaña activa se distingue por la barra inferior y el peso del texto,
// no solo por el color. Se usa en Reportes (D2) y en el Kanban en pequeño.
//
// pestanas: [{ clave, etiqueta, icono?, contador? }]
// activa / alCambiar(clave): controladas. Sin «activa», la pestaña la lleva el componente.

import { useId, useRef, useState } from "react";

import Icono from "./Icono.jsx";
import { clases } from "./clases.js";

export default function Pestanas({ etiqueta, pestanas = [], activa, alCambiar, children, className }) {
  const base = useId();
  const [interna, setInterna] = useState(pestanas[0]?.clave);
  const actual = activa ?? interna;
  const botones = useRef({});

  function elegir(clave, enfocar = false) {
    if (activa === undefined) setInterna(clave);
    alCambiar?.(clave);
    if (enfocar) botones.current[clave]?.focus();
  }

  function alTeclear(evento, indice) {
    const ultimo = pestanas.length - 1;
    const destinos = {
      ArrowRight: indice === ultimo ? 0 : indice + 1,
      ArrowLeft: indice === 0 ? ultimo : indice - 1,
      Home: 0,
      End: ultimo,
    };
    if (!(evento.key in destinos)) return;
    evento.preventDefault();
    elegir(pestanas[destinos[evento.key]].clave, true);
  }

  const contenido = typeof children === "function" ? children(actual) : children;

  return (
    <div className={className}>
      <div
        role="tablist"
        aria-label={etiqueta}
        className="flex gap-1 overflow-x-auto border-b border-borde [scrollbar-width:thin]"
      >
        {pestanas.map((pestana, indice) => {
          const seleccionada = pestana.clave === actual;
          return (
            <button
              key={pestana.clave}
              ref={(elemento) => {
                botones.current[pestana.clave] = elemento;
              }}
              type="button"
              role="tab"
              id={`${base}-pestana-${pestana.clave}`}
              aria-selected={seleccionada}
              aria-controls={`${base}-panel`}
              tabIndex={seleccionada ? 0 : -1}
              onClick={() => elegir(pestana.clave)}
              onKeyDown={(evento) => alTeclear(evento, indice)}
              className={clases(
                "-mb-px inline-flex min-h-(--alto-control) shrink-0 items-center gap-2 border-b-2 px-3 text-sm whitespace-nowrap",
                seleccionada
                  ? "border-primario font-semibold text-primario"
                  : "border-transparent font-medium text-texto-secundario hover:border-borde-fuerte hover:text-texto",
              )}
            >
              {pestana.icono && <Icono nombre={pestana.icono} tamano="sm" />}
              {pestana.etiqueta}
              {pestana.contador !== undefined && (
                <span
                  className={clases(
                    "rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
                    seleccionada ? "bg-primario-suave text-primario" : "bg-neutral-suave text-neutral-fuerte",
                  )}
                >
                  {pestana.contador}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`${base}-panel`}
        aria-labelledby={`${base}-pestana-${actual}`}
        tabIndex={0}
        className="pt-4"
      >
        {contenido}
      </div>
    </div>
  );
}

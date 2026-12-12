// Barra de búsqueda con retraso. Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/barra-busqueda.md
//
// Llama a «alBuscar(texto)» cuando la persona deja de escribir («retraso» en ms).
// Enter busca de inmediato y además llama a «alPresionarEnter(texto)» (atajo de
// F2: un folio exacto abre la orden). El botón «Limpiar» vacía y busca de nuevo.

import { useEffect, useId, useRef, useState } from "react";

import Icono from "./Icono.jsx";
import { CLASES_CONTROL } from "./EnvolturaCampo.jsx";
import { clases } from "./clases.js";

export default function BarraBusqueda({
  etiqueta = "Buscar",
  etiquetaVisible = false,
  placeholder,
  valorInicial = "",
  retraso = 300,
  maxLength = 100,
  alBuscar,
  alPresionarEnter,
  className,
}) {
  const id = useId();
  const [texto, setTexto] = useState(valorInicial);
  const ultimoBuscado = useRef(valorInicial);
  const temporizador = useRef(null);

  useEffect(() => () => clearTimeout(temporizador.current), []);

  function buscar(valor) {
    clearTimeout(temporizador.current);
    if (valor === ultimoBuscado.current) return;
    ultimoBuscado.current = valor;
    alBuscar?.(valor);
  }

  function alEscribir(valor) {
    setTexto(valor);
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => buscar(valor.trim()), retraso);
  }

  return (
    <div role="search" className={clases("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className={clases("text-sm font-semibold text-texto", !etiquetaVisible && "sr-only")}>
        {etiqueta}
      </label>
      <div className="relative">
        <Icono
          nombre="search"
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texto-secundario"
        />
        <input
          id={id}
          type="search"
          value={texto}
          maxLength={maxLength}
          placeholder={placeholder}
          autoComplete="off"
          onChange={(evento) => alEscribir(evento.target.value)}
          onKeyDown={(evento) => {
            if (evento.key === "Enter") {
              evento.preventDefault();
              const valor = texto.trim();
              buscar(valor);
              alPresionarEnter?.(valor);
            }
          }}
          className={clases(
            CLASES_CONTROL,
            "min-h-(--alto-control) pr-11 pl-10 [&::-webkit-search-cancel-button]:appearance-none",
          )}
        />
        {texto && (
          <button
            type="button"
            onClick={() => {
              setTexto("");
              buscar("");
            }}
            className="absolute top-1/2 right-1 flex size-9 -translate-y-1/2 items-center justify-center rounded-md text-texto-secundario hover:bg-neutral-suave hover:text-texto"
          >
            <Icono nombre="close" />
            <span className="sr-only">Limpiar búsqueda</span>
          </button>
        )}
      </div>
    </div>
  );
}

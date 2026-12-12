// Modal sobre el elemento nativo <dialog>. Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/modal.md
//
// - showModal() vuelve inerte el resto de la página: el foco no sale del modal.
// - Al abrir, el foco va al elemento con data-enfoque-inicial o al primer campo;
//   al cerrar, vuelve al elemento que lo abrió.
// - Escape cierra (salvo con «ocupado», mientras se envía).
// - Un clic en el fondo cierra solo con «cerrarConFondo» (por defecto no, para no
//   perder lo escrito en un formulario).
// - En pantallas pequeñas ocupa casi todo el ancho y su cuerpo se desplaza.

import { useEffect, useId, useRef } from "react";

import Boton from "./Boton.jsx";
import { clases } from "./clases.js";

const TAMANOS = {
  sm: "md:max-w-md",
  md: "md:max-w-lg",
  lg: "md:max-w-2xl",
};

const ENFOCABLES_INICIALES = "[data-enfoque-inicial], input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled)";

export default function Modal({
  abierto,
  alCerrar,
  titulo,
  descripcion,
  pie,
  tamano = "md",
  cerrarConFondo = false,
  ocupado = false,
  className,
  children,
}) {
  const dialogo = useRef(null);
  const cuerpo = useRef(null);
  const enfocadoAntes = useRef(null);
  const idTitulo = useId();
  const idDescripcion = useId();

  useEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;
    if (abierto && !elemento.open) {
      enfocadoAntes.current = document.activeElement;
      elemento.showModal();
      document.documentElement.style.overflow = "hidden";
      const inicial = cuerpo.current?.querySelector(ENFOCABLES_INICIALES) ?? elemento.querySelector("[data-enfoque-inicial]");
      inicial?.focus();
    } else if (!abierto && elemento.open) {
      elemento.close();
    }
  }, [abierto]);

  useEffect(() => {
    const elemento = dialogo.current;
    return () => {
      if (elemento?.open) elemento.close();
      document.documentElement.style.overflow = "";
    };
  }, []);

  function alTerminarDeCerrar() {
    document.documentElement.style.overflow = "";
    const anterior = enfocadoAntes.current;
    if (anterior && typeof anterior.focus === "function" && anterior.isConnected) anterior.focus();
  }

  function pedirCierre() {
    if (!ocupado) alCerrar?.();
  }

  return (
    <dialog
      ref={dialogo}
      aria-labelledby={idTitulo}
      aria-describedby={descripcion ? idDescripcion : undefined}
      onCancel={(evento) => {
        evento.preventDefault();
        pedirCierre();
      }}
      onClose={alTerminarDeCerrar}
      onClick={(evento) => {
        if (cerrarConFondo && evento.target === dialogo.current) pedirCierre();
      }}
      className={clases(
        "m-auto w-full max-w-[calc(100vw-1.5rem)] max-h-[calc(100dvh-1.5rem)] overflow-hidden rounded-xl border border-borde bg-superficie p-0 text-texto shadow-lg",
        "open:flex open:flex-col open:animate-subir backdrop:bg-velo backdrop:animate-aparecer",
        TAMANOS[tamano],
        className,
      )}
    >
      <header className="flex items-start justify-between gap-4 border-b border-borde px-4 py-4 md:px-6">
        <div className="flex flex-col gap-1">
          <h2 id={idTitulo} className="text-lg font-semibold text-texto">
            {titulo}
          </h2>
          {descripcion && (
            <p id={idDescripcion} className="text-sm text-texto-secundario">
              {descripcion}
            </p>
          )}
        </div>
        <Boton
          variante="fantasma"
          soloIcono
          icono="close"
          etiqueta="Cerrar"
          onClick={pedirCierre}
          disabled={ocupado}
          className="-mt-1 -mr-2 text-texto-secundario"
        />
      </header>
      <div ref={cuerpo} className="flex-1 overflow-y-auto px-4 py-4 md:px-6">
        {abierto && children}
      </div>
      {pie && (
        <footer className="flex flex-col-reverse gap-3 border-t border-borde px-4 py-4 md:flex-row md:justify-end md:px-6">
          {pie}
        </footer>
      )}
    </dialog>
  );
}

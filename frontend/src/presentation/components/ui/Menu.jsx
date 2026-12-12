// Piezas del menú lateral. Dueño: front-diseno-ui (cómo se ven y se comportan).
// Navegación las arma en sus layouts con los manifiestos de rutas y los permisos.
// Ficha: docs/frontend/componentes/menu.md
//
// Patrón por tamaño (sin medir la pantalla, con clases de Tailwind):
// - Grande (≥ 1024 px): barra lateral fija y abierta (w-64).
// - Mediano (768–1023 px): barra lateral plegable; plegada muestra solo íconos (w-16).
// - Pequeño (< 768 px): barra superior con botón «Menú» que abre PanelLateral.

import { useEffect, useId, useRef } from "react";

import Icono from "./Icono.jsx";
import { clases } from "./clases.js";

/** Clases de un elemento del menú; útil con el NavLink del router. */
export function clasesElementoMenu({ activo = false, plegado = false } = {}) {
  return clases(
    "relative flex min-h-(--alto-control) items-center gap-3 rounded-md text-sm transition-colors",
    plegado ? "justify-center px-0" : "px-3",
    activo
      ? "bg-primario-suave font-semibold text-primario before:absolute before:inset-y-1.5 before:left-0 before:w-1 before:rounded-full before:bg-primario"
      : "font-medium text-texto-secundario hover:bg-neutral-suave hover:text-texto",
  );
}

/**
 * Elemento del menú. Con «como» se dibuja con el NavLink del router (que pone
 * aria-current="page" en el activo). Plegado: solo el ícono, con el nombre en
 * aria-label y en el título emergente.
 */
export function ElementoMenu({ icono, etiqueta, activo = false, plegado = false, como, className, ...resto }) {
  const Componente = como ?? "a";
  return (
    <Componente
      aria-current={activo ? "page" : undefined}
      aria-label={plegado ? etiqueta : undefined}
      title={plegado ? etiqueta : undefined}
      className={clases(clasesElementoMenu({ activo, plegado }), className)}
      {...resto}
    >
      <Icono nombre={icono} relleno={activo} />
      {!plegado && <span className="truncate">{etiqueta}</span>}
    </Componente>
  );
}

/** Grupo del menú (3.2): «Operación», «Administración»… Plegado, el título se oculta. */
export function GrupoMenu({ titulo, plegado = false, children }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1" role="group" aria-labelledby={titulo ? id : undefined}>
      {titulo && (
        <p
          id={id}
          className={clases(
            "px-3 pt-4 pb-1 text-xs font-semibold tracking-wide text-texto-secundario uppercase",
            plegado && "sr-only",
          )}
        >
          {titulo}
        </p>
      )}
      <ul className="flex flex-col gap-1">{children}</ul>
    </div>
  );
}

/**
 * Panel lateral para pantallas pequeñas (cajón). Usa <dialog> modal: atrapa el
 * foco, Escape cierra y el foco vuelve al botón que lo abrió.
 */
export function PanelLateral({ abierto, alCerrar, etiqueta = "Menú principal", children }) {
  const dialogo = useRef(null);
  const enfocadoAntes = useRef(null);

  useEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;
    if (abierto && !elemento.open) {
      enfocadoAntes.current = document.activeElement;
      elemento.showModal();
    } else if (!abierto && elemento.open) {
      elemento.close();
    }
  }, [abierto]);

  return (
    <dialog
      ref={dialogo}
      aria-label={etiqueta}
      onCancel={(evento) => {
        evento.preventDefault();
        alCerrar?.();
      }}
      onClose={() => enfocadoAntes.current?.focus?.()}
      onClick={(evento) => {
        if (evento.target === dialogo.current) alCerrar?.();
      }}
      className={clases(
        "no-imprimir m-0 h-dvh max-h-none w-72 max-w-[85vw] border-r border-borde bg-superficie p-0 shadow-lg",
        "open:flex open:flex-col open:animate-desde-izquierda backdrop:bg-velo backdrop:animate-aparecer",
      )}
    >
      <div className="flex items-center justify-end border-b border-borde p-2">
        <button
          type="button"
          onClick={alCerrar}
          className="flex size-(--alto-control) items-center justify-center rounded-md text-texto-secundario hover:bg-neutral-suave hover:text-texto"
        >
          <Icono nombre="close" />
          <span className="sr-only">Cerrar menú</span>
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-3">{children}</div>
    </dialog>
  );
}

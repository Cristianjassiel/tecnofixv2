// Indicadores de carga. Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/cargando.md
//
// Solo animan la opacidad (máximo 400 ms por ciclo). Con «reducir movimiento»
// quedan quietos y el texto sigue diciendo que se está cargando.

import { clases } from "./clases.js";

/** Tres puntos que laten. Decorativo: el texto lo pone quien lo usa. */
export function Puntos({ className }) {
  return (
    <span className={clases("inline-flex items-center gap-1", className)} aria-hidden="true">
      {[0, 130, 260].map((retraso) => (
        <span
          key={retraso}
          className="size-1.5 rounded-full bg-current animate-latido"
          style={{ animationDelay: `${retraso}ms` }}
        />
      ))}
    </span>
  );
}

/** Indicador con texto, anunciado a los lectores de pantalla. */
export function IndicadorCarga({ texto = "Cargando…", className }) {
  return (
    <div
      role="status"
      className={clases("flex items-center justify-center gap-3 py-6 text-sm text-texto-secundario", className)}
    >
      <Puntos className="text-primario" />
      <span>{texto}</span>
    </div>
  );
}

/** Bloque gris que ocupa el lugar del contenido mientras carga. */
export function Esqueleto({ className }) {
  return <span aria-hidden="true" className={clases("block rounded-md bg-borde animate-latido", className)} />;
}

/** Varias líneas de esqueleto con un aviso para lectores de pantalla. */
export function EsqueletoLineas({ lineas = 3, texto = "Cargando…", className }) {
  return (
    <div className={clases("flex flex-col gap-2", className)}>
      <span role="status" className="sr-only">
        {texto}
      </span>
      {Array.from({ length: lineas }, (_, indice) => (
        <Esqueleto key={indice} className={clases("h-4", indice === lineas - 1 ? "w-2/3" : "w-full")} />
      ))}
    </div>
  );
}

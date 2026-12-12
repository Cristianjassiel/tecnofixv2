// Tarjetas. Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/tarjeta.md

import { Esqueleto } from "./Cargando.jsx";
import Icono from "./Icono.jsx";
import { clases } from "./clases.js";

/** Contenedor con superficie blanca, borde y radio. Título y acciones opcionales. */
export function Tarjeta({ titulo, nivelTitulo = 2, descripcion, acciones, relleno = true, como, className, children, ...resto }) {
  const Componente = como ?? "section";
  const Titulo = `h${nivelTitulo}`;
  return (
    <Componente
      className={clases("rounded-lg border border-borde bg-superficie shadow-sm", relleno && "p-4 md:p-6", className)}
      {...resto}
    >
      {(titulo || acciones) && (
        <header className="mb-4 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="flex flex-col gap-1">
            {titulo && <Titulo className="text-lg font-semibold text-texto">{titulo}</Titulo>}
            {descripcion && <p className="text-sm text-texto-secundario">{descripcion}</p>}
          </div>
          {acciones && <div className="flex flex-col gap-2 md:flex-row">{acciones}</div>}
        </header>
      )}
      {children}
    </Componente>
  );
}

const TENDENCIAS = {
  buena: "text-exito",
  mala: "text-peligro",
  neutral: "text-texto-secundario",
};

/**
 * Tarjeta de indicador del dashboard (8.1).
 * - «valor» y «variacion» llegan ya formateados (formatos.js).
 * - «tendencia» (buena, mala o neutral) la decide el dashboard: la flecha del
 *   formato y el texto dicen lo mismo que el color.
 * - Con «como» (por ejemplo el Link del router) y sus propiedades, toda la
 *   tarjeta es un enlace; sin «como», no lleva enlace.
 */
export function TarjetaIndicador({
  etiqueta,
  valor,
  icono,
  variacion,
  tendencia = "neutral",
  descripcionVariacion = "respecto al periodo anterior",
  cargando = false,
  como,
  className,
  ...resto
}) {
  const esEnlace = Boolean(como);
  const Componente = como ?? "div";
  return (
    <Componente
      className={clases(
        "flex flex-col gap-3 rounded-lg border border-borde bg-superficie p-4 shadow-sm",
        esEnlace && "group transition-colors hover:border-primario hover:bg-primario-suave",
        className,
      )}
      {...resto}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-texto-secundario">{etiqueta}</p>
        {icono && (
          <span className="flex size-9 items-center justify-center rounded-md bg-primario-suave text-primario">
            <Icono nombre={icono} />
          </span>
        )}
      </div>
      {cargando ? (
        <>
          <span className="sr-only">Cargando {etiqueta}</span>
          <Esqueleto className="h-8 w-24" />
        </>
      ) : (
        <p className="text-2xl font-bold text-texto tabular-nums">{valor}</p>
      )}
      {!cargando && variacion && (
        <p className="text-sm">
          <span className={clases("font-semibold tabular-nums", TENDENCIAS[tendencia])}>{variacion}</span>{" "}
          <span className="text-texto-secundario">{descripcionVariacion}</span>
        </p>
      )}
      {esEnlace && (
        <span className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-primario">
          Ver detalle
          <Icono nombre="chevron_right" tamano="sm" />
        </span>
      )}
    </Componente>
  );
}

export default Tarjeta;

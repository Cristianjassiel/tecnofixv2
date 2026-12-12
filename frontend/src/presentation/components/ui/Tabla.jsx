// Tabla de listados. Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/tabla.md
//
// Desde mediano es una tabla; en pequeño, cada fila pasa a una tarjeta con solo
// las columnas marcadas con «movil» (sección 7). Las dos vistas se alternan con
// clases de Tailwind, sin medir la pantalla.
//
// columnas: [{ clave, titulo, movil?, ordenable?, alinear?: "inicio" | "fin",
//              celda?: (fila) => contenido }]
// orden: { campo, direccion: "asc" | "desc" }; alOrdenar({ campo, direccion })
// acciones: (fila) => botones de la fila

import { useId } from "react";

import { EsqueletoLineas } from "./Cargando.jsx";
import { EstadoVacio } from "./EstadoVacio.jsx";
import Icono from "./Icono.jsx";
import Selector from "./Selector.jsx";
import { clases } from "./clases.js";

function contenidoDe(columna, fila) {
  return columna.celda ? columna.celda(fila) : fila[columna.clave];
}

function BotonOrden({ columna, orden, alOrdenar }) {
  const activa = orden?.campo === columna.clave;
  const direccion = activa ? orden.direccion : null;
  const siguiente = activa && direccion === "asc" ? "desc" : "asc";
  const icono = !activa ? "unfold_more" : direccion === "asc" ? "arrow_upward" : "arrow_downward";
  return (
    <button
      type="button"
      onClick={() => alOrdenar?.({ campo: columna.clave, direccion: siguiente })}
      className={clases(
        "-mx-2 inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold hover:bg-neutral-suave",
        activa ? "text-texto" : "text-texto-secundario",
      )}
    >
      {columna.titulo}
      <Icono nombre={icono} tamano="sm" />
      <span className="sr-only">
        {activa
          ? `, ordenado ${direccion === "asc" ? "de menor a mayor" : "de mayor a menor"}`
          : ", sin ordenar"}
      </span>
    </button>
  );
}

export default function Tabla({
  titulo,
  tituloVisible = false,
  columnas = [],
  filas = [],
  claveFila = (fila) => fila.id,
  orden,
  alOrdenar,
  acciones,
  cargando = false,
  vacio,
  className,
}) {
  const idOrden = useId();
  const columnasMovil = columnas.filter((columna) => columna.movil);
  const [principal, ...restoMovil] = columnasMovil.length ? columnasMovil : columnas;
  const ordenables = columnas.filter((columna) => columna.ordenable);
  const hayAcciones = typeof acciones === "function";

  if (cargando) {
    return (
      <div className={clases("rounded-lg border border-borde bg-superficie p-4", className)}>
        <EsqueletoLineas lineas={5} texto={`Cargando ${titulo?.toLowerCase?.() ?? "la lista"}…`} />
      </div>
    );
  }

  if (!filas.length) {
    return (
      <div className={clases("rounded-lg border border-borde bg-superficie", className)}>
        {vacio ?? <EstadoVacio titulo="No hay registros" mensaje="Cuando haya información, aparecerá aquí." />}
      </div>
    );
  }

  return (
    <div className={className}>
      {/* Mediano y grande: tabla */}
      <div
        role="region"
        aria-label={titulo}
        tabIndex={0}
        className="relative hidden overflow-x-auto rounded-lg border border-borde bg-superficie shadow-sm md:block"
      >
        <table className="w-full border-collapse text-left text-sm">
          <caption className={clases("px-4 py-3 text-left text-base font-semibold text-texto", !tituloVisible && "sr-only")}>
            {titulo}
          </caption>
          <thead className="border-b border-borde bg-fondo text-xs">
            <tr>
              {columnas.map((columna) => {
                const activa = orden?.campo === columna.clave;
                return (
                  <th
                    key={columna.clave}
                    scope="col"
                    aria-sort={
                      columna.ordenable
                        ? activa
                          ? orden.direccion === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                        : undefined
                    }
                    className={clases(
                      "px-4 py-2 font-semibold text-texto-secundario",
                      columna.alinear === "fin" && "text-right",
                    )}
                  >
                    {columna.ordenable ? <BotonOrden columna={columna} orden={orden} alOrdenar={alOrdenar} /> : columna.titulo}
                  </th>
                );
              })}
              {hayAcciones && (
                <th scope="col" className="px-4 py-2 text-right font-semibold text-texto-secundario">
                  <span className="sr-only">Acciones</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {filas.map((fila) => (
              <tr key={claveFila(fila)} className="border-b border-borde last:border-b-0 hover:bg-fondo">
                {columnas.map((columna) => (
                  <td
                    key={columna.clave}
                    className={clases(
                      "h-(--alto-fila) px-4 py-2 align-middle text-texto",
                      columna.alinear === "fin" && "text-right tabular-nums",
                    )}
                  >
                    {contenidoDe(columna, fila)}
                  </td>
                ))}
                {hayAcciones && (
                  <td className="px-4 py-2 text-right">
                    <div className="inline-flex items-center justify-end gap-1">{acciones(fila)}</div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pequeño: tarjetas */}
      <div className="flex flex-col gap-3 md:hidden">
        {titulo && <h2 className={clases("text-base font-semibold text-texto", !tituloVisible && "sr-only")}>{titulo}</h2>}
        {ordenables.length > 0 && alOrdenar && (
          <Selector
            id={idOrden}
            etiqueta="Ordenar por"
            value={orden ? `${orden.campo}:${orden.direccion}` : ""}
            onChange={(evento) => {
              const [campo, direccion] = evento.target.value.split(":");
              if (campo) alOrdenar({ campo, direccion });
            }}
            textoVacio={orden ? undefined : "Sin ordenar"}
            opciones={ordenables.flatMap((columna) => [
              { valor: `${columna.clave}:asc`, etiqueta: `${columna.titulo} (de menor a mayor)` },
              { valor: `${columna.clave}:desc`, etiqueta: `${columna.titulo} (de mayor a menor)` },
            ])}
          />
        )}
        <ul className="flex flex-col gap-3">
          {filas.map((fila) => (
            <li key={claveFila(fila)} className="rounded-lg border border-borde bg-superficie p-4 shadow-sm">
              <div className="text-base font-semibold text-texto">{contenidoDe(principal, fila)}</div>
              {restoMovil.length > 0 && (
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                  {restoMovil.map((columna) => (
                    <div key={columna.clave} className="contents">
                      <dt className="text-texto-secundario">{columna.titulo}</dt>
                      <dd className="min-w-0 text-texto">{contenidoDe(columna, fila)}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {hayAcciones && <div className="mt-3 flex flex-wrap gap-2 border-t border-borde pt-3">{acciones(fila)}</div>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

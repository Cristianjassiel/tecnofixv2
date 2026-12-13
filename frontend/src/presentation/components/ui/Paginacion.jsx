// Paginación. Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/paginacion.md
//
// Recibe lo mismo que manda la API en las listas: total, pagina y porPagina.
// En pequeño muestra «Anterior», «Página 2 de 7» y «Siguiente»; desde mediano,
// además, los números de página.

import Icono from "./Icono.jsx";
import { formatearEntero } from "../../../utils/formatos.js";
import { clases } from "./clases.js";

function paginasVisibles(actual, ultima) {
  const paginas = new Set([1, ultima, actual - 1, actual, actual + 1]);
  const ordenadas = [...paginas].filter((pagina) => pagina >= 1 && pagina <= ultima).sort((a, b) => a - b);
  const resultado = [];
  ordenadas.forEach((pagina, indice) => {
    if (indice > 0 && pagina - ordenadas[indice - 1] > 1) resultado.push(`hueco-${pagina}`);
    resultado.push(pagina);
  });
  return resultado;
}

const CLASES_BOTON =
  "inline-flex min-h-(--alto-control) min-w-(--alto-control) items-center justify-center gap-1 rounded-md px-3 text-sm font-semibold " +
  "text-texto hover:bg-neutral-suave disabled:cursor-not-allowed disabled:text-texto-deshabilitado disabled:hover:bg-transparent";

export default function Paginacion({ total = 0, pagina = 1, porPagina = 20, alCambiar, className }) {
  const ultima = Math.max(1, Math.ceil(total / porPagina));
  if (total <= porPagina) return null;
  const desde = (pagina - 1) * porPagina + 1;
  const hasta = Math.min(total, pagina * porPagina);

  return (
    <nav aria-label="Paginación" className={clases("no-imprimir flex flex-col items-center gap-3 md:flex-row md:justify-between", className)}>
      <p className="text-sm text-texto-secundario">
        Mostrando {formatearEntero(desde)}–{formatearEntero(hasta)} de {formatearEntero(total)}
      </p>
      <ul className="flex items-center gap-1">
        <li>
          <button type="button" className={CLASES_BOTON} disabled={pagina <= 1} onClick={() => alCambiar?.(pagina - 1)}>
            <Icono nombre="chevron_left" />
            <span>Anterior</span>
          </button>
        </li>
        <li className="px-2 text-sm whitespace-nowrap text-texto md:hidden">
          Página {pagina} de {ultima}
        </li>
        {paginasVisibles(pagina, ultima).map((elemento) =>
          typeof elemento === "string" ? (
            <li key={elemento} aria-hidden="true" className="hidden px-1 text-texto-secundario md:block">
              …
            </li>
          ) : (
            <li key={elemento} className="hidden md:block">
              <button
                type="button"
                aria-current={elemento === pagina ? "page" : undefined}
                aria-label={`Página ${elemento}`}
                onClick={() => alCambiar?.(elemento)}
                className={clases(
                  CLASES_BOTON,
                  elemento === pagina && "bg-primario text-texto-invertido hover:bg-primario-hover",
                )}
              >
                {elemento}
              </button>
            </li>
          ),
        )}
        <li>
          <button type="button" className={CLASES_BOTON} disabled={pagina >= ultima} onClick={() => alCambiar?.(pagina + 1)}>
            <span>Siguiente</span>
            <Icono nombre="chevron_right" />
          </button>
        </li>
      </ul>
    </nav>
  );
}

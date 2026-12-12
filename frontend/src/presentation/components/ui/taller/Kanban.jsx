// Tablero simple por columnas (F5, panel del técnico). Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/kanban.md
//
// columnas: [{ clave, titulo, icono?, elementos: [], vacio?: "texto" }]
// renderElemento(elemento) dibuja cada tarjeta; claveElemento(elemento) da su clave.
// No ordena ni agrupa: la pantalla manda las columnas ya armadas (urgentes arriba).
// Grande: columnas lado a lado (4); mediano: 2 por fila; pequeño: pestañas.

import { useId } from "react";

import Icono from "../Icono.jsx";
import Pestanas from "../Pestanas.jsx";
import { clases } from "../clases.js";

function ListaColumna({ columna, renderElemento, claveElemento }) {
  if (!columna.elementos.length) {
    return (
      <p className="rounded-md border border-dashed border-borde-fuerte px-3 py-6 text-center text-sm text-texto-secundario">
        {columna.vacio ?? "No hay órdenes aquí."}
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {columna.elementos.map((elemento) => (
        <li key={claveElemento(elemento)}>{renderElemento(elemento)}</li>
      ))}
    </ul>
  );
}

export default function Kanban({ etiqueta = "Tablero", columnas = [], renderElemento, claveElemento = (elemento) => elemento.id, className }) {
  const base = useId();
  const columnasLg = { 1: "lg:grid-cols-1", 2: "lg:grid-cols-2", 3: "lg:grid-cols-3", 4: "lg:grid-cols-4" }[
    Math.min(columnas.length, 4)
  ];

  return (
    <div className={className}>
      {/* Pequeño: pestañas */}
      <div className="md:hidden">
        <Pestanas
          etiqueta={etiqueta}
          pestanas={columnas.map((columna) => ({
            clave: columna.clave,
            etiqueta: columna.titulo,
            icono: columna.icono,
            contador: columna.elementos.length,
          }))}
        >
          {(clave) => {
            const columna = columnas.find((actual) => actual.clave === clave);
            return columna ? <ListaColumna columna={columna} renderElemento={renderElemento} claveElemento={claveElemento} /> : null;
          }}
        </Pestanas>
      </div>

      {/* Mediano y grande: columnas */}
      <div className={clases("hidden gap-4 md:grid md:grid-cols-2", columnasLg)}>
        {columnas.map((columna) => (
          <section
            key={columna.clave}
            aria-labelledby={`${base}-${columna.clave}`}
            className="flex flex-col gap-3 rounded-lg border border-borde bg-fondo p-3"
          >
            <h2 id={`${base}-${columna.clave}`} className="flex items-center gap-2 px-1 text-sm font-semibold text-texto">
              {columna.icono && <Icono nombre={columna.icono} tamano="sm" className="text-texto-secundario" />}
              <span className="flex-1">{columna.titulo}</span>
              <span className="rounded-full bg-neutral-suave px-2 py-0.5 text-xs text-neutral-fuerte tabular-nums">
                {columna.elementos.length}
                <span className="sr-only"> órdenes</span>
              </span>
            </h2>
            <ListaColumna columna={columna} renderElemento={renderElemento} claveElemento={claveElemento} />
          </section>
        ))}
      </div>
    </div>
  );
}

// Selector nativo. Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/campos.md
//
// Para listas cortas y fijas (rol, tipo, prioridad, técnico). Para buscar entre
// muchos registros (cliente, equipo, servicio) se usa SelectorConBusqueda.
// opciones: [{ valor, etiqueta, deshabilitada? }]. Las de formatos.js salen con opcionesDe().

import { useId } from "react";

import EnvolturaCampo, { CLASES_CONTROL, idsDescripcion } from "./EnvolturaCampo.jsx";
import Icono from "./Icono.jsx";
import { clases } from "./clases.js";

export default function Selector({
  etiqueta,
  id,
  opciones = [],
  textoVacio,
  obligatorio = false,
  etiquetaOculta = false,
  ayuda,
  error,
  className,
  ...resto
}) {
  const idGenerado = useId();
  const idCampo = id ?? idGenerado;

  return (
    <EnvolturaCampo
      id={idCampo}
      etiqueta={etiqueta}
      obligatorio={obligatorio}
      etiquetaOculta={etiquetaOculta}
      ayuda={ayuda}
      error={error}
      className={className}
    >
      <div className="relative">
        <select
          id={idCampo}
          required={obligatorio}
          aria-required={obligatorio || undefined}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={idsDescripcion(idCampo, { ayuda, error })}
          className={clases(CLASES_CONTROL, "min-h-(--alto-control) appearance-none pr-10")}
          {...resto}
        >
          {textoVacio !== undefined && <option value="">{textoVacio}</option>}
          {opciones.map((opcion) => (
            <option key={opcion.valor} value={opcion.valor} disabled={opcion.deshabilitada}>
              {opcion.etiqueta}
            </option>
          ))}
        </select>
        <Icono
          nombre="expand_more"
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-texto-secundario"
        />
      </div>
    </EnvolturaCampo>
  );
}

// Grupo de opciones (radios) para el control «opciones» de la sección 6:
// tipo de equipo, prioridad, método de pago, momento de la evidencia.
// Dueño: front-diseno-ui. Ficha: docs/frontend/componentes/casillas-y-opciones.md
//
// Cada opción es una tarjeta con su radio visible: la elegida se distingue por el
// radio marcado, el borde y el fondo, no solo por el color. Las flechas del
// teclado cambian de opción (comportamiento nativo).

import { useId } from "react";

import { MarcaObligatorio, MensajeError, TextoAyuda, idsDescripcion } from "./EnvolturaCampo.jsx";
import Icono from "./Icono.jsx";
import { clases } from "./clases.js";

export default function GrupoOpciones({
  leyenda,
  nombre,
  opciones = [],
  valor,
  alCambiar,
  obligatorio = false,
  ayuda,
  error,
  disabled = false,
  className,
}) {
  const id = useId();
  const nombreGrupo = nombre ?? id;

  return (
    <fieldset
      className={clases("flex flex-col gap-1.5", className)}
      aria-describedby={idsDescripcion(id, { ayuda, error })}
      disabled={disabled}
    >
      <legend className="mb-1.5 text-sm font-semibold text-texto">
        {leyenda}
        {obligatorio && <MarcaObligatorio />}
      </legend>
      <div className="flex flex-col gap-2 md:flex-row md:flex-wrap">
        {opciones.map((opcion) => (
          <label
            key={opcion.valor}
            className={clases(
              "flex min-h-(--alto-control) cursor-pointer items-center gap-3 rounded-md border border-borde-fuerte bg-superficie px-3 py-2",
              "hover:border-primario has-checked:border-primario has-checked:bg-primario-suave",
              "has-disabled:cursor-not-allowed has-disabled:border-borde has-disabled:bg-neutral-suave has-disabled:text-texto-deshabilitado",
              error && "border-peligro",
            )}
          >
            <input
              type="radio"
              name={nombreGrupo}
              value={opcion.valor}
              checked={valor === undefined ? undefined : valor === opcion.valor}
              onChange={() => alCambiar?.(opcion.valor)}
              aria-invalid={error ? "true" : undefined}
              className="size-5 shrink-0 cursor-pointer accent-primario disabled:cursor-not-allowed"
            />
            {opcion.icono && <Icono nombre={opcion.icono} className="text-texto-secundario" />}
            <span className="text-base text-texto">{opcion.etiqueta}</span>
          </label>
        ))}
      </div>
      <MensajeError id={`${id}-error`}>{error}</MensajeError>
      <TextoAyuda id={`${id}-ayuda`}>{ayuda}</TextoAyuda>
    </fieldset>
  );
}

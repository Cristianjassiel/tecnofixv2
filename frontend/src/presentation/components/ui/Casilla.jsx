// Casillas: casilla suelta, interruptor y grupo de casillas. Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/casillas-y-opciones.md

import { useId } from "react";

import { MarcaObligatorio, MensajeError, TextoAyuda, idsDescripcion } from "./EnvolturaCampo.jsx";
import { clases } from "./clases.js";

const CLASES_MARCA =
  "mt-0.5 size-5 shrink-0 cursor-pointer accent-primario disabled:cursor-not-allowed";

/** Casilla con su texto. Para «sí / no» sueltos y para cada opción de un grupo. */
export function Casilla({ etiqueta, id, ayuda, error, className, disabled, ...resto }) {
  const idGenerado = useId();
  const idCampo = id ?? idGenerado;
  return (
    <div className={clases("flex flex-col gap-1", className)}>
      <div className="flex min-h-(--alto-control) items-center gap-3">
        <input
          id={idCampo}
          type="checkbox"
          disabled={disabled}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={idsDescripcion(idCampo, { ayuda, error })}
          className={CLASES_MARCA}
          {...resto}
        />
        <label
          htmlFor={idCampo}
          className={clases("cursor-pointer text-base", disabled ? "text-texto-deshabilitado" : "text-texto")}
        >
          {etiqueta}
        </label>
      </div>
      <div className="pl-8">
        <MensajeError id={`${idCampo}-error`}>{error}</MensajeError>
        <TextoAyuda id={`${idCampo}-ayuda`}>{ayuda}</TextoAyuda>
      </div>
    </div>
  );
}

/**
 * Interruptor (por ejemplo, «Activo» del catálogo). Es una casilla con role="switch".
 * El estado se distingue por la posición de la perilla, no solo por el color.
 */
export function Interruptor({ etiqueta, id, ayuda, error, checked, className, disabled, ...resto }) {
  const idGenerado = useId();
  const idCampo = id ?? idGenerado;
  return (
    <div className={clases("flex flex-col gap-1", className)}>
      <label
        htmlFor={idCampo}
        className={clases(
          "group inline-flex min-h-(--alto-control) items-center gap-3",
          disabled ? "cursor-not-allowed" : "cursor-pointer",
        )}
      >
        <input
          id={idCampo}
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          aria-describedby={idsDescripcion(idCampo, { ayuda, error })}
          className="peer sr-only"
          {...resto}
        />
        <span
          aria-hidden="true"
          className={clases(
            "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 transition-colors",
            "border-borde-fuerte bg-neutral-suave peer-checked:border-primario peer-checked:bg-primario",
            "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-foco",
            "peer-disabled:border-borde peer-disabled:bg-neutral-suave",
            "[&>span]:translate-x-0.5 peer-checked:[&>span]:translate-x-5.5",
          )}
        >
          <span className="flex size-4 items-center justify-center rounded-full bg-superficie shadow-sm transition-[translate]" />
        </span>
        <span className={clases("text-base", disabled ? "text-texto-deshabilitado" : "text-texto")}>
          {etiqueta}
        </span>
      </label>
      <div>
        <MensajeError id={`${idCampo}-error`}>{error}</MensajeError>
        <TextoAyuda id={`${idCampo}-ayuda`}>{ayuda}</TextoAyuda>
      </div>
    </div>
  );
}

/**
 * Grupo de casillas (accesorios recibidos, filtros de estado).
 * opciones: [{ valor, etiqueta }]; valores: arreglo con los marcados;
 * alCambiar(nuevosValores).
 */
export function GrupoCasillas({
  leyenda,
  nombre,
  opciones = [],
  valores = [],
  alCambiar,
  obligatorio = false,
  ayuda,
  error,
  columnas = 2,
  className,
}) {
  const id = useId();
  const columnasMd = { 1: "", 2: "md:grid-cols-2", 3: "md:grid-cols-3", 4: "md:grid-cols-4" }[columnas];

  function alternar(valor, marcado) {
    const siguientes = marcado ? [...valores, valor] : valores.filter((actual) => actual !== valor);
    alCambiar?.(siguientes);
  }

  return (
    <fieldset
      className={clases("flex flex-col gap-1.5", className)}
      aria-describedby={idsDescripcion(id, { ayuda, error })}
      aria-invalid={error ? "true" : undefined}
    >
      <legend className="mb-1.5 text-sm font-semibold text-texto">
        {leyenda}
        {obligatorio && <MarcaObligatorio />}
      </legend>
      <div className={clases("grid grid-cols-1 gap-x-6", columnasMd)}>
        {opciones.map((opcion) => (
          <Casilla
            key={opcion.valor}
            name={nombre}
            value={opcion.valor}
            etiqueta={opcion.etiqueta}
            checked={valores.includes(opcion.valor)}
            onChange={(evento) => alternar(opcion.valor, evento.target.checked)}
            disabled={opcion.deshabilitada}
          />
        ))}
      </div>
      <MensajeError id={`${id}-error`}>{error}</MensajeError>
      <TextoAyuda id={`${id}-ayuda`}>{ayuda}</TextoAyuda>
    </fieldset>
  );
}

// Área de texto con contador de caracteres. Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/campos.md

import { useId } from "react";

import EnvolturaCampo, { CLASES_CONTROL, idsDescripcion } from "./EnvolturaCampo.jsx";
import { clases } from "./clases.js";

export default function AreaTexto({
  etiqueta,
  id,
  obligatorio = false,
  etiquetaOculta = false,
  ayuda,
  error,
  maxLength,
  value,
  filas = 4,
  className,
  ...resto
}) {
  const idGenerado = useId();
  const idCampo = id ?? idGenerado;
  const largo = typeof value === "string" ? value.length : 0;
  const cercaDelLimite = maxLength && largo > maxLength * 0.9;

  const contador = maxLength ? (
    <p
      id={`${idCampo}-contador`}
      className={clases(
        "shrink-0 text-xs tabular-nums",
        cercaDelLimite ? "font-semibold text-advertencia" : "text-texto-secundario",
      )}
    >
      {largo} / {maxLength}
      <span className="sr-only"> caracteres</span>
    </p>
  ) : null;

  return (
    <EnvolturaCampo
      id={idCampo}
      etiqueta={etiqueta}
      obligatorio={obligatorio}
      etiquetaOculta={etiquetaOculta}
      ayuda={ayuda}
      error={error}
      contador={contador}
      className={className}
    >
      <textarea
        id={idCampo}
        rows={filas}
        maxLength={maxLength}
        value={value}
        required={obligatorio}
        aria-required={obligatorio || undefined}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={idsDescripcion(idCampo, {
          ayuda,
          error,
          extra: maxLength ? `${idCampo}-contador` : undefined,
        })}
        className={clases(CLASES_CONTROL, "min-h-24 resize-y py-2 read-only:not-disabled:bg-fondo")}
        {...resto}
      />
    </EnvolturaCampo>
  );
}

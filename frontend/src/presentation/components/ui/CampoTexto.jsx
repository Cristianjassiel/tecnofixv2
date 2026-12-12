// Campo de texto (texto, correo, contraseña, número, fecha, búsqueda). Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/campos.md
//
// Los límites (mínimo, máximo, formato) salen de las reglas del arquitecto
// (tablas de la sección 6); aquí solo se muestran el error y la ayuda que llegan.

import { useId } from "react";

import EnvolturaCampo, { CLASES_CONTROL, idsDescripcion } from "./EnvolturaCampo.jsx";
import { clases } from "./clases.js";

export default function CampoTexto({
  etiqueta,
  id,
  tipo = "text",
  obligatorio = false,
  etiquetaOculta = false,
  ayuda,
  error,
  prefijo,
  sufijo,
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
        {prefijo && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-texto-secundario"
          >
            {prefijo}
          </span>
        )}
        <input
          id={idCampo}
          type={tipo}
          required={obligatorio}
          aria-required={obligatorio || undefined}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={idsDescripcion(idCampo, { ayuda, error })}
          className={clases(CLASES_CONTROL, "min-h-(--alto-control) read-only:not-disabled:bg-fondo", prefijo && "pl-7", sufijo && "pr-12")}
          {...resto}
        />
        {sufijo && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-sm text-texto-secundario"
          >
            {sufijo}
          </span>
        )}
      </div>
    </EnvolturaCampo>
  );
}

// Calificación con estrellas (F9, tabla 6.18). Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/estrellas.md
//
// Es un grupo de 5 radios: se usa con Tab para entrar y flechas para elegir.
// Cada estrella mide 44 px. Las elegidas van rellenas (forma distinta, no solo color).
// «soloLectura» la muestra como imagen con su texto («4 de 5 estrellas»).

import { useId, useState } from "react";

import { MarcaObligatorio, MensajeError, TextoAyuda, idsDescripcion } from "../EnvolturaCampo.jsx";
import Icono from "../Icono.jsx";
import { clases } from "../clases.js";

const DESCRIPCIONES = {
  1: "1 de 5, muy malo",
  2: "2 de 5",
  3: "3 de 5",
  4: "4 de 5",
  5: "5 de 5, excelente",
};

function EstrellasSoloLectura({ valor = 0, tamano, className }) {
  const entero = Math.round(Number(valor) || 0);
  return (
    <span
      role="img"
      aria-label={`Calificación: ${entero} de 5 estrellas`}
      className={clases("inline-flex items-center gap-0.5 text-advertencia", className)}
    >
      {[1, 2, 3, 4, 5].map((numero) => (
        <Icono
          key={numero}
          nombre="star"
          relleno={numero <= entero}
          tamano={tamano === "lg" ? "xl" : "md"}
          className={numero <= entero ? undefined : "text-borde-fuerte"}
        />
      ))}
    </span>
  );
}

export default function Estrellas({
  leyenda = "¿Cómo calificas el servicio?",
  nombre,
  valor,
  alCambiar,
  obligatorio = false,
  ayuda,
  error,
  soloLectura = false,
  tamano = "lg",
  disabled = false,
  className,
}) {
  const id = useId();
  const [encima, setEncima] = useState(null);

  if (soloLectura) return <EstrellasSoloLectura valor={valor} tamano={tamano} className={className} />;

  const mostrado = encima ?? valor ?? 0;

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
      <div className="flex items-center gap-1" onMouseLeave={() => setEncima(null)}>
        {[1, 2, 3, 4, 5].map((numero) => {
          const llena = numero <= mostrado;
          return (
            <label
              key={numero}
              onMouseEnter={() => !disabled && setEncima(numero)}
              className={clases(
                "flex items-center justify-center rounded-md",
                tamano === "lg" ? "size-11" : "size-9",
                disabled ? "cursor-not-allowed" : "cursor-pointer hover:bg-advertencia-suave",
                "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foco",
              )}
            >
              <input
                type="radio"
                name={nombre ?? id}
                value={numero}
                checked={valor === numero}
                onChange={() => alCambiar?.(numero)}
                aria-invalid={error ? "true" : undefined}
                className="sr-only"
              />
              <span className="sr-only">{DESCRIPCIONES[numero]}</span>
              <Icono
                nombre="star"
                relleno={llena}
                tamano={tamano === "lg" ? "xl" : "lg"}
                className={disabled ? "text-texto-deshabilitado" : llena ? "text-advertencia" : "text-borde-fuerte"}
              />
            </label>
          );
        })}
        <span className="ml-2 text-sm font-semibold text-texto tabular-nums" aria-hidden="true">
          {valor ? `${valor} de 5` : ""}
        </span>
      </div>
      <MensajeError id={`${id}-error`}>{error}</MensajeError>
      <TextoAyuda id={`${id}-ayuda`}>{ayuda}</TextoAyuda>
    </fieldset>
  );
}

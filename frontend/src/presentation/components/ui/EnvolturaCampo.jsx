// Etiqueta, ayuda y error de un campo. Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/campos.md
//
// Todos los campos la usan para verse y anunciarse igual:
// - La etiqueta siempre existe (si se oculta, queda para lectores de pantalla).
// - «*» marca lo obligatorio, con el texto «(obligatorio)» para lectores de pantalla.
// - La ayuda y el error se ligan al control con aria-describedby.

import Icono from "./Icono.jsx";
import { clases } from "./clases.js";

/** Clases comunes de los controles de texto, selectores y áreas. */
export const CLASES_CONTROL =
  "block w-full rounded-md border border-borde-fuerte bg-superficie px-3 text-base text-texto " +
  "placeholder:text-texto-secundario hover:border-texto transition-colors " +
  "disabled:cursor-not-allowed disabled:border-borde disabled:bg-neutral-suave disabled:text-texto-deshabilitado " +
  "aria-invalid:border-peligro aria-invalid:ring-1 aria-invalid:ring-peligro";

/** Ids de la ayuda y del error para aria-describedby. */
export function idsDescripcion(id, { ayuda, error, extra } = {}) {
  const ids = [error && `${id}-error`, ayuda && `${id}-ayuda`, extra].filter(Boolean);
  return ids.length ? ids.join(" ") : undefined;
}

export function MarcaObligatorio() {
  return (
    <>
      <span aria-hidden="true" className="text-peligro">
        {" *"}
      </span>
      <span className="sr-only"> (obligatorio)</span>
    </>
  );
}

export function MensajeError({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} className="flex items-start gap-1 text-sm font-medium text-peligro">
      <Icono nombre="error" tamano="sm" className="mt-0.5" />
      <span>{children}</span>
    </p>
  );
}

export function TextoAyuda({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} className="text-sm text-texto-secundario">
      {children}
    </p>
  );
}

export default function EnvolturaCampo({
  id,
  etiqueta,
  obligatorio = false,
  etiquetaOculta = false,
  ayuda,
  error,
  contador,
  className,
  children,
}) {
  return (
    <div className={clases("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className={clases("text-sm font-semibold text-texto", etiquetaOculta && "sr-only")}>
        {etiqueta}
        {obligatorio && <MarcaObligatorio />}
      </label>
      {children}
      {(error || ayuda || contador) && (
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <MensajeError id={`${id}-error`}>{error}</MensajeError>
            <TextoAyuda id={`${id}-ayuda`}>{ayuda}</TextoAyuda>
          </div>
          {contador}
        </div>
      )}
    </div>
  );
}

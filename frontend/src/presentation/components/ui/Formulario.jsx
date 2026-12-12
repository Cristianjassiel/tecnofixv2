// Formulario con el comportamiento estándar. Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/formulario.md
//
// - No usa la validación del navegador (noValidate): los errores los da la regla
//   del arquitecto y los del servidor llegan en «errores» (formato único del backend).
// - Si llegan errores por campo, lleva el foco al primer campo con error.
// - Un error general (mensaje de la API) se muestra arriba como aviso de peligro.
// - El botón de enviar usa Boton con «cargando» para impedir el doble envío.

import { useEffect, useRef } from "react";

import Aviso from "./Aviso.jsx";
import { clases } from "./clases.js";

export function Formulario({ alEnviar, errores, errorGeneral, tituloError = "No se pudo guardar", children, className, ...resto }) {
  const referencia = useRef(null);

  useEffect(() => {
    if (!errores || !Object.values(errores).some(Boolean)) return;
    const primero = referencia.current?.querySelector('[aria-invalid="true"]');
    primero?.focus();
  }, [errores]);

  return (
    <form
      ref={referencia}
      noValidate
      onSubmit={(evento) => {
        evento.preventDefault();
        alEnviar?.(evento);
      }}
      className={clases("flex flex-col gap-5", className)}
      {...resto}
    >
      {errorGeneral && (
        <Aviso variante="peligro" titulo={tituloError}>
          {errorGeneral}
        </Aviso>
      )}
      {children}
    </form>
  );
}

/** Nota que explica la marca de obligatorio. Va arriba del formulario. */
export function NotaObligatorios() {
  return (
    <p className="text-sm text-texto-secundario">
      Los campos marcados con <span className="font-semibold text-peligro">*</span> son obligatorios.
    </p>
  );
}

/**
 * Fila de botones del formulario. En pantallas pequeñas se apilan a todo el ancho,
 * con la acción principal arriba (va al final en el código); en mediano y grande
 * se alinean a la derecha.
 */
export function AccionesFormulario({ children, className }) {
  return (
    <div className={clases("flex flex-col-reverse gap-3 pt-2 md:flex-row md:justify-end", className)}>{children}</div>
  );
}

/** Rejilla de campos: una columna en pequeño, dos desde mediano. */
export function FilaCampos({ columnas = 2, children, className }) {
  const columnasMd = { 1: "", 2: "md:grid-cols-2", 3: "md:grid-cols-3" }[columnas];
  return <div className={clases("grid grid-cols-1 gap-5", columnasMd, className)}>{children}</div>;
}

export default Formulario;

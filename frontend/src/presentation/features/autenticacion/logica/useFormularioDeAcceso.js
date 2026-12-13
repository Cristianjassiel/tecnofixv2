// Estado de los formularios de acceso (P1, P2 y P4). Dueño: front-autenticacion.
// Valida con las reglas del arquitecto (domain/rules, tablas 6.1 a 6.3): aquí
// no se repite ningún límite.

import { useState } from "react";

import { CONTROLES } from "../../../../domain/rules/controles.js";
import { validarFormulario, valoresIniciales } from "../../../../domain/rules/validar.js";

const TIPO_DE_ENTRADA = {
  [CONTROLES.texto]: "text",
  [CONTROLES.contrasena]: "password",
  [CONTROLES.correo]: "email",
};

/**
 * Propiedades de CampoTexto (Diseño UI) que salen de la definición del campo.
 * @param {Object} definicion  Campo de domain/rules/formularios.js.
 */
export function propiedadesDeCampo(definicion) {
  return {
    name: definicion.campo,
    etiqueta: definicion.etiqueta,
    tipo: TIPO_DE_ENTRADA[definicion.control] ?? "text",
    obligatorio: Boolean(definicion.obligatorio),
    placeholder: definicion.placeholder,
    ayuda: definicion.ayuda,
    autoComplete: definicion.autocomplete,
    maxLength: definicion.maximo,
    // El correo y el usuario no se corrigen ni se capitalizan en el teléfono.
    ...(definicion.control !== CONTROLES.contrasena && {
      autoCapitalize: "none",
      autoCorrect: "off",
      spellCheck: false,
    }),
  };
}

/**
 * @param {ReturnType<typeof import("../../../../domain/rules/formularios.js").FORMULARIO_INICIAR_SESION>} formulario
 */
export function useFormularioDeAcceso(formulario) {
  const [valores, setValores] = useState(() => valoresIniciales(formulario));
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState(null);

  /** onChange de un campo: guarda el valor y quita su error. */
  function alCambiar(evento) {
    const { name, value } = evento.target;
    setValores((anteriores) => ({ ...anteriores, [name]: value }));
    setErrores((anteriores) => (anteriores[name] ? { ...anteriores, [name]: undefined } : anteriores));
  }

  /** Valida todo. Si hay errores los muestra (el Formulario lleva el foco al primero). */
  function validar() {
    const resultado = validarFormulario(formulario, valores);
    setErrores(resultado.errores);
    setErrorGeneral(null);
    return resultado;
  }

  /** Propiedades completas de CampoTexto para un campo. */
  function campo(nombre) {
    const definicion = formulario.campos.find((d) => d.campo === nombre);
    return {
      ...propiedadesDeCampo(definicion),
      value: valores[nombre] ?? "",
      onChange: alCambiar,
      error: errores[nombre],
    };
  }

  return { valores, setValores, errores, setErrores, errorGeneral, setErrorGeneral, validar, campo };
}

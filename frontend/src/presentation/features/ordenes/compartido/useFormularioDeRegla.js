// Estado de un formulario que valida con las reglas del arquitecto (sección 6).
// Dueño: front-flujo-ordenes.
//
// Reglas de formularios de Diseño UI (docs/frontend/componentes/formulario.md):
// - Valida al salir del campo y al enviar, con los límites exactos de la sección 6.
// - Al enviar con errores, «errores» cambia y el Formulario lleva el foco al primero.
// - Los errores del servidor (400) se ponen en sus campos; el mensaje, arriba.

import { useCallback, useMemo, useRef, useState } from "react";

import { campoDe, validarCampo, validarFormulario } from "../../../../domain/rules/validar.js";
import { hoyEnMexico } from "../../../../domain/rules/fechas.js";

/**
 * @param {Object} formulario  Definición de domain/rules/formularios.js.
 * @param {Object} iniciales   Valores iniciales.
 * @param {{hoy?: string}} [opciones]
 */
export function useFormularioDeRegla(formulario, iniciales, { hoy } = {}) {
  const [valores, setValores] = useState(iniciales);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState(null);
  const valoresActuales = useRef(valores);
  valoresActuales.current = valores;
  const fechaDeHoy = hoy ?? hoyEnMexico();

  const validarUno = useCallback(
    (campo, valoresDeLaForma) => {
      const definicion = campoDe(formulario, campo);
      if (!definicion) return null;
      return validarCampo(definicion, valoresDeLaForma[campo], { valores: valoresDeLaForma, hoy: fechaDeHoy }).error;
    },
    [formulario, fechaDeHoy],
  );

  const cambiar = useCallback(
    (campo, valor) => {
      const siguientes = { ...valoresActuales.current, [campo]: valor };
      valoresActuales.current = siguientes;
      setValores(siguientes);
      // Si el campo ya mostraba un error, se revisa otra vez mientras se corrige.
      setErrores((actuales) => {
        if (!actuales[campo]) return actuales;
        return { ...actuales, [campo]: validarUno(campo, siguientes) ?? undefined };
      });
    },
    [validarUno],
  );

  const salir = useCallback(
    (campo) => {
      const error = validarUno(campo, valoresActuales.current);
      setErrores((actuales) => (actuales[campo] === (error ?? undefined) ? actuales : { ...actuales, [campo]: error ?? undefined }));
    },
    [validarUno],
  );

  /**
   * Valida todo. Devuelve { valido, datos }. Con «soloEstos», valida solo esos
   * campos (edición con PATCH: solo lo que cambió).
   */
  const validar = useCallback(
    ({ soloEstos } = {}) => {
      const aValidar = soloEstos
        ? Object.fromEntries(soloEstos.map((campo) => [campo, valoresActuales.current[campo]]))
        : valoresActuales.current;
      const resultado = validarFormulario(formulario, aValidar, { hoy: fechaDeHoy, parcial: Boolean(soloEstos) });
      setErrores({ ...resultado.errores });
      if (resultado.valido) setErrorGeneral(null);
      return resultado;
    },
    [formulario, fechaDeHoy],
  );

  /** Errores del servidor: por campo y el mensaje general. */
  const ponerErroresDelServidor = useCallback((porCampo = {}, mensaje = null) => {
    const { general, ...resto } = porCampo;
    setErrores({ ...resto });
    setErrorGeneral(general ?? mensaje);
  }, []);

  const reiniciar = useCallback((nuevos) => {
    valoresActuales.current = nuevos;
    setValores(nuevos);
    setErrores({});
    setErrorGeneral(null);
  }, []);

  return useMemo(
    () => ({
      valores,
      errores,
      errorGeneral,
      hoy: fechaDeHoy,
      cambiar,
      salir,
      validar,
      ponerErroresDelServidor,
      setErrorGeneral,
      reiniciar,
    }),
    [valores, errores, errorGeneral, fechaDeHoy, cambiar, salir, validar, ponerErroresDelServidor, reiniciar],
  );
}

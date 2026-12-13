// Modal con un formulario de la sección 6 y el envío estándar. Dueño: front-flujo-ordenes.
//
// Compone el Modal y el Formulario de Diseño UI:
// - el botón de enviar está en el pie, ligado al formulario por «form», y se
//   deshabilita mientras se envía (Boton con «cargando»);
// - mientras se envía, el modal no se puede cerrar («ocupado»);
// - el Formulario lleva el foco al primer error.
//
// useEnvioDeFormulario() hace el envío: valida, llama al caso de uso y reparte
// el error según compartido/errores.js.

import { useCallback, useId, useState } from "react";

import { Boton, Formulario, Modal, NotaObligatorios } from "../../../components/ui/index.js";
import { DESTINOS_DE_ERROR, clasificarError, mensajeDeError } from "./errores.js";

/**
 * @param {Object} parametros
 * @param {ReturnType<import("./useFormularioDeRegla.js").useFormularioDeRegla>} parametros.forma
 * @param {(datos: Object) => Promise<any>} parametros.ejecutar  Llama al caso de uso.
 * @param {(resultado: any, datos: Object) => void} parametros.alTerminar  Éxito.
 * @param {(error: Error) => void} parametros.alCambiarLaOrden  409, 403 o 404: recargar.
 * @param {() => ({soloEstos?: string[]}|null)} [parametros.queValidar]
 *   Por ejemplo, en «Editar orden», solo los campos que cambiaron. Si devuelve
 *   null, no hay nada que enviar.
 */
export function useEnvioDeFormulario({ forma, ejecutar, alTerminar, alCambiarLaOrden, queValidar }) {
  const [enviando, setEnviando] = useState(false);

  const enviar = useCallback(async () => {
    if (enviando) return;
    const opciones = queValidar ? queValidar() : {};
    if (opciones === null) {
      forma.setErrorGeneral("No cambiaste ningún dato.");
      return;
    }
    const { valido, datos } = forma.validar(opciones);
    if (!valido) return;
    setEnviando(true);
    try {
      const resultado = await ejecutar(datos);
      setEnviando(false);
      alTerminar?.(resultado, datos);
    } catch (error) {
      setEnviando(false);
      const destino = clasificarError(error);
      if (destino === DESTINOS_DE_ERROR.campos) {
        forma.ponerErroresDelServidor(error.errores, error.mensaje);
      } else if (destino === DESTINOS_DE_ERROR.recargar && alCambiarLaOrden) {
        alCambiarLaOrden(error);
      } else {
        forma.setErrorGeneral(mensajeDeError(error));
      }
    }
  }, [enviando, queValidar, forma, ejecutar, alTerminar, alCambiarLaOrden]);

  return { enviando, enviar };
}

export default function ModalDeFormulario({
  abierto,
  alCerrar,
  titulo,
  descripcion,
  tamano = "md",
  forma,
  enviando,
  alEnviar,
  textoEnviar,
  textoEnviando = "Guardando…",
  varianteEnviar = "primario",
  conNotaDeObligatorios = true,
  tituloError = "No se pudo guardar",
  children,
}) {
  const idFormulario = useId();
  return (
    <Modal
      abierto={abierto}
      alCerrar={alCerrar}
      titulo={titulo}
      descripcion={descripcion}
      tamano={tamano}
      ocupado={enviando}
      pie={
        <>
          <Boton variante="secundario" onClick={alCerrar} disabled={enviando}>
            Cancelar
          </Boton>
          <Boton
            type="submit"
            form={idFormulario}
            variante={varianteEnviar}
            cargando={enviando}
            textoCargando={textoEnviando}
          >
            {textoEnviar}
          </Boton>
        </>
      }
    >
      <Formulario
        id={idFormulario}
        alEnviar={alEnviar}
        errores={forma.errores}
        errorGeneral={forma.errorGeneral}
        tituloError={tituloError}
      >
        {conNotaDeObligatorios && <NotaObligatorios />}
        {children}
      </Formulario>
    </Modal>
  );
}

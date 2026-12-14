// «Nuevo cliente» y «Nuevo equipo» desde la nueva orden (F1).
// Dueño: front-flujo-ordenes. Documento del frontend 4.7 (F1), 6.4 y 6.5.
//
// Los campos los dibuja front-crud (FormularioClienteCrud y FormularioEquipoCrud),
// que no valida ni guarda. Aquí se guardan los valores, se validan con las reglas
// del dominio, se crea el registro con los casos de uso y se entrega a F1, que
// decide qué queda seleccionado.
//
// Los formularios de front-crud no avisan cuando la persona sale de un campo: se
// valida al enviar y, desde ahí, cada campo con error se revisa mientras se corrige.

import { useRef, useState } from "react";

import { useCasosDeUso } from "../../../../composicion/ProveedorDeCasosDeUso.jsx";
import { FORMULARIO_CLIENTE, FORMULARIO_EQUIPO } from "../../../../domain/rules/formularios.js";
import { validarFormulario, valoresIniciales } from "../../../../domain/rules/validar.js";
import { FormularioClienteCrud, FormularioEquipoCrud, erroresPorCampoCrud, prepararDatosCrud } from "../../crud/index.js";
import { mensajeDeError } from "../compartido/errores.js";
import ModalDeFormulario from "../compartido/ModalDeFormulario.jsx";
import { useFormularioDeRegla } from "../compartido/useFormularioDeRegla.js";

/** Qué regla, qué recurso de front-crud y qué caso de uso usa cada alta. */
export const ALTAS = Object.freeze({
  cliente: Object.freeze({
    recurso: "clientes",
    formulario: FORMULARIO_CLIENTE,
    crear: (casosDeUso, datos) => casosDeUso.clientes.crearCliente(datos),
  }),
  equipo: Object.freeze({
    recurso: "equipos",
    formulario: FORMULARIO_EQUIPO,
    crear: (casosDeUso, datos) => casosDeUso.equipos.crearEquipo(datos),
  }),
});

/**
 * Valida y crea el registro. No lanza: devuelve el registro creado o los errores
 * que se muestran en el formulario.
 * @param {{recurso: string, formulario: Object, crear: Function}} alta  Una de ALTAS.
 * @param {Object} casosDeUso
 * @param {Object} valores  Lo que capturó la persona.
 * @returns {Promise<{registro: Object|null, errores: Object, errorGeneral: string|null}>}
 */
export async function registrarAlta(alta, casosDeUso, valores) {
  const { valido, errores, datos } = validarFormulario(alta.formulario, valores);
  if (!valido) return { registro: null, errores, errorGeneral: null };
  try {
    const registro = await alta.crear(casosDeUso, prepararDatosCrud(alta.recurso, datos, "crear"));
    return { registro, errores: {}, errorGeneral: null };
  } catch (error) {
    return { registro: null, errores: erroresPorCampoCrud(error), errorGeneral: mensajeDeError(error) };
  }
}

/** Cliente elegido en F1 ({ valor, etiqueta, detalle }) con la forma que espera front-crud. */
export function clienteParaCrud(opcion) {
  return { id: opcion.valor, nombreCompleto: opcion.etiqueta, telefono: opcion.detalle };
}

/** Los valores del equipo, siempre con el cliente elegido en F1: ningún otro se puede enviar. */
export function conClienteFijo(valores, cliente) {
  return { ...valores, cliente: cliente?.valor ?? "" };
}

/**
 * Estado y envío de un modal de alta. Al cerrar o al guardar se limpia, para que
 * la próxima vez abra vacío. «completar» agrega los valores que no captura la persona.
 */
function useAlta(alta, { alGuardar, alCerrar, completar = (valores) => valores }) {
  const casosDeUso = useCasosDeUso();
  const forma = useFormularioDeRegla(alta.formulario, valoresIniciales(alta.formulario));
  const [enviando, setEnviando] = useState(false);
  const enCurso = useRef(false); // Impide un segundo envío aun antes de volver a dibujar.

  function cerrar() {
    if (enCurso.current) return;
    forma.reiniciar(valoresIniciales(alta.formulario));
    alCerrar();
  }

  async function enviar() {
    if (enCurso.current) return;
    enCurso.current = true;
    setEnviando(true);
    const { registro, errores, errorGeneral } = await registrarAlta(alta, casosDeUso, completar(forma.valores));
    enCurso.current = false;
    setEnviando(false);
    if (!registro) {
      forma.ponerErroresDelServidor(errores, errorGeneral);
      return;
    }
    forma.reiniciar(valoresIniciales(alta.formulario));
    alGuardar(registro);
  }

  return { forma, enviando, enviar, cerrar };
}

/** Modal «Nuevo cliente». «alGuardar» recibe el Cliente que devolvió la API. */
export function ModalNuevoCliente({ abierto, alGuardar, alCerrar }) {
  const { forma, enviando, enviar, cerrar } = useAlta(ALTAS.cliente, { alGuardar, alCerrar });
  return (
    <ModalDeFormulario
      abierto={abierto}
      alCerrar={cerrar}
      titulo="Nuevo cliente"
      tamano="lg"
      forma={forma}
      enviando={enviando}
      alEnviar={enviar}
      textoEnviar="Guardar cliente"
      tituloError="No se pudo guardar el cliente"
    >
      <FormularioClienteCrud valores={forma.valores} alCambiar={forma.cambiar} errores={forma.errores} modo="crear" />
    </ModalDeFormulario>
  );
}

/**
 * Modal «Nuevo equipo», con el cliente ya fijado. El selector de front-crud recibe
 * solo a ese cliente y sus cambios se ignoran, así que no se puede dejar vacío.
 * @param {Object} props
 * @param {{valor: number, etiqueta: string, detalle: string}|null} props.cliente  Opción elegida en F1.
 * @param {(equipo: Object) => void} props.alGuardar  Recibe el Equipo que devolvió la API.
 */
export function ModalNuevoEquipo({ abierto, cliente, alGuardar, alCerrar }) {
  const { forma, enviando, enviar, cerrar } = useAlta(ALTAS.equipo, {
    alGuardar,
    alCerrar,
    completar: (valores) => conClienteFijo(valores, cliente),
  });
  return (
    <ModalDeFormulario
      abierto={abierto && Boolean(cliente)}
      alCerrar={cerrar}
      titulo="Nuevo equipo"
      descripcion={cliente ? `Se registra a nombre de ${cliente.etiqueta}.` : undefined}
      tamano="lg"
      forma={forma}
      enviando={enviando}
      alEnviar={enviar}
      textoEnviar="Guardar equipo"
      tituloError="No se pudo guardar el equipo"
    >
      <FormularioEquipoCrud
        valores={conClienteFijo(forma.valores, cliente)}
        alCambiar={(campo, valor) => {
          if (campo !== "cliente") forma.cambiar(campo, valor);
        }}
        errores={forma.errores}
        clientes={cliente ? [clienteParaCrud(cliente)] : []}
        modo="crear"
      />
    </ModalDeFormulario>
  );
}

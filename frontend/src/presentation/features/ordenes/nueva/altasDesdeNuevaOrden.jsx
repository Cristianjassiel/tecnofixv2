// ============================================================================
// PUNTO DE INTEGRACIÓN CON FRONT-CRUD — PENDIENTE
// ============================================================================
// «Nuevo cliente» y «Nuevo equipo» de F1 (documento del frontend 4.7, F1) usan los
// formularios reutilizables que publica front-crud (tablas 6.4 y 6.5). Flujo de
// órdenes NO los construye (ficha del agente): solo los mete en un modal y decide
// qué cliente o equipo queda seleccionado al guardar.
//
// Al paso 3 todavía no están en main. Mientras FORMULARIO_DE_CLIENTE y
// FORMULARIO_DE_EQUIPO sean null, F1 no muestra «Nuevo cliente» ni «Nuevo
// equipo» y funciona con clientes y equipos ya registrados.
//
// Para conectarlos, cuando CRUD los publique, basta con importar sus componentes
// aquí y asignarlos a las dos constantes. Contrato que se le propone a CRUD
// (pendiente de confirmar con el orquestador):
//   <FormularioCliente alGuardar={(cliente) => …} alCancelar={() => …} />
//   <FormularioEquipo clienteFijo={idDelCliente} alGuardar={(equipo) => …} alCancelar={() => …} />
// «alGuardar» recibe el Cliente o el Equipo que devolvió la API al crearlo.
// Si CRUD publica otra forma, solo cambia este archivo.
// ============================================================================

import { Modal } from "../../../components/ui/index.js";

/** Formulario reutilizable de cliente de front-crud (6.4). Pendiente: null. */
export const FORMULARIO_DE_CLIENTE = null;

/** Formulario reutilizable de equipo de front-crud (6.5). Pendiente: null. */
export const FORMULARIO_DE_EQUIPO = null;

export const ALTA_DE_CLIENTE_DISPONIBLE = FORMULARIO_DE_CLIENTE !== null;
export const ALTA_DE_EQUIPO_DISPONIBLE = FORMULARIO_DE_EQUIPO !== null;

/** Modal «Nuevo cliente»: al guardar, F1 lo deja seleccionado. */
export function ModalNuevoCliente({ abierto, alGuardar, alCerrar }) {
  const FormularioCliente = FORMULARIO_DE_CLIENTE;
  if (!FormularioCliente || !abierto) return null;
  return (
    <Modal abierto={abierto} alCerrar={alCerrar} titulo="Nuevo cliente" tamano="lg">
      <FormularioCliente alGuardar={alGuardar} alCancelar={alCerrar} />
    </Modal>
  );
}

/** Modal «Nuevo equipo», con el cliente ya fijado: al guardar, F1 lo deja seleccionado. */
export function ModalNuevoEquipo({ abierto, idCliente, alGuardar, alCerrar }) {
  const FormularioEquipo = FORMULARIO_DE_EQUIPO;
  if (!FormularioEquipo || !abierto) return null;
  return (
    <Modal abierto={abierto} alCerrar={alCerrar} titulo="Nuevo equipo" tamano="lg">
      <FormularioEquipo clienteFijo={idCliente} alGuardar={alGuardar} alCancelar={alCerrar} />
    </Modal>
  );
}

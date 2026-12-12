// Confirmación de acciones destructivas o que no se pueden deshacer.
// Dueño: front-diseno-ui. Ficha: docs/frontend/componentes/confirmar-accion.md
//
// El foco inicial va a «Cancelar», la opción segura. El botón de confirmar dice
// la acción exacta («Eliminar cliente», «Rechazar»), nunca solo «Aceptar».
// «children» permite un campo extra (por ejemplo, el comentario de F8).

import Boton from "./Boton.jsx";
import Icono from "./Icono.jsx";
import Modal from "./Modal.jsx";

export default function ConfirmarAccion({
  abierto,
  titulo,
  mensaje,
  textoConfirmar,
  textoCancelar = "Cancelar",
  variante = "peligro",
  cargando = false,
  alConfirmar,
  alCancelar,
  children,
}) {
  return (
    <Modal
      abierto={abierto}
      alCerrar={alCancelar}
      titulo={titulo}
      tamano="sm"
      ocupado={cargando}
      pie={
        <>
          <Boton variante="secundario" onClick={alCancelar} disabled={cargando} data-enfoque-inicial>
            {textoCancelar}
          </Boton>
          <Boton variante={variante} onClick={alConfirmar} cargando={cargando}>
            {textoConfirmar}
          </Boton>
        </>
      }
    >
      <div className="flex gap-3">
        {variante === "peligro" && (
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-peligro-suave text-peligro">
            <Icono nombre="warning" />
          </span>
        )}
        <div className="flex flex-1 flex-col gap-4">
          {mensaje && <p className="text-base text-texto">{mensaje}</p>}
          {children}
        </div>
      </div>
    </Modal>
  );
}

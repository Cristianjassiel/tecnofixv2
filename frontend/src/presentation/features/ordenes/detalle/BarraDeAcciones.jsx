// Barra de acciones de F3: un botón por acción permitida y siempre «Ver ticket».
// Dueño: front-flujo-ordenes.

import { Link } from "react-router";

import { Boton } from "../../../components/ui/index.js";
import { accionesVisibles } from "./acciones.js";

export default function BarraDeAcciones({ folio, accionesPermitidas, alElegir }) {
  const botones = accionesVisibles(accionesPermitidas);
  return (
    <div role="toolbar" aria-label="Acciones de la orden" className="no-imprimir flex flex-col gap-2 md:flex-row md:flex-wrap">
      {botones.map((boton) => (
        <Boton
          key={boton.accion}
          variante={boton.variante}
          icono={boton.icono}
          data-accion={boton.accion}
          onClick={() => alElegir?.(boton.accion)}
        >
          {boton.etiqueta}
        </Boton>
      ))}
      <Boton como={Link} to={`/ordenes/${folio}/ticket`} variante="fantasma" icono="print">
        Ver ticket
      </Boton>
    </div>
  );
}

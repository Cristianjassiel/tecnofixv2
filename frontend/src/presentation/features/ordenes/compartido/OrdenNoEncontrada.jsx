// Orden inexistente o ajena (la API responde 404 en los dos casos, técnico 7).
// Dueño: front-flujo-ordenes. El mismo mensaje en ambos casos, para no revelar
// que la orden existe. La pantalla E2 general es de Navegación; esta es la de
// dentro de las pantallas del flujo.

import { Link } from "react-router";

import { Boton, EstadoVacio, Tarjeta } from "../../../components/ui/index.js";

export default function OrdenNoEncontrada({ volverA = "/ordenes", textoVolver = "Ir a las órdenes" }) {
  return (
    <Tarjeta relleno={false}>
      <EstadoVacio
        icono="search_off"
        titulo="No encontramos esta orden"
        mensaje="Revisa el folio. Puede que no exista o que no tengas acceso a ella."
        accion={
          <Boton como={Link} to={volverA} variante="secundario" icono="arrow_back">
            {textoVolver}
          </Boton>
        }
      />
    </Tarjeta>
  );
}

import { BrowserRouter } from "react-router";

import { ProveedorDeSesion } from "./presentation/features/autenticacion/index.js";
import { RutasAplicacion } from "./presentation/navegacion/RutasAplicacion.jsx";

export default function App() {
  return (
    <BrowserRouter>
      <ProveedorDeSesion>
        <RutasAplicacion />
      </ProveedorDeSesion>
    </BrowserRouter>
  );
}

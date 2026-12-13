import { BrowserRouter } from "react-router";

import { ProveedorNotificaciones } from "./presentation/components/ui/index.js";
import { ProveedorDeSesion } from "./presentation/features/autenticacion/index.js";
import { RutasAplicacion } from "./presentation/navigation/RutasAplicacion.jsx";

export default function App() {
  return (
    <ProveedorNotificaciones>
      <BrowserRouter>
        <ProveedorDeSesion>
          <RutasAplicacion />
        </ProveedorDeSesion>
      </BrowserRouter>
    </ProveedorNotificaciones>
  );
}

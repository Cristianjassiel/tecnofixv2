// Punto de entrada del frontend. Dueño: front-arquitecto.
// Arma la composición (datos simulados o API real, según VITE_DATOS), carga la
// hoja de estilos de entrada (de Diseño UI) y monta la aplicación dentro del
// proveedor de casos de uso. El router, los layouts y la sesión los agregan sus
// dueños dentro de App.jsx.

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "./App.jsx";
import { crearComposicion } from "./composicion/index.js";
import { ProveedorDeCasosDeUso } from "./composicion/ProveedorDeCasosDeUso.jsx";
import "./styles/global.css";

const raiz = createRoot(document.getElementById("raiz"));

crearComposicion()
  .then(({ casosDeUso }) => {
    raiz.render(
      <StrictMode>
        <ProveedorDeCasosDeUso casosDeUso={casosDeUso}>
          <App />
        </ProveedorDeCasosDeUso>
      </StrictMode>,
    );
  })
  .catch((error) => {
    console.error("No se pudo iniciar TecnoFix Dolores.", error);
    raiz.render(
      <main>
        <h1>TecnoFix Dolores</h1>
        <p>No se pudo iniciar la aplicación. Recarga la página o avisa al equipo.</p>
      </main>,
    );
  });

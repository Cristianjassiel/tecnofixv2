// Proveedor de los casos de uso para las pantallas. Dueño: front-arquitecto.
//
// Uso en una pantalla:
//   import { useCasosDeUso } from "../../composicion/ProveedorDeCasosDeUso.jsx";
//   const { ordenes } = useCasosDeUso();
//   const pagina = await ordenes.listarOrdenes({ estado: ["recibido"] });

import { createContext, useContext } from "react";

const ContextoDeCasosDeUso = createContext(null);

export function ProveedorDeCasosDeUso({ casosDeUso, children }) {
  return <ContextoDeCasosDeUso.Provider value={casosDeUso}>{children}</ContextoDeCasosDeUso.Provider>;
}

/** Los casos de uso (sesion, clientes, equipos, catalogo, usuarios, ordenes, ...). */
export function useCasosDeUso() {
  const casosDeUso = useContext(ContextoDeCasosDeUso);
  if (!casosDeUso) {
    throw new Error("useCasosDeUso debe usarse dentro de <ProveedorDeCasosDeUso>.");
  }
  return casosDeUso;
}

// Contenedor común de P1 a P5. Dueño: front-autenticacion.
// LayoutPublico (Navegación) pone la marca y centra; aquí solo va la tarjeta
// con el título de la pantalla (h1) y su contenido.

import { Tarjeta } from "../../../components/ui/index.js";

export default function TarjetaDeAcceso({ titulo, descripcion, children }) {
  return (
    <Tarjeta titulo={titulo} nivelTitulo={1} descripcion={descripcion} className="mx-auto w-full max-w-md">
      {children}
    </Tarjeta>
  );
}

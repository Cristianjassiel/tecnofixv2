// Estado vacío y estado de error. Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/estado-vacio.md
//
// Ninguna pantalla queda en blanco: si no hay datos se dice por qué y qué hacer.
// Navegación los usa también para E1–E4 (sin permiso, no encontrado, error, sin conexión).

import Boton from "./Boton.jsx";
import Icono from "./Icono.jsx";
import { clases } from "./clases.js";

export function EstadoVacio({ icono = "inbox", titulo, mensaje, accion, nivelTitulo = 2, className }) {
  const Titulo = `h${nivelTitulo}`;
  return (
    <div className={clases("flex flex-col items-center gap-3 px-4 py-10 text-center", className)}>
      <span className="flex size-14 items-center justify-center rounded-full bg-neutral-suave text-texto-secundario">
        <Icono nombre={icono} tamano="xl" />
      </span>
      <Titulo className="text-lg font-semibold text-texto">{titulo}</Titulo>
      {mensaje && <p className="max-w-md text-sm text-texto-secundario">{mensaje}</p>}
      {accion && <div className="mt-2 w-full md:w-auto">{accion}</div>}
    </div>
  );
}

/** Error al cargar, con «Reintentar». El mensaje es el de la API o uno claro. */
export function EstadoError({
  icono = "error",
  titulo = "No se pudo cargar la información",
  mensaje = "Revisa tu conexión e inténtalo de nuevo.",
  alReintentar,
  textoReintentar = "Reintentar",
  nivelTitulo = 2,
  className,
}) {
  const Titulo = `h${nivelTitulo}`;
  return (
    <div role="alert" className={clases("flex flex-col items-center gap-3 px-4 py-10 text-center", className)}>
      <span className="flex size-14 items-center justify-center rounded-full bg-peligro-suave text-peligro">
        <Icono nombre={icono} tamano="xl" />
      </span>
      <Titulo className="text-lg font-semibold text-texto">{titulo}</Titulo>
      {mensaje && <p className="max-w-md text-sm text-texto-secundario">{mensaje}</p>}
      {alReintentar && (
        <div className="mt-2 w-full md:w-auto">
          <Boton variante="secundario" icono="refresh" onClick={alReintentar}>
            {textoReintentar}
          </Boton>
        </div>
      )}
    </div>
  );
}

export default EstadoVacio;

import { Link } from "react-router";

import { EstadoError, EstadoVacio } from "../components/ui/index.js";

const ERRORES = Object.freeze({
  E1: { icono: "lock", titulo: "No tienes permiso", mensaje: "Tu cuenta no puede abrir esta pantalla." },
  E2: { icono: "search_off", titulo: "No encontramos esta página", mensaje: "Revisa la dirección o vuelve a una pantalla disponible." },
  E3: { icono: "error", titulo: "Ocurrió un error inesperado", mensaje: "Intenta de nuevo. Si el problema continúa, avisa al equipo." },
  E4: { icono: "cloud_off", titulo: "No hay conexión", mensaje: "No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo." },
});

/**
 * Vistas E1 a E4. Los layouts ya aportan el <main> de la página; donde no hay
 * layout (sesión sin cargar o límite de error) se pide con «principal».
 */
export function PaginaError({ tipo = "E2", alReintentar, principal = false }) {
  const Contenedor = principal ? "main" : "section";
  const error = ERRORES[tipo] ?? ERRORES.E3;
  const accion = <Link className="inline-flex min-h-11 items-center justify-center rounded-md bg-primario px-4 py-2 font-semibold text-texto-invertido focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco" to="/">
    Volver al inicio
  </Link>;
  if (tipo === "E3" || tipo === "E4") {
    return <Contenedor className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 md:p-6" aria-labelledby="titulo-error">
      <h1 id="titulo-error" className="sr-only">{error.titulo}</h1>
      <div className="rounded-lg border border-borde bg-superficie">
        <EstadoError icono={error.icono} titulo={error.titulo} mensaje={error.mensaje} alReintentar={alReintentar} />
      </div>
      <div className="text-center">{accion}</div>
    </Contenedor>;
  }
  return <Contenedor className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 md:p-6">
    <div className="rounded-lg border border-borde bg-superficie">
      <EstadoVacio icono={error.icono} titulo={error.titulo} mensaje={error.mensaje} />
    </div>
    <div className="text-center">{accion}</div>
  </Contenedor>;
}

export function PantallaSinPermiso() {
  return <PaginaError tipo="E1" />;
}

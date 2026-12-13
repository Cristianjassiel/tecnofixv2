import { useEffect, useState } from "react";
import { Link, matchPath, NavLink, Outlet, useLocation } from "react-router";

import {
  ElementoMenu,
  GrupoMenu,
  Icono,
  Marca,
  PanelLateral,
} from "../components/ui/index.js";
import { useCerrarSesion, useSesion } from "../features/autenticacion/index.js";
import { GRUPOS_MENU, menuPorSesion } from "../navigation/catalogoRutas.js";

const ETIQUETAS_ROL = Object.freeze({
  administrador: "Administrador",
  recepcionista: "Recepción",
  tecnico: "Técnico",
  cliente: "Cliente",
});

function AccionCerrarSesion({ plegado = false }) {
  const { cerrarSesion, cerrando, error } = useCerrarSesion();
  return <div className="flex flex-col gap-2">
    <button type="button" onClick={cerrarSesion} disabled={cerrando} title={plegado ? "Cerrar sesión" : undefined}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-3 text-sm font-semibold text-texto-secundario hover:bg-neutral-suave focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco disabled:opacity-60">
      <Icono nombre="logout" />
      <span className={plegado ? "sr-only" : ""}>{cerrando ? "Cerrando sesión…" : "Cerrar sesión"}</span>
    </button>
    {error && <p role="alert" className="px-3 text-sm text-peligro-fuerte">No se pudo cerrar la sesión. Inténtalo de nuevo.</p>}
  </div>;
}

function EnlacesMenu({ menu, plegado = false, alNavegar }) {
  const { pathname } = useLocation();
  return <nav aria-label="Menú principal" className="flex flex-col gap-1">
    {GRUPOS_MENU.map((grupo) => {
      const elementos = menu.filter((item) => item.grupo === grupo);
      if (!elementos.length) return null;
      return <GrupoMenu key={grupo} titulo={grupo} plegado={plegado}>
        {elementos.map((item) => <li key={item.ruta}>
          {(() => {
            const activo = Boolean(matchPath({ path: item.ruta, end: item.ruta === "/inicio" || item.ruta === "/ordenes" || item.ruta === "/mis-ordenes" || item.ruta === "/clientes" || item.ruta === "/equipos" || item.ruta === "/catalogo" || item.ruta === "/usuarios" }, pathname));
            return <ElementoMenu
              como={NavLink}
              to={item.ruta}
              end={item.ruta === "/inicio" || item.ruta === "/ordenes" || item.ruta === "/mis-ordenes" || item.ruta === "/clientes" || item.ruta === "/equipos" || item.ruta === "/catalogo" || item.ruta === "/usuarios"}
              icono={item.icono}
              etiqueta={item.etiqueta}
              plegado={plegado}
              activo={activo}
              onClick={alNavegar}
            />;
          })()}
        </li>)}
      </GrupoMenu>;
    })}
  </nav>;
}

function MarcaInicio({ plegada = false }) {
  return <Link to="/" aria-label="TecnoFix, ir a tu inicio" className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foco">
    <Marca plegada={plegada} />
  </Link>;
}

export default function LayoutApp() {
  const sesion = useSesion();
  const ubicacion = useLocation();
  const [menuMovil, setMenuMovil] = useState(false);
  const [plegado, setPlegado] = useState(true);
  const menu = menuPorSesion(sesion.sesion);
  const nombre = sesion.usuario?.nombre ?? "Cuenta";
  const cliente = sesion.rol === "cliente";

  useEffect(() => setMenuMovil(false), [ubicacion.pathname]);

  return <div className={cliente ? "densidad-comoda min-h-dvh bg-fondo" : "min-h-dvh bg-fondo"}>
    {cliente ? (
      <header className="no-imprimir flex min-h-14 items-center justify-between gap-3 border-b border-borde bg-superficie px-4 py-2 md:hidden">
        <span className="min-w-0 truncate font-semibold text-texto" title={nombre}>{nombre}</span>
        <AccionCerrarSesion compacto />
      </header>
    ) : (
      <header className="no-imprimir flex min-h-14 items-center justify-between gap-3 border-b border-borde bg-superficie px-3 py-2 md:hidden">
        <MarcaInicio />
        <button type="button" onClick={() => setMenuMovil(true)} aria-haspopup="dialog" aria-expanded={menuMovil}
          className="inline-flex min-h-11 items-center gap-2 rounded-md border border-borde-fuerte px-3 font-semibold text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco">
          <Icono nombre="menu" /> Menú
        </button>
      </header>
    )}

    <aside className={`no-imprimir fixed inset-y-0 left-0 z-20 hidden flex-col border-r border-borde bg-superficie transition-[width] duration-150 md:flex ${plegado ? "w-16" : "w-64"} lg:w-64`}>
      <div className="flex min-h-16 items-center justify-between gap-2 border-b border-borde px-3">
        <div className="md:block lg:hidden"><MarcaInicio plegada={plegado} /></div>
        <div className="hidden lg:block"><MarcaInicio /></div>
        <button type="button" onClick={() => setPlegado((valor) => !valor)} aria-label={plegado ? "Desplegar menú" : "Plegar menú"}
          className="hidden size-11 items-center justify-center rounded-md text-texto-secundario hover:bg-neutral-suave focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco md:flex lg:hidden">
          <Icono nombre={plegado ? "menu_open" : "menu"} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-2 md:pt-3">
        {cliente && <><p className={`truncate px-3 pb-2 text-sm font-semibold text-texto md:block lg:hidden ${plegado ? "sr-only" : ""}`} title={nombre}>{nombre}</p><p className="hidden truncate px-3 pb-2 text-sm font-semibold text-texto lg:block" title={nombre}>{nombre}</p></>}
        <div className="md:block lg:hidden"><EnlacesMenu menu={menu} plegado={plegado} /></div>
        <div className="hidden lg:block"><EnlacesMenu menu={menu} /></div>
      </div>
      <div className="border-t border-borde p-2 md:block lg:hidden"><AccionCerrarSesion plegado={plegado} /></div>
      <div className="hidden border-t border-borde p-2 lg:block"><AccionCerrarSesion /></div>
    </aside>

    {!cliente && <PanelLateral abierto={menuMovil} alCerrar={() => setMenuMovil(false)}>
      <div className="mb-3 flex items-center justify-between px-2"><MarcaInicio /><span className="truncate text-sm font-semibold text-texto">{nombre}</span></div>
      <EnlacesMenu menu={menu} alNavegar={() => setMenuMovil(false)} />
      <div className="mt-4 border-t border-borde pt-2"><AccionCerrarSesion /></div>
    </PanelLateral>}

    <div className={`min-h-dvh md:pl-16 lg:pl-64 ${cliente ? "lg:pl-64" : ""}`}>
      <header className="no-imprimir hidden min-h-16 items-center justify-end gap-4 border-b border-borde bg-superficie px-6 md:flex">
        <p className="truncate text-sm text-texto-secundario">{nombre} · {ETIQUETAS_ROL[sesion.rol] ?? ""}</p>
        <AccionCerrarSesion />
      </header>
      <main id="contenido-principal" className="mx-auto w-full max-w-screen-2xl p-4 md:p-6 lg:p-8">
        <Outlet />
      </main>
    </div>
  </div>;
}

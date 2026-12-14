import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Routes, Route } from "react-router";
import { describe, expect, it, beforeEach, vi } from "vitest";

import { crearErrorApi, CODIGOS_ERROR } from "../../domain/entidades/errores.js";
import { crearComposicion } from "../../composicion/index.js";
import { ProveedorDeCasosDeUso } from "../../composicion/ProveedorDeCasosDeUso.jsx";
import { permisosDelRol } from "../../domain/auth/permisos.js";
import { ProveedorDeSesionDePrueba } from "../features/autenticacion/index.js";
import { cargarDetalleDelCliente, OrdenNoEncontrada } from "../features/mis-ordenes/cargar.js";
import { PaginaError } from "./PaginasError.jsx";
import { RUTAS_APP, RUTAS_PUBLICAS, inicioPorRol, menuPorSesion, propiedadesDeRuta } from "./catalogoRutas.js";
import { RutasAplicacion, LimiteDeError, ErrorDeRenderizado } from "./RutasAplicacion.jsx";
import LayoutApp from "../layouts/LayoutApp.jsx";

const permisos = {
  administrador: ["dashboard:ver", "reportes:ver", "bitacora:ver", "auditoria:ver", "ordenes:crear", "ordenes:ver", "ordenes:diagnosticar", "clientes:ver", "equipos:ver", "catalogo:editar", "catalogo:ver", "usuarios:ver"],
  recepcionista: ["dashboard:ver", "ordenes:crear", "ordenes:ver", "clientes:ver", "equipos:ver"],
  tecnico: ["ordenes:diagnosticar", "equipos:ver"],
  cliente: ["ordenes:ver", "ordenes:aprobar"],
};

const USUARIO_POR_ROL = {
  administrador: "roberto",
  recepcionista: "ana",
  tecnico: "luis",
  cliente: "maria",
};

/** Renderiza el router con sesión de prueba y casos de uso (vacíos para render estático). */
function renderConRutas(entradas, rol, casosDeUso = {}) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={entradas}>
      <ProveedorDeCasosDeUso casosDeUso={casosDeUso}>
        <ProveedorDeSesionDePrueba rol={rol} permisos={permisos[rol]}>
          <RutasAplicacion />
        </ProveedorDeSesionDePrueba>
      </ProveedorDeCasosDeUso>
    </MemoryRouter>,
  );
}

const AVISOS_DE_ACCESO = ["Acceso no disponible", "Acceso denegado", "No tienes permiso"];

/** Renderiza LayoutApp directamente con una sesión de prueba para inspeccionar su chrome (aside, header, paneles). */
function renderLayout(rol) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={["/ordenes"]}>
      <ProveedorDeSesionDePrueba rol={rol} permisos={permisos[rol]}>
        <Routes>
          <Route path="/ordenes" element={<LayoutApp />}>
            <Route index element={<p>página de prueba</p>} />
          </Route>
        </Routes>
      </ProveedorDeSesionDePrueba>
    </MemoryRouter>,
  );
}

/** Rutas del menú por rol (tabla 3.2 y manifiestos de módulos). */
const RUTAS_POR_ROL = {
  administrador: ["/inicio", "/ordenes/nueva", "/ordenes", "/clientes", "/equipos", "/reportes", "/catalogo", "/usuarios", "/bitacora", "/auditoria"],
  recepcionista: ["/inicio", "/ordenes/nueva", "/ordenes", "/clientes", "/equipos"],
  tecnico: ["/tecnico", "/equipos"],
  cliente: ["/mis-ordenes"],
};

describe("catálogo de navegación", () => {
  it("registra sin duplicar todas las rutas que publican los módulos y las rutas públicas", () => {
    const paths = [...RUTAS_PUBLICAS, ...RUTAS_APP].map((ruta) => ruta.ruta);
    expect(RUTAS_PUBLICAS.map((ruta) => ruta.ruta)).toEqual([
      "/login", "/recuperar", "/recuperar/enviado", "/recuperar/:uid/:token", "/recuperar/listo",
    ]);
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toContain("/inicio");
    expect(paths).toContain("/ordenes/:folio");
    expect(paths).toContain("/mis-ordenes/:folio");
    expect(paths).toContain("/clientes/:id/editar");
  });

  it("resuelve el inicio documentado para los cuatro roles", () => {
    expect(["administrador", "recepcionista", "tecnico", "cliente"].map(inicioPorRol)).toEqual([
      "/inicio", "/inicio", "/tecnico", "/mis-ordenes",
    ]);
  });

  it("filtra y ordena el menú por rol y permisos, sin mostrar opciones ajenas", () => {
    const menu = (rol) => menuPorSesion({ usuario: { rol }, permisos: permisos[rol] }).map(({ grupo, etiqueta, ruta }) => `${grupo}|${etiqueta}|${ruta}`);
    expect(menu("administrador")).toEqual([
      "General|Inicio|/inicio",
      "Operación|Nueva orden|/ordenes/nueva", "Operación|Órdenes|/ordenes",
      "Clientes|Clientes|/clientes", "Clientes|Equipos|/equipos",
      "Administración|Reportes|/reportes", "Administración|Catálogo|/catalogo", "Administración|Usuarios|/usuarios", "Administración|Bitácora de órdenes|/bitacora", "Administración|Bitácora de seguridad|/auditoria",
    ]);
    expect(menu("recepcionista")).toEqual([
      "General|Inicio|/inicio", "Operación|Nueva orden|/ordenes/nueva", "Operación|Órdenes|/ordenes", "Clientes|Clientes|/clientes", "Clientes|Equipos|/equipos",
    ]);
    expect(menu("tecnico")).toEqual(["Operación|Mi panel|/tecnico", "Clientes|Equipos|/equipos"]);
    expect(menu("cliente")).toEqual(["Mi cuenta|Mis órdenes|/mis-ordenes"]);
    expect(menuPorSesion({ usuario: { rol: "administrador" }, permisos: [] })).toEqual([]);
  });

  it("pasa el identificador real del parámetro del manifiesto CRUD", () => {
    const ruta = RUTAS_APP.find((entrada) => entrada.ruta === "/clientes/:id/editar");
    expect(ruta.parametroId).toBe("id");
    expect(propiedadesDeRuta(ruta, { id: "cliente-42" })).toEqual({ recurso: "clientes", vista: "editar", accion: "editar", id: "cliente-42" });
  });

  it("muestra E1 al cliente que intenta entrar directamente a una ruta administrativa", () => {
    const html = renderConRutas(["/reportes"], "cliente");
    expect(html).toContain("No tienes permiso");
    expect(html).not.toContain("No encontramos esta página");
    expect(html).toContain("Mis órdenes");
    expect(html).not.toContain("Reportes</a>");
  });

  it("muestra E2 en una ruta inexistente para una sesión activa", () => {
    const html = renderConRutas(["/ruta-que-no-existe"], "recepcionista");
    expect(html).toContain("No encontramos esta página");
  });

  it("integra el acceso directo de un cliente a /mis-ordenes/<folio> con la ruta F7 protegida", () => {
    const html = renderConRutas(["/mis-ordenes/folio-ajeno"], "cliente");
    expect(html).toContain("Cargando pantalla");
    expect(html).not.toContain("No encontramos esta página");
    expect(html).not.toContain("No tienes permiso");
  });

  it("expone las vistas E3 y E4 para error inesperado y falta de conexión", () => {
    const errorInesperado = renderToStaticMarkup(<MemoryRouter><PaginaError tipo="E3" /></MemoryRouter>);
    const sinConexion = renderToStaticMarkup(<MemoryRouter><PaginaError tipo="E4" alReintentar={() => {}} /></MemoryRouter>);
    expect(errorInesperado).toContain("Ocurrió un error inesperado");
    expect(sinConexion).toContain("No hay conexión");
    expect(sinConexion).toContain("Reintentar");
  });

  it("usa el error NO_ENCONTRADO para un folio ajeno y muestra la vista E2 común del portal", async () => {
    const error = crearErrorApi(CODIGOS_ERROR.NO_ENCONTRADO);
    const ordenes = {
      obtenerOrden: async () => { throw error; },
      listarHistorial: async () => ({ items: [] }),
    };
    await expect(cargarDetalleDelCliente(ordenes, "folio-ajeno")).rejects.toMatchObject({ codigo: CODIGOS_ERROR.NO_ENCONTRADO, estadoHttp: 404 });
    const html = renderToStaticMarkup(<MemoryRouter><OrdenNoEncontrada /></MemoryRouter>);
    expect(html).toContain("No encontramos esta orden");
  });
});

describe("rutas del menú por rol", () => {
  let casosDeUso;

  beforeEach(async () => {
    const composicion = await crearComposicion({
      modo: "simulados",
      opcionesSimulados: { latenciaMs: 0, almacen: null, ahora: () => new Date("2026-12-12T12:00:00-06:00") },
    });
    casosDeUso = composicion.casosDeUso;
  });

  for (const [rol, rutas] of Object.entries(RUTAS_POR_ROL)) {
    for (const ruta of rutas) {
      it(`muestra la pantalla de ${ruta} para ${rol} sin aviso de acceso`, async () => {
        const usuario = USUARIO_POR_ROL[rol];
        await casosDeUso.sesion.iniciarSesion({ usuario, contrasena: "demo1234" });
        const sesion = await casosDeUso.sesion.obtenerSesion();
        expect(sesion.usuario.rol).toBe(rol);

        const html = renderConRutas([ruta], rol, casosDeUso);
        for (const aviso of AVISOS_DE_ACCESO) {
          expect(html).not.toContain(aviso, `${ruta} para ${rol} no debe mostrar «${aviso}»`);
        }
      });
    }
  }
});

describe("defectos F5 (navegación)", () => {
  it("no duplica el botón «Cerrar sesión» entre el aside y el header de escritorio", () => {
    const html = renderLayout("recepcionista");
    expect(html).toContain("Cerrar sesión");
    // Entre md y lg (tablet) debe quedar uno solo: el del aside. El header de
    // escritorio ya no trae su propio «Cerrar sesión».
    const apariciones = (html.match(/Cerrar sesión/g) || []).length;
    expect(apariciones).toBe(3);
  });

  it("el límite de error pasa el contenido cuando no hay error y no clavea por ruta", () => {
    const html = renderToStaticMarkup(
      <LimiteDeError location={{ pathname: "/ordenes" }}><p>contenido de la página</p></LimiteDeError>,
    );
    expect(html).toContain("contenido de la página");
    expect(html).not.toContain("Ocurrió un error inesperado");
  });

  it("ErrorDeRenderizado renderiza los hijos sin clavear por ruta (no remonta el layout al cambiar de ruta)", () => {
    const enA = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/ordenes/a"]}>
        <ErrorDeRenderizado location={{ pathname: "/ordenes/a" }}><p>contenido de la página</p></ErrorDeRenderizado>
      </MemoryRouter>,
    );
    const enB = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/ordenes/b"]}>
        <ErrorDeRenderizado location={{ pathname: "/ordenes/b" }}><p>contenido de la página</p></ErrorDeRenderizado>
      </MemoryRouter>,
    );
    expect(enA).toContain("contenido de la página");
    expect(enB).toContain("contenido de la página");
    expect(enA).toEqual(enB);
  });

  it("la pantalla E3 tiene «Volver al inicio» que navega a /", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter><PaginaError tipo="E3" /></MemoryRouter>,
    );
    expect(html).toContain("Ocurrió un error inesperado");
    expect(html).toContain("Volver al inicio");
    expect(html).toContain('href="/"');
  });
});

describe("F6-17: cada página de error tiene exactamente un <main>", () => {
  const contarMain = (html) => (html.match(/<main[\s>]/g) || []).length;

  /** Router con la consulta de sesión fallida: el guard muestra E3 o E4 sin layout. */
  function renderConSesionFallida(estadoHttp) {
    const estado = { estado: "error", sesion: null, motivo: null, error: { estadoHttp } };
    const almacen = { suscribir: () => () => {}, obtener: () => estado, cargar: () => {} };
    return renderToStaticMarkup(
      <MemoryRouter initialEntries={["/ordenes"]}>
        <ProveedorDeCasosDeUso casosDeUso={{}}>
          <ProveedorDeSesionDePrueba almacen={almacen}><RutasAplicacion /></ProveedorDeSesionDePrueba>
        </ProveedorDeCasosDeUso>
      </MemoryRouter>,
    );
  }

  /** El render estático no activa los límites de error: se dibuja su estado de error directamente. */
  function renderLimiteConError() {
    const limite = new LimiteDeError({ children: null });
    limite.state = LimiteDeError.getDerivedStateFromError();
    return renderToStaticMarkup(<MemoryRouter>{limite.render()}</MemoryRouter>);
  }

  it.each([
    ["E1 dentro de LayoutApp", () => renderConRutas(["/reportes"], "cliente"), "No tienes permiso"],
    ["E2 dentro de LayoutApp", () => renderConRutas(["/ruta-que-no-existe"], "recepcionista"), "No encontramos esta página"],
    ["E2 en el layout público", () => renderConRutas(["/recuperar/a/b/c"], null), "No encontramos esta página"],
    ["E3 por sesión, sin layout", () => renderConSesionFallida(500), "Ocurrió un error inesperado"],
    ["E4 por sesión, sin layout", () => renderConSesionFallida(0), "No hay conexión"],
    ["E3 del límite de error, sin layout", renderLimiteConError, "Ocurrió un error inesperado"],
  ])("%s", (_caso, renderizar, titulo) => {
    const html = renderizar();
    expect(html).toContain(titulo);
    expect(contarMain(html)).toBe(1);
  });

  it.each([
    ["/login", "Iniciar sesión"],
    ["/recuperar", "Recuperar"],
    ["/recuperar/enviado", "correo"],
    ["/recuperar/uid-de-prueba/token-de-prueba", "contraseña"],
    ["/recuperar/listo", "contraseña"],
  ])("F6-18: la pantalla pública %s tiene un solo <main> con su contenido", (ruta, texto) => {
    const html = renderConRutas([ruta], null);
    expect(html).not.toContain("No encontramos esta página");
    expect(contarMain(html)).toBe(1);
    expect(html.slice(html.indexOf("<main"), html.indexOf("</main>"))).toContain(texto);
  });

  it.each([true, false])("E3 y E4 conservan su nombre accesible y la alerta (principal: %s)", (principal) => {
    for (const tipo of ["E3", "E4"]) {
      const html = renderToStaticMarkup(<MemoryRouter><PaginaError tipo={tipo} principal={principal} /></MemoryRouter>);
      expect(html).toContain('aria-labelledby="titulo-error"');
      expect(html).toContain('id="titulo-error"');
      expect(html).toContain('role="alert"');
    }
  });
});

describe("F6-19: el cliente no abre las rutas del personal", () => {
  const ROLES = ["cliente", "recepcionista", "tecnico", "administrador"];

  /**
   * Abre la ruta por URL con la pantalla sustituida por un espía: dice si se
   * montó (solo entonces podría pedir datos) y si se mostró E1.
   */
  function abrir(entrada, rol) {
    const original = entrada.Componente;
    const pantalla = vi.fn(() => <p>pantalla montada</p>);
    entrada.Componente = pantalla;
    try {
      const direccion = entrada.ruta.replace(/:\w+/g, "valor-de-prueba");
      const html = renderToStaticMarkup(
        <MemoryRouter initialEntries={[direccion]}>
          <ProveedorDeCasosDeUso casosDeUso={{}}>
            <ProveedorDeSesionDePrueba rol={rol} permisos={permisosDelRol(rol)}><RutasAplicacion /></ProveedorDeSesionDePrueba>
          </ProveedorDeCasosDeUso>
        </MemoryRouter>,
      );
      return { montada: pantalla.mock.calls.length > 0, sinPermiso: html.includes("No tienes permiso") };
    } finally {
      entrada.Componente = original;
    }
  }

  const ENTRADA = { montada: true, sinPermiso: false };
  const E1 = { montada: false, sinPermiso: true };

  /** Roles que abren cada ruta. Los del personal son los de la matriz de permisos 7.2. */
  const ACCESO = {
    "/ordenes": ["recepcionista", "tecnico", "administrador"],
    "/ordenes/nueva": ["recepcionista", "administrador"],
    "/ordenes/:folio": ["recepcionista", "tecnico", "administrador"],
    "/ordenes/:folio/ticket": ["recepcionista", "tecnico", "administrador"],
    "/tecnico": ["tecnico", "administrador"],
    "/mis-ordenes": ROLES,
    "/mis-ordenes/:folio": ROLES,
    "/mis-ordenes/:folio/cotizacion": ["cliente"],
    "/mis-ordenes/:folio/calificar": ["cliente"],
  };
  const casos = Object.entries(ACCESO).flatMap(([ruta, conAcceso]) => ROLES.map((rol) => [ruta, rol, conAcceso.includes(rol)]));

  it.each(casos)("%s con rol %s: ¿abre? %s", (ruta, rol, abre) => {
    const entrada = RUTAS_APP.find((candidata) => candidata.ruta === ruta);
    expect(abrir(entrada, rol)).toEqual(abre ? ENTRADA : E1);
  });

  it.each(RUTAS_APP.filter((entrada) => !entrada.ruta.startsWith("/mis-ordenes")).map((entrada) => [entrada.ruta, entrada]))(
    "%s muestra E1 al cliente sin montar la pantalla",
    (_ruta, entrada) => expect(abrir(entrada, "cliente")).toEqual(E1),
  );

  it("exige que no sea cliente aunque su sesión traiga el permiso de la ruta", () => {
    for (const entrada of RUTAS_APP.filter((candidata) => !candidata.ruta.startsWith("/mis-ordenes"))) {
      expect(entrada.soloPersonal, entrada.ruta).toBe(true);
    }
  });
});

describe("F6-27: «Cerrar sesión» en el menú lateral de escritorio", () => {
  it.each(["administrador", "recepcionista", "tecnico", "cliente"])("muestra el texto desde lg aunque el menú de tablet esté plegado (%s)", (rol) => {
    const html = renderLayout(rol);
    const lateral = html.slice(html.indexOf("<aside"), html.indexOf("</aside>"));
    const textos = [...lateral.matchAll(/<span class="([^"]*)">Cerrar sesión<\/span>/g)];
    expect(textos).toHaveLength(1);
    expect(textos[0][1].split(" ")).toEqual(["sr-only", "lg:not-sr-only"]);
  });
});

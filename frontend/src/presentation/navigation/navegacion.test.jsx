import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { crearErrorApi, CODIGOS_ERROR } from "../../domain/entidades/errores.js";
import { ProveedorDeSesionDePrueba } from "../features/autenticacion/index.js";
import { cargarDetalleDelCliente, OrdenNoEncontrada } from "../features/mis-ordenes/cargar.js";
import { PaginaError } from "./PaginasError.jsx";
import { RUTAS_APP, RUTAS_PUBLICAS, inicioPorRol, menuPorSesion, propiedadesDeRuta } from "./catalogoRutas.js";
import { RutasAplicacion } from "./RutasAplicacion.jsx";

const permisos = {
  administrador: ["dashboard:ver", "reportes:ver", "bitacora:ver", "auditoria:ver", "ordenes:crear", "ordenes:ver", "ordenes:diagnosticar", "clientes:ver", "equipos:ver", "catalogo:editar", "usuarios:ver"],
  recepcionista: ["dashboard:ver", "ordenes:crear", "ordenes:ver", "clientes:ver", "equipos:ver"],
  tecnico: ["ordenes:diagnosticar", "equipos:ver"],
  cliente: ["ordenes:ver", "ordenes:aprobar"],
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
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/reportes"]}>
        <ProveedorDeSesionDePrueba rol="cliente" permisos={permisos.cliente}>
          <RutasAplicacion />
        </ProveedorDeSesionDePrueba>
      </MemoryRouter>,
    );
    expect(html).toContain("No tienes permiso");
    expect(html).not.toContain("No encontramos esta página");
    expect(html).toContain("Mis órdenes");
    expect(html).not.toContain("Reportes</a>");
  });

  it("muestra E2 en una ruta inexistente para una sesión activa", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/ruta-que-no-existe"]}>
        <ProveedorDeSesionDePrueba rol="recepcionista" permisos={permisos.recepcionista}>
          <RutasAplicacion />
        </ProveedorDeSesionDePrueba>
      </MemoryRouter>,
    );
    expect(html).toContain("No encontramos esta página");
  });

  it("integra el acceso directo de un cliente a /mis-ordenes/<folio> con la ruta F7 protegida", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/mis-ordenes/folio-ajeno"]}>
        <ProveedorDeSesionDePrueba rol="cliente" permisos={permisos.cliente}>
          <RutasAplicacion />
        </ProveedorDeSesionDePrueba>
      </MemoryRouter>,
    );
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

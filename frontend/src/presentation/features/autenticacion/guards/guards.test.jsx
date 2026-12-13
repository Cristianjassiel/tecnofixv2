// Guards de sesión y de permisos. Dueño: front-autenticacion.
// Sin navegador: se prueba la decisión con las sesiones reales de los datos
// simulados y lo que dibuja cada guard con renderToStaticMarkup.

import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { crearAlmacen, crearEntorno } from "../../../../../pruebas/ayudas.js";
import { crearAlmacenDeSesion, vistaDeSesion } from "../sesion/almacenDeSesion.js";
import { ProveedorDeSesionDePrueba } from "../sesion/ProveedorDeSesion.jsx";
import { DECISIONES, decidirAcceso, destinoSinSesion } from "./decidirAcceso.js";
import { GuardPermiso, GuardSesion } from "./Guards.jsx";

// Rutas con permiso del catálogo (frontend 4.2 a 4.5) y quién debe entrar.
const RUTAS = [
  ["/inicio", "dashboard:ver", ["administrador", "recepcionista", "tecnico"]],
  ["/reportes", "reportes:ver", ["administrador"]],
  ["/auditoria", "auditoria:ver", ["administrador"]],
  ["/ordenes/nueva", "ordenes:crear", ["administrador", "recepcionista"]],
  ["/ordenes", "ordenes:ver", ["administrador", "recepcionista", "tecnico", "cliente"]],
  ["/tecnico", "ordenes:diagnosticar", ["administrador", "tecnico"]],
  ["/mis-ordenes/TF-1/cotizacion", "ordenes:aprobar", ["cliente"]],
  ["/clientes", "clientes:ver", ["administrador", "recepcionista"]],
  ["/catalogo", "catalogo:editar", ["administrador"]],
  ["/usuarios", "usuarios:ver", ["administrador"]],
];
const CUENTAS = { administrador: "roberto", recepcionista: "ana", tecnico: "luis", cliente: "maria" };

/** Simula escribir la dirección a mano: inicia sesión, «recarga» y pregunta a la API. */
async function sesionTrasRecargar(cuenta) {
  const navegador = crearAlmacen();
  const primera = crearEntorno({ almacen: navegador });
  if (cuenta) await primera.casosDeUso.sesion.iniciarSesion({ usuario: cuenta, contrasena: "demo1234" });
  const recarga = crearEntorno({ almacen: navegador, reloj: primera.reloj });
  const almacen = crearAlmacenDeSesion(recarga.casosDeUso.sesion);
  const antes = decidirAcceso(vistaDeSesion(almacen.obtener()), "ordenes:ver");
  await almacen.cargar();
  return { antes, vista: vistaDeSesion(almacen.obtener()) };
}

describe("guards: dirección escrita a mano (con recarga)", () => {
  it("mientras la API no responde, el guard espera", async () => {
    const { antes } = await sesionTrasRecargar("ana");
    expect(antes).toBe(DECISIONES.esperar);
  });

  it("sin sesión manda a /login con la ruta pedida", async () => {
    const { vista } = await sesionTrasRecargar(null);
    expect(decidirAcceso(vista, "reportes:ver")).toBe(DECISIONES.iniciarSesion);
    expect(decidirAcceso(vista)).toBe(DECISIONES.iniciarSesion);
    expect(destinoSinSesion({ pathname: "/reportes", search: "?desde=2026-12-01" }, vista.motivo)).toBe(
      "/login?regreso=%2Freportes%3Fdesde%3D2026-12-01",
    );
  });

  for (const [rol, cuenta] of Object.entries(CUENTAS)) {
    it(`${cuenta} (${rol}): entra solo a lo suyo; lo demás es «sin permiso»`, async () => {
      const { vista } = await sesionTrasRecargar(cuenta);
      expect(decidirAcceso(vista)).toBe(DECISIONES.permitir);
      for (const [ruta, permiso, roles] of RUTAS) {
        const esperado = roles.includes(rol) ? DECISIONES.permitir : DECISIONES.sinPermiso;
        expect(decidirAcceso(vista, permiso), `${rol} en ${ruta}`).toBe(esperado);
      }
    });
  }

  it("con varios permisos pide todos", () => {
    const vista = { estado: "conSesion", permisos: ["clientes:ver"] };
    expect(decidirAcceso(vista, ["clientes:ver", "clientes:editar"])).toBe(DECISIONES.sinPermiso);
    expect(decidirAcceso(vista, ["clientes:ver"])).toBe(DECISIONES.permitir);
  });

  it("tras cerrar sesión va a /login sin ruta de regreso; tras vencer, con ella", () => {
    expect(destinoSinSesion({ pathname: "/ordenes" }, "cierre")).toBe("/login");
    expect(destinoSinSesion({ pathname: "/ordenes" }, "vencida")).toBe("/login?regreso=%2Fordenes");
  });

  it("si la consulta de la sesión falló, la decisión es «error»", () => {
    expect(decidirAcceso({ estado: "error" }, "ordenes:ver")).toBe(DECISIONES.error);
  });
});

function dibujar(elemento, opciones, ruta = "/reportes") {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[ruta]}>
      <ProveedorDeSesionDePrueba {...opciones}>{elemento}</ProveedorDeSesionDePrueba>
    </MemoryRouter>,
  );
}

describe("guards: lo que dibujan", () => {
  const protegida = <p>contenido protegido</p>;

  it("con permiso, el contenido", () => {
    expect(dibujar(<GuardPermiso permiso="reportes:ver">{protegida}</GuardPermiso>, { rol: "administrador" })).toContain(
      "contenido protegido",
    );
    expect(dibujar(<GuardSesion>{protegida}</GuardSesion>, { rol: "cliente" })).toContain("contenido protegido");
  });

  it("sin permiso, la pantalla de Navegación (E1), nunca el contenido", () => {
    const html = dibujar(
      <GuardPermiso permiso="reportes:ver" sinPermiso={<h1>Sin permiso E1</h1>}>
        {protegida}
      </GuardPermiso>,
      { rol: "recepcionista" },
    );
    expect(html).toContain("Sin permiso E1");
    expect(html).not.toContain("contenido protegido");
    // Sin pantalla de Navegación, un aviso genérico.
    expect(dibujar(<GuardPermiso permiso="reportes:ver">{protegida}</GuardPermiso>, { rol: "tecnico" })).toContain(
      "No tienes permiso",
    );
  });

  it("sin sesión no dibuja el contenido (redirige)", () => {
    expect(dibujar(<GuardSesion>{protegida}</GuardSesion>, {})).not.toContain("contenido protegido");
    expect(dibujar(<GuardPermiso permiso="ordenes:ver">{protegida}</GuardPermiso>, {})).not.toContain(
      "contenido protegido",
    );
  });

  it("mientras carga, un indicador y no el contenido", () => {
    const html = dibujar(<GuardSesion>{protegida}</GuardSesion>, { estado: "cargando" });
    expect(html).toContain("Revisando tu sesión");
    expect(html).not.toContain("contenido protegido");
  });

  it("si la API no respondió, el error con «Reintentar» (o la pantalla que pase Navegación)", () => {
    expect(dibujar(<GuardSesion>{protegida}</GuardSesion>, { estado: "error" })).toContain("Reintentar");
    expect(dibujar(<GuardSesion pantallaError={<p>E4</p>}>{protegida}</GuardSesion>, { estado: "error" })).toContain("E4");
  });

  it("GuardPermiso sin permiso es un error de programación", () => {
    expect(() => dibujar(<GuardPermiso>{protegida}</GuardPermiso>, { rol: "administrador" })).toThrow(/permiso/);
  });
});

// Estado de la sesión con los datos simulados del arquitecto. Dueño: front-autenticacion.

import { describe, expect, it } from "vitest";

import { capturar, crearAlmacen, crearEntorno } from "../../../../../pruebas/ayudas.js";
import { CODIGOS_ERROR, crearErrorApi } from "../../../../domain/entidades/errores.js";
import { ESTADOS_SESION, MOTIVOS_SIN_SESION, crearAlmacenDeSesion, vistaDeSesion } from "./almacenDeSesion.js";

const CUENTAS_POR_ROL = {
  administrador: "roberto",
  recepcionista: "ana",
  tecnico: "luis",
  cliente: "maria",
};

function preparar(opciones) {
  const entorno = crearEntorno(opciones);
  const almacen = crearAlmacenDeSesion(entorno.casosDeUso.sesion);
  entorno.casosDeUso.sesion.alExpirarSesion(() => almacen.marcarVencida());
  return { ...entorno, almacen };
}

describe("estado de la sesión: al cargar", () => {
  it("empieza en «cargando» y no decide hasta que la API responde", async () => {
    const { almacen } = preparar();
    expect(almacen.obtener().estado).toBe(ESTADOS_SESION.cargando);
    const promesa = almacen.cargar();
    expect(almacen.obtener().estado).toBe(ESTADOS_SESION.cargando);
    await promesa;
    expect(almacen.obtener()).toMatchObject({ estado: ESTADOS_SESION.sinSesion, motivo: MOTIVOS_SIN_SESION.inicial });
  });

  it("si la API no responde, queda en «error» con el ErrorApi (para reintentar)", async () => {
    const almacen = crearAlmacenDeSesion({
      obtenerSesion: async () => {
        throw crearErrorApi(CODIGOS_ERROR.SIN_CONEXION);
      },
    });
    await almacen.cargar();
    expect(almacen.obtener().estado).toBe(ESTADOS_SESION.error);
    expect(almacen.obtener().error.codigo).toBe(CODIGOS_ERROR.SIN_CONEXION);
  });

  it("una sesión del panel sin rol (me/ responde 401) cuenta como sin sesión, sin caso especial", async () => {
    const { almacen, controles } = preparar();
    controles.abrirSesionDelPanel();
    await almacen.cargar();
    expect(almacen.obtener().estado).toBe(ESTADOS_SESION.sinSesion);
  });

  it("una respuesta vieja que llega tarde no pisa a la nueva", async () => {
    let resolverVieja;
    const almacen = crearAlmacenDeSesion({
      obtenerSesion: () => new Promise((resolver) => (resolverVieja = resolver)),
      iniciarSesion: async () => ({ usuario: { id: 2, rol: "recepcionista" }, permisos: [], expiraEn: "x" }),
    });
    const vieja = almacen.cargar();
    await almacen.iniciarSesion({ usuario: "ana", contrasena: "demo1234" });
    resolverVieja({ usuario: { id: 9, rol: "cliente" }, permisos: [], expiraEn: "y" });
    await vieja;
    expect(almacen.obtener().sesion.usuario.id).toBe(2);
  });
});

describe("estado de la sesión: iniciar sesión con los cuatro roles", () => {
  for (const [rol, cuenta] of Object.entries(CUENTAS_POR_ROL)) {
    it(`${cuenta} entra como ${rol} con sus permisos de la API`, async () => {
      const { almacen } = preparar();
      await almacen.cargar();
      const sesion = await almacen.iniciarSesion({ usuario: cuenta, contrasena: "demo1234" });
      const vista = vistaDeSesion(almacen.obtener());
      expect(vista.conSesion).toBe(true);
      expect(vista.rol).toBe(rol);
      expect(vista.usuario).toEqual(sesion.usuario);
      expect(vista.permisos).toEqual(sesion.permisos);
      expect(vista.expiraEn).toBe(sesion.expiraEn);
      // puede() responde con los permisos de la sesión.
      expect(vista.puede("ordenes:ver")).toBe(true);
      expect(vista.puede("ordenes:aprobar")).toBe(rol === "cliente");
      expect(vista.puede("reportes:ver")).toBe(rol === "administrador");
      expect(vista.puede("ordenes:diagnosticar")).toBe(rol === "tecnico" || rol === "administrador");
    });
  }

  it("un error de credenciales deja el estado sin sesión y relanza el ErrorApi", async () => {
    const { almacen } = preparar();
    await almacen.cargar();
    const error = await capturar(almacen.iniciarSesion({ usuario: "ana", contrasena: "otra" }));
    expect(error.codigo).toBe(CODIGOS_ERROR.CREDENCIALES_INVALIDAS);
    expect(almacen.obtener().estado).toBe(ESTADOS_SESION.sinSesion);
  });

  it("sin sesión, puede() siempre es false", () => {
    const vista = vistaDeSesion({ estado: ESTADOS_SESION.sinSesion, sesion: null });
    expect(vista.puede("ordenes:ver")).toBe(false);
    expect(vista.permisos).toEqual([]);
    expect(vista.rol).toBeNull();
  });
});

describe("estado de la sesión: recargar la página", () => {
  it("la sesión se mantiene porque se pregunta a la API, y en el navegador no queda nada de la sesión", async () => {
    const almacenNavegador = crearAlmacen();
    const primera = preparar({ almacen: almacenNavegador });
    await primera.almacen.cargar();
    await primera.almacen.iniciarSesion({ usuario: "ana", contrasena: "demo1234" });

    // Recarga: otra composición y otro estado en memoria, con el mismo sessionStorage simulado.
    const segunda = preparar({ almacen: almacenNavegador, reloj: primera.reloj });
    expect(segunda.almacen.obtener().estado).toBe(ESTADOS_SESION.cargando);
    await segunda.almacen.cargar();
    expect(vistaDeSesion(segunda.almacen.obtener()).usuario.id).toBe(2);

    // Solo la clave de los datos simulados del arquitecto (excepción aprobada
    // para el modo simulado); autenticación no agrega ninguna.
    const claves = [...almacenNavegador.valores.keys()];
    expect(claves).toHaveLength(1);
    const guardado = almacenNavegador.getItem(claves[0]);
    expect(guardado).not.toContain("demo1234");
    expect(guardado).not.toMatch(/permisos|csrf|token de sesi/i);
  });
});

describe("estado de la sesión: cerrar sesión", () => {
  it("pide el cierre al backend y limpia el estado; al recargar ya no hay sesión", async () => {
    const almacenNavegador = crearAlmacen();
    const { almacen, casosDeUso, reloj } = preparar({ almacen: almacenNavegador });
    await almacen.cargar();
    await almacen.iniciarSesion({ usuario: "roberto", contrasena: "demo1234" });
    await almacen.cerrarSesion();
    expect(almacen.obtener()).toMatchObject({ estado: ESTADOS_SESION.sinSesion, sesion: null, motivo: MOTIVOS_SIN_SESION.cierre });
    expect((await capturar(casosDeUso.sesion.obtenerSesion())).codigo).toBe(CODIGOS_ERROR.SESION_EXPIRADA);
    const recarga = preparar({ almacen: almacenNavegador, reloj });
    await recarga.almacen.cargar();
    expect(recarga.almacen.obtener().estado).toBe(ESTADOS_SESION.sinSesion);
  });

  it("si el backend no responde, la sesión sigue y se relanza el error", async () => {
    const sinBackend = crearAlmacenDeSesion({
      obtenerSesion: async () => ({ usuario: { id: 2, rol: "recepcionista" }, permisos: [], expiraEn: "x" }),
      cerrarSesion: async () => {
        throw crearErrorApi(CODIGOS_ERROR.SIN_CONEXION);
      },
    });
    await sinBackend.cargar();
    expect((await capturar(sinBackend.cerrarSesion())).codigo).toBe(CODIGOS_ERROR.SIN_CONEXION);
    expect(sinBackend.obtener().estado).toBe(ESTADOS_SESION.conSesion);
  });

  it("si la sesión ya había vencido, cerrar sesión igual limpia el estado", async () => {
    const { almacen, controles } = preparar();
    await almacen.cargar();
    await almacen.iniciarSesion({ usuario: "ana", contrasena: "demo1234" });
    controles.expirarSesion();
    await almacen.cerrarSesion();
    expect(almacen.obtener().estado).toBe(ESTADOS_SESION.sinSesion);
  });
});

describe("estado de la sesión: sesión vencida", () => {
  it("cuando la API avisa SESION_EXPIRADA, queda sin sesión con motivo «vencida»", async () => {
    const { almacen, casosDeUso, controles } = preparar();
    await almacen.cargar();
    await almacen.iniciarSesion({ usuario: "ana", contrasena: "demo1234" });
    controles.expirarSesion();
    expect((await capturar(casosDeUso.ordenes.listarOrdenes())).codigo).toBe(CODIGOS_ERROR.SESION_EXPIRADA);
    expect(almacen.obtener()).toMatchObject({ estado: ESTADOS_SESION.sinSesion, sesion: null, motivo: MOTIVOS_SIN_SESION.vencida });
  });

  it("el aviso sin sesión no cambia nada", () => {
    const almacen = crearAlmacenDeSesion({}, { estadoInicial: { estado: ESTADOS_SESION.sinSesion, motivo: "cierre" } });
    almacen.marcarVencida();
    expect(almacen.obtener().motivo).toBe("cierre");
  });

  it("notifica a los suscritos en cada cambio", async () => {
    const { almacen } = preparar();
    const vistos = [];
    const cancelar = almacen.suscribir((estado) => vistos.push(estado.estado));
    await almacen.cargar();
    await almacen.iniciarSesion({ usuario: "luis", contrasena: "demo1234" });
    cancelar();
    await almacen.cerrarSesion();
    expect(vistos).toEqual([ESTADOS_SESION.sinSesion, ESTADOS_SESION.conSesion]);
  });
});

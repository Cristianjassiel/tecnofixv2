// Listados simulados (paginación, búsqueda, filtros y orden del contrato),
// escrituras del CRUD, dashboard, reportes, latencia y fallas.

import { describe, expect, it } from "vitest";

import { CODIGOS_ERROR } from "../src/domain/entidades/errores.js";
import { rangoDelPeriodo } from "../src/infrastructure/simulados/servidor/reportes.js";
import { capturar, crearEntorno, entrar } from "./ayudas.js";

async function comoRoberto(opciones) {
  const entorno = crearEntorno(opciones);
  await entrar(entorno.casosDeUso, "roberto");
  return entorno;
}

describe("paginación (técnico 5.3)", () => {
  it("20 por defecto, máximo 100 y 404 si la página no existe", async () => {
    const { casosDeUso: c } = await comoRoberto();
    const primera = await c.ordenes.listarOrdenes();
    expect([primera.items.length, primera.total, primera.pagina, primera.porPagina]).toEqual([20, 44, 1, 20]);
    expect((await c.ordenes.listarOrdenes({ pagina: 3 })).items).toHaveLength(4);
    expect((await c.ordenes.listarOrdenes({ porPagina: 500 })).porPagina).toBe(100);
    expect((await capturar(c.ordenes.listarOrdenes({ pagina: 4 }))).codigo).toBe(CODIGOS_ERROR.NO_ENCONTRADO);
    expect((await capturar(c.ordenes.listarOrdenes({ pagina: "x" }))).codigo).toBe(CODIGOS_ERROR.NO_ENCONTRADO);
  });

  it("una lista vacía tiene página 1", async () => {
    const { casosDeUso: c } = await comoRoberto();
    expect(await c.clientes.listarClientes({ q: "zzz" })).toEqual({ items: [], total: 0, pagina: 1, porPagina: 20 });
  });
});

describe("búsqueda, filtros y orden", () => {
  it("órdenes: más recientes primero; q con acentos; varios estados; vencidas", async () => {
    const { casosDeUso: c } = await comoRoberto();
    const todas = (await c.ordenes.listarOrdenes({ porPagina: 100 })).items;
    const fechas = todas.map((o) => Date.parse(o.fechaRecepcion));
    expect([...fechas].sort((a, b) => b - a)).toEqual(fechas);
    // q no distingue mayúsculas pero sí acentos, como icontains (contratos.md 3.3).
    expect((await c.ordenes.listarOrdenes({ q: "MARÍA LÓPEZ" })).total).toBe(4);
    expect((await c.ordenes.listarOrdenes({ q: "maria lopez" })).total).toBe(0);
    expect((await c.ordenes.listarOrdenes({ q: "1004" })).items[0].folio).toBe(1004);
    const abiertas = await c.ordenes.listarOrdenes({ estado: ["recibido", "diagnostico"], porPagina: 100 });
    expect(abiertas.items.every((o) => ["recibido", "diagnostico"].includes(o.estado))).toBe(true);
    expect(abiertas.total).toBe(12); // 7 recibidas y 5 en diagnóstico en seed_demo
    const vencidas = await c.ordenes.listarOrdenes({ vencidas: 1, porPagina: 100 });
    expect(vencidas.total).toBeGreaterThan(0);
    expect((await c.ordenes.listarOrdenes({ orden: "folio" })).items[0].folio).toBe(1001);
    expect((await capturar(c.ordenes.listarOrdenes({ orden: "cliente" }))).errores.orden).toBeTruthy();
    expect((await capturar(c.ordenes.listarOrdenes({ estado: "perdido" }))).codigo).toBe(CODIGOS_ERROR.VALIDACION);
    expect((await capturar(c.ordenes.listarOrdenes({ q: "x".repeat(101) }))).errores.q).toBeTruthy();
  });

  it("clientes, equipos, servicios y usuarios", async () => {
    const { casosDeUso: c } = await comoRoberto();
    expect((await c.clientes.listarClientes()).items[0].nombreCompleto).toBe("Alejandro Moreno Paredes");
    expect((await c.equipos.listarEquipos({ tipo: "tablet", porPagina: 100 })).total).toBe(10);
    expect((await c.equipos.listarEquipos({ cliente: 1 })).total).toBe(3);
    expect((await c.catalogo.listarServicios({ activo: false })).total).toBe(1);
    expect((await c.usuarios.listarUsuarios({ rol: "tecnico" })).items.map((u) => u.usuario)).toEqual(["jorge", "luis"]);
  });

  it("el técnico solo ve los servicios activos", async () => {
    const { casosDeUso: c } = crearEntorno();
    await entrar(c, "luis");
    expect((await c.catalogo.listarServicios({ porPagina: 100 })).total).toBe(16);
    expect((await capturar(c.catalogo.obtenerServicio(17))).codigo).toBe(CODIGOS_ERROR.NO_ENCONTRADO);
  });
});

describe("escrituras del CRUD", () => {
  it("cliente: crear, editar, correo único y no eliminar si tiene equipos", async () => {
    const { casosDeUso: c } = await comoRoberto();
    const nuevo = await c.clientes.crearCliente({ nombreCompleto: "Pedro Ruiz", telefono: "4181112233", correo: null, direccion: "" });
    expect(nuevo).toMatchObject({ id: 27, correo: null, numeroEquipos: 0, tieneCuenta: false });
    expect((await c.clientes.editarCliente(27, { telefono: "4189998877" })).telefono).toBe("4189998877");
    const repetido = await capturar(c.clientes.editarCliente(27, { correo: "maria@example.com" }));
    expect(repetido.errores.correo).toBeTruthy();
    expect((await capturar(c.clientes.eliminarCliente(1))).codigo).toBe(CODIGOS_ERROR.CONFLICTO);
    expect(await c.clientes.eliminarCliente(27)).toBeNull();
    expect((await capturar(c.clientes.obtenerCliente(27))).codigo).toBe(CODIGOS_ERROR.NO_ENCONTRADO);
  });

  it("equipo: número de serie único y no eliminar si tiene órdenes", async () => {
    const { casosDeUso: c } = await comoRoberto();
    const datos = { cliente: 1, tipo: "celular", marca: "Nokia", modelo: "G21", numeroSerie: "NK-0001", color: "" };
    expect((await c.equipos.crearEquipo(datos)).id).toBe(37);
    expect((await capturar(c.equipos.crearEquipo(datos))).errores.numeroSerie).toBeTruthy();
    expect((await capturar(c.equipos.eliminarEquipo(1))).codigo).toBe(CODIGOS_ERROR.CONFLICTO);
    expect(await c.equipos.eliminarEquipo(37)).toBeNull();
  });

  it("servicio: cambiar el precio deja precio_cambiado en la auditoría", async () => {
    const { casosDeUso: c } = await comoRoberto();
    await c.catalogo.editarServicio(1, { precioRefaccion: 900 });
    const [registro] = (await c.bitacoras.listarAuditoria({ accion: "precio_cambiado" })).items;
    expect(registro.detalle.despues.precio_refaccion).toBe("900.00");
  });

  it("usuario: crear con contraseña válida, ligar cliente y no desactivarse a sí mismo", async () => {
    const { casosDeUso: c } = await comoRoberto();
    const creado = await c.usuarios.crearUsuario({
      nombre: "Juan Carlos",
      apellidos: "Ibarra Mora",
      usuario: "juan.ibarra",
      correo: "juan.ibarra@example.com",
      telefono: "",
      rol: "cliente",
      especialidad: null,
      cliente: 10,
      contrasena: "Taller-Dolores-7",
    });
    expect(creado).toMatchObject({ id: 14, cliente: 10, activo: true });
    expect((await c.clientes.obtenerCliente(10)).tieneCuenta).toBe(true);
    const otro = await capturar(
      c.usuarios.crearUsuario({ ...creado, usuario: "otro", correo: "otro@example.com", contrasena: "Taller-Dolores-7" }),
    );
    expect(otro.errores.cliente).toBeTruthy();
    expect((await capturar(c.usuarios.desactivarUsuario(1))).codigo).toBe(CODIGOS_ERROR.CONFLICTO);
    expect((await c.usuarios.editarUsuario(14, { rol: "recepcionista" })).cliente).toBeNull();
  });
});

describe("dashboard y reportes", () => {
  it("periodos de 11.1 con el anterior de la misma duración", () => {
    expect(rangoDelPeriodo("7d", "2026-12-09")).toEqual({
      desde: "2026-12-03",
      hasta: "2026-12-09",
      anterior: { desde: "2026-11-26", hasta: "2026-12-02" },
    });
    expect(rangoDelPeriodo("mes", "2026-12-09").desde).toBe("2026-12-01");
    expect(rangoDelPeriodo("anio", "2026-12-09").desde).toBe("2026-01-01");
  });

  it("cada rol recibe solo sus indicadores; el cliente no tiene dashboard", async () => {
    const { casosDeUso: c } = crearEntorno();
    const ids = async (usuario) => {
      await entrar(c, usuario);
      const resumen = await c.dashboard.obtenerResumen();
      return { ids: resumen.indicadores.map((i) => i.id), series: Object.keys(resumen.series).sort(), resumen };
    };
    const admin = await ids("roberto");
    expect(admin.ids).toEqual(["ordenesAbiertas", "ingresos", "tiempoPromedio", "calificacionPromedio", "cotizacionesPendientes"]);
    expect(admin.series).toEqual(["ingresosPorDia", "ordenesPorDia", "ordenesPorEstado"]);
    expect(admin.resumen.actividadReciente).toHaveLength(10);
    expect((await ids("ana")).ids).toEqual(["listasParaEntregar", "cotizacionesPendientes", "fechaVencida", "recibidasHoy", "cobradoHoy"]);
    const tecnico = await ids("luis");
    expect(tecnico.ids).toEqual(["misAbiertas", "misUrgentes", "porDiagnosticar", "enReparacion", "terminadasEnPeriodo"]);
    expect(tecnico.series).toEqual(["ordenesPorEstado"]);
    await entrar(c, "maria");
    expect((await capturar(c.dashboard.obtenerResumen())).codigo).toBe(CODIGOS_ERROR.SIN_PERMISO);
    await entrar(c, "roberto");
    expect((await capturar(c.dashboard.obtenerResumen({ periodo: "semana" }))).codigo).toBe(CODIGOS_ERROR.VALIDACION);
  });

  it("reportes: rango por defecto, 400 si el rango es inválido y descarga con nombre", async () => {
    const { casosDeUso: c } = await comoRoberto();
    const ingresos = await c.reportes.obtenerReporte("ingresos");
    expect([ingresos.desde, ingresos.hasta]).toEqual(["2026-12-01", "2026-12-09"]);
    expect(ingresos.total).toBeCloseTo(ingresos.reparaciones + ingresos.diagnosticos, 2);
    const anual = await c.reportes.obtenerReporte("ingresos", { desde: "2026-01-01", hasta: "2026-12-09" });
    expect(anual.total).toBeGreaterThan(0);
    expect((await capturar(c.reportes.obtenerReporte("ingresos", { desde: "2026-12-09", hasta: "2026-12-01" }))).errores.hasta).toBeTruthy();
    expect((await capturar(c.reportes.obtenerReporte("ingresos", { desde: "2025-01-01", hasta: "2026-12-09" }))).errores.hasta).toBeTruthy();
    expect((await capturar(c.reportes.obtenerReporte("inventado"))).codigo).toBe(CODIGOS_ERROR.NO_ENCONTRADO);
    const archivo = await c.reportes.descargarReporte("ingresos", { formato: "xlsx" });
    expect(archivo.nombreArchivo).toBe("tecnofix-ingresos-2026-12.xlsx");
    expect(archivo.blob).toBeInstanceOf(Blob);
    expect((await capturar(c.reportes.descargarReporte("ingresos", { formato: "csv" }))).errores.formato).toBeTruthy();
    await entrar(c, "ana");
    expect((await capturar(c.reportes.obtenerReporte("ingresos"))).codigo).toBe(CODIGOS_ERROR.SIN_PERMISO);
  });

  it("la salud responde sin sesión", async () => {
    const { casosDeUso: c } = crearEntorno();
    expect(await c.salud.consultarSalud()).toEqual({ estado: "ok", baseDatos: "ok" });
  });
});

describe("latencia y fallas configurables", () => {
  it("con fallas 1, todo responde SIN_CONEXION", async () => {
    const { casosDeUso: c } = crearEntorno({ fallas: 1 });
    const error = await capturar(c.salud.consultarSalud());
    expect(error.codigo).toBe(CODIGOS_ERROR.SIN_CONEXION);
    expect(error.estadoHttp).toBe(0);
  });

  it("fallarLaSiguiente afecta a una sola petición", async () => {
    const { casosDeUso: c, controles } = crearEntorno();
    controles.fallarLaSiguiente("DESCONOCIDO");
    expect((await capturar(c.salud.consultarSalud())).codigo).toBe(CODIGOS_ERROR.DESCONOCIDO);
    expect((await c.salud.consultarSalud()).estado).toBe("ok");
  });

  it("la latencia retrasa cada respuesta", async () => {
    const { casosDeUso: c } = crearEntorno({ latenciaMs: 40 });
    const inicio = performance.now();
    await c.salud.consultarSalud();
    expect(performance.now() - inicio).toBeGreaterThanOrEqual(35);
  });

  it("las respuestas son copias: cambiarlas no cambia los datos", async () => {
    const { casosDeUso: c } = await comoRoberto();
    const orden = await c.ordenes.obtenerOrden(1001);
    orden.estado = "entregado";
    orden.accionesPermitidas.push("entregar");
    expect((await c.ordenes.obtenerOrden(1001)).estado).toBe("revision");
  });
});

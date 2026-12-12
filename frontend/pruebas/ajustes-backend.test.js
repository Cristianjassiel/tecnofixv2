// Ajustes del 12 de diciembre: los datos simulados responden como el backend en
// lo que la vuelta anterior no reproducía. Cada bloque cita su fuente.

import { describe, expect, it } from "vitest";

import { CODIGOS_ERROR } from "../src/domain/entidades/errores.js";
import { FORMULARIO_EQUIPO } from "../src/domain/rules/formularios.js";
import { INDICADORES_SIN_VARIACION } from "../src/infrastructure/simulados/servidor/reportes.js";
import { capturar, crearEntorno, entrar } from "./ayudas.js";

const DIA = 86_400_000;

async function comoRoberto(opciones) {
  const entorno = crearEntorno(opciones);
  await entrar(entorno.casosDeUso, "roberto");
  return entorno;
}

describe("cuenta sin exactamente un rol (técnico 8.2; permisos.md, «Cómo se usa»)", () => {
  it("una sesión abierta en el panel: me/ 401 sin cerrarla, permisos 403, logout 204", async () => {
    const { casosDeUso: c, controles } = crearEntorno();
    const usuario = controles.abrirSesionDelPanel();
    const me = await capturar(c.sesion.obtenerSesion());
    expect(me).toMatchObject({ codigo: CODIGOS_ERROR.SESION_EXPIRADA, estadoHttp: 401 });
    // La sesión sigue abierta: un endpoint con permiso responde 403, no 401.
    expect((await capturar(c.clientes.listarClientes())).codigo).toBe(CODIGOS_ERROR.SIN_PERMISO);
    expect((await capturar(c.ordenes.listarOrdenes())).codigo).toBe(CODIGOS_ERROR.SIN_PERMISO);
    expect(await c.sesion.cerrarSesion()).toBeNull();
    // El login de la API la trata como una contraseña incorrecta.
    const login = await capturar(c.sesion.iniciarSesion({ usuario, contrasena: "demo1234" }));
    expect(login).toMatchObject({ codigo: CODIGOS_ERROR.CREDENCIALES_INVALIDAS, estadoHttp: 401 });
  });

  it("el rechazo cuenta como fallo, deja login_fallido y la cuenta no aparece en /usuarios/", async () => {
    const { casosDeUso: c, controles } = crearEntorno();
    const usuario = controles.abrirSesionDelPanel();
    await c.sesion.cerrarSesion();
    for (let i = 0; i < 4; i += 1) await capturar(c.sesion.iniciarSesion({ usuario, contrasena: "demo1234" }));
    const quinto = await capturar(c.sesion.iniciarSesion({ usuario, contrasena: "demo1234" }));
    expect(quinto.codigo).toBe(CODIGOS_ERROR.DEMASIADAS_SOLICITUDES);
    await entrar(c, "roberto");
    const usuarios = await c.usuarios.listarUsuarios({ porPagina: 100 });
    expect(usuarios.total).toBe(13);
    expect(usuarios.items.some((u) => u.usuario === usuario)).toBe(false);
    const fallidos = await c.bitacoras.listarAuditoria({ accion: "login_fallido", q: usuario, porPagina: 20 });
    expect(fallidos.total).toBe(5);
  });
});

describe("clientes y equipos (frontend 6.5, técnico 10 y 21, contratos.md 5.2)", () => {
  it("el número de serie es único por cliente: con otro cliente se permite", async () => {
    const { casosDeUso: c } = await comoRoberto();
    expect(FORMULARIO_EQUIPO.campos.find((campo) => campo.campo === "numeroSerie").unicoPor).toBe("cliente");
    const datos = { cliente: 1, tipo: "celular", marca: "Nokia", modelo: "G21", numeroSerie: "NK-0001", color: "" };
    await c.equipos.crearEquipo(datos);
    expect((await c.equipos.crearEquipo({ ...datos, cliente: 2 })).numeroSerie).toBe("NK-0001");
    const repetida = await capturar(c.equipos.crearEquipo({ ...datos, numeroSerie: "nk-0001" }));
    expect(repetida).toMatchObject({
      codigo: CODIGOS_ERROR.VALIDACION,
      errores: { numeroSerie: "Este cliente ya tiene un equipo con ese número de serie." },
    });
    // Al editar se revisa contra el cliente con el que queda el equipo.
    const otro = await c.equipos.crearEquipo({ ...datos, cliente: 3, numeroSerie: "NK-0002" });
    const alMover = await capturar(c.equipos.editarEquipo(otro.id, { cliente: 1, numeroSerie: "NK-0001" }));
    expect(alMover.errores.numeroSerie).toBe("Este cliente ya tiene un equipo con ese número de serie.");
  });

  it("un equipo con órdenes no cambia de cliente ni se elimina; mandar el mismo cliente no es un cambio", async () => {
    const { casosDeUso: c } = await comoRoberto();
    expect(await capturar(c.equipos.editarEquipo(1, { cliente: 2 }))).toMatchObject({
      codigo: CODIGOS_ERROR.CONFLICTO,
      mensaje:
        "No se puede cambiar el cliente de este equipo porque tiene órdenes registradas. Para el otro cliente, da de alta un equipo nuevo.",
    });
    const equipo = await c.equipos.obtenerEquipo(1);
    expect((await c.equipos.editarEquipo(1, { cliente: equipo.cliente.id ?? equipo.cliente, color: "Negro" })).color).toBe("Negro");
    expect(await capturar(c.equipos.eliminarEquipo(1))).toMatchObject({
      codigo: CODIGOS_ERROR.CONFLICTO,
      mensaje: "No se puede eliminar el equipo porque tiene órdenes registradas. Su historial se conserva.",
    });
    expect((await capturar(c.equipos.crearEquipo({ cliente: 999, tipo: "celular", marca: "Acme", modelo: "B1", numeroSerie: "X1234", color: "" }))).errores.cliente).toBe(
      "Selecciona un cliente registrado.",
    );
  });

  it("un cliente con cuenta activa del portal no se elimina; con la cuenta desactivada, sí", async () => {
    const { casosDeUso: c } = await comoRoberto();
    expect((await capturar(c.clientes.eliminarCliente(1))).mensaje).toBe(
      "No se puede eliminar el cliente porque tiene equipos registrados. Elimina primero sus equipos.",
    );
    const cliente = await c.clientes.crearCliente({ nombreCompleto: "Pedro Ruiz", telefono: "4181112233", correo: null, direccion: "" });
    const cuenta = await c.usuarios.crearUsuario({
      nombre: "Pedro",
      apellidos: "Ruiz",
      usuario: "pedro.ruiz",
      correo: "pedro.ruiz@example.com",
      telefono: "",
      rol: "cliente",
      especialidad: null,
      cliente: cliente.id,
      contrasena: "Taller-Dolores-7",
    });
    expect(await capturar(c.clientes.eliminarCliente(cliente.id))).toMatchObject({
      codigo: CODIGOS_ERROR.CONFLICTO,
      mensaje:
        "No se puede eliminar el cliente porque tiene una cuenta activa del portal. Desactiva primero su cuenta del portal.",
    });
    await c.usuarios.desactivarUsuario(cuenta.id);
    expect(await c.clientes.eliminarCliente(cliente.id)).toBeNull();
    const repetido = await capturar(c.clientes.crearCliente({ nombreCompleto: "Otra", telefono: "4181112234", correo: "maria@example.com", direccion: "" }));
    expect(repetido.errores.correo).toBe("Ya existe un cliente con ese correo.");
  });

  it("sin «orden», los equipos salen por marca, modelo e id", async () => {
    const { casosDeUso: c } = await comoRoberto();
    const equipos = (await c.equipos.listarEquipos({ porPagina: 100 })).items;
    const clave = (e) => [e.marca.toLowerCase(), e.modelo.toLowerCase(), e.id];
    const ordenados = [...equipos].sort((a, b) => {
      const [x, y] = [clave(a), clave(b)];
      return x[0].localeCompare(y[0], "es") || x[1].localeCompare(y[1], "es") || x[2] - y[2];
    });
    expect(equipos.map((e) => e.id)).toEqual(ordenados.map((e) => e.id));
  });
});

describe("usuarios (cuentas/services.py; permisos.md, notas)", () => {
  it("nadie cambia su propio rol (409); mandar el mismo rol no es un cambio", async () => {
    const { casosDeUso: c } = await comoRoberto();
    expect(await capturar(c.usuarios.editarUsuario(1, { rol: "recepcionista" }))).toMatchObject({
      codigo: CODIGOS_ERROR.CONFLICTO,
      mensaje: "No puedes cambiar tu propio rol. Pide a otro administrador que lo haga.",
    });
    expect((await c.usuarios.editarUsuario(1, { rol: "administrador", telefono: "4181234567" })).telefono).toBe("4181234567");
    expect((await c.usuarios.editarUsuario(2, { rol: "tecnico", especialidad: "celulares" })).rol).toBe("tecnico");
  });

  it("mensajes de unicidad y activar sin cambio no deja registro", async () => {
    const { casosDeUso: c } = await comoRoberto();
    const base = {
      nombre: "Laura",
      apellidos: "Soto",
      usuario: "ana",
      correo: "nuevo@example.com",
      telefono: "",
      rol: "recepcionista",
      especialidad: null,
      cliente: null,
      contrasena: "Taller-Dolores-7",
    };
    expect((await capturar(c.usuarios.crearUsuario(base))).errores.usuario).toBe("Ya existe un usuario con ese nombre.");
    expect((await capturar(c.usuarios.crearUsuario({ ...base, usuario: "laura", correo: "ana@tecnofix.mx" }))).errores.correo).toBe(
      "Ya existe un usuario con ese correo.",
    );
    const antes = (await c.bitacoras.listarAuditoria()).total;
    await c.usuarios.activarUsuario(3);
    expect((await c.bitacoras.listarAuditoria()).total).toBe(antes);
    const creado = await c.usuarios.crearUsuario({ ...base, usuario: "laura", correo: "laura@example.com" });
    const [registro] = (await c.bitacoras.listarAuditoria({ accion: "usuario_creado" })).items;
    expect(registro.detalle.despues).toMatchObject({ usuario: "laura", rol: "recepcionista", correo: "laura@example.com", activo: true });
    expect(registro.detalle.despues).not.toHaveProperty("contrasena");
    expect(creado.id).toBe(14);
  });
});

describe("catálogo (catalogo/services.py y selectors.py)", () => {
  it("activar sin cambio no deja registro; el cambio deja nombre, antes y después", async () => {
    const { casosDeUso: c } = await comoRoberto();
    const antes = (await c.bitacoras.listarAuditoria()).total;
    await c.catalogo.activarServicio(1);
    expect((await c.bitacoras.listarAuditoria()).total).toBe(antes);
    const servicio = await c.catalogo.desactivarServicio(1);
    const [registro] = (await c.bitacoras.listarAuditoria({ accion: "servicio_desactivado" })).items;
    expect(registro.detalle).toEqual({ nombre: servicio.nombre, antes: { activo: true }, despues: { activo: false } });
    await c.catalogo.editarServicio(1, { precioRefaccion: 900 });
    const [precio] = (await c.bitacoras.listarAuditoria({ accion: "precio_cambiado" })).items;
    expect(precio.detalle.nombre).toBe(servicio.nombre);
  });

  it("los accesorios salen por nombre", async () => {
    const { casosDeUso: c } = await comoRoberto();
    const nombres = (await c.catalogo.listarAccesorios()).map((a) => a.nombre);
    expect(nombres).toEqual([...nombres].sort((a, b) => a.localeCompare(b, "es")));
  });
});

describe("dashboard (técnico 11.1; frontend 8.1; reportes/services.py)", () => {
  it("los ocho indicadores de existencias llevan variacion null en los tres roles", async () => {
    const { casosDeUso: c } = crearEntorno();
    for (const usuario of ["roberto", "ana", "luis"]) {
      await entrar(c, usuario);
      for (const periodo of ["7d", "30d", "mes", "anio"]) {
        const { indicadores } = await c.dashboard.obtenerResumen({ periodo });
        for (const indicador of indicadores) {
          if (INDICADORES_SIN_VARIACION.includes(indicador.id)) {
            expect(indicador.variacion, `${usuario} · ${periodo} · ${indicador.id}`).toBeNull();
          }
        }
      }
    }
    expect(INDICADORES_SIN_VARIACION).toHaveLength(8);
  });

  it("etiquetas de services.py; terminadasEnPeriodo compara con el periodo anterior", async () => {
    const { casosDeUso: c } = crearEntorno();
    await entrar(c, "ana");
    const recepcion = Object.fromEntries((await c.dashboard.obtenerResumen()).indicadores.map((i) => [i.id, i]));
    expect(recepcion.recibidasHoy.etiqueta).toBe("Recibidas hoy");
    expect(recepcion.fechaVencida.etiqueta).toBe("Con fecha de entrega vencida");
    await entrar(c, "luis");
    const tecnico = Object.fromEntries(
      (await c.dashboard.obtenerResumen({ periodo: "30d" })).indicadores.map((i) => [i.id, i]),
    );
    expect(tecnico.misUrgentes.etiqueta).toBe("Mis órdenes urgentes");
    expect(tecnico.terminadasEnPeriodo.valor).toBeGreaterThan(0);
    // El periodo anterior también tiene terminadas: la variación es un número, no null.
    expect(typeof tecnico.terminadasEnPeriodo.variacion).toBe("number");
  });

  it("variacion de recibidasHoy: hoy contra ayer, con 4 decimales", async () => {
    const entorno = crearEntorno();
    const { casosDeUso: c, reloj } = entorno;
    await entrar(c, "ana");
    const nueva = (equipo) => ({
      equipo,
      fallaReportada: "No enciende después de mojarse.",
      categoriaFalla: "otro",
      accesorios: [],
      otrosAccesorios: "",
      prioridad: "normal",
      fechaEntregaEstimada: "2027-01-20",
      tecnico: 3,
    });
    const recibidasEl = async () =>
      (await c.dashboard.obtenerResumen()).indicadores.find((i) => i.id === "recibidasHoy");
    // Se pasa a un día sin movimiento previo: ayer = lo de hoy de la semilla.
    reloj.adelantar(2 * DIA);
    await entrar(c, "ana");
    for (const equipo of [1, 2, 3]) await c.ordenes.crearOrden(nueva(equipo));
    reloj.adelantar(DIA);
    await entrar(c, "ana");
    await c.ordenes.crearOrden(nueva(4));
    const indicador = await recibidasEl();
    expect(indicador.valor).toBe(1);
    expect(indicador.variacion).toBe(-0.6667); // (1 − 3) ÷ 3 con 4 decimales
  });

  it("valor null sin datos en los promedios; series con cada día y los 8 estados ordenados", async () => {
    const { casosDeUso: c, reloj } = crearEntorno();
    reloj.adelantar(400 * DIA); // un periodo sin entregas ni calificaciones
    await entrar(c, "roberto");
    const resumen = await c.dashboard.obtenerResumen({ periodo: "7d" });
    const porId = Object.fromEntries(resumen.indicadores.map((i) => [i.id, i]));
    expect(porId.tiempoPromedio.valor).toBeNull();
    expect(porId.calificacionPromedio.valor).toBeNull();
    expect(porId.ingresos.valor).toBe(0);
    expect(resumen.series.ordenesPorDia).toHaveLength(7);
    expect(resumen.series.ingresosPorDia.every((punto) => punto.valor === 0)).toBe(true);
    const porEstado = resumen.series.ordenesPorEstado;
    expect(porEstado).toHaveLength(8);
    expect(porEstado.map((p) => p.estado)).toEqual([
      "recibido", "diagnostico", "revision", "arreglando", "terminado", "entregado", "rechazado", "devuelto",
    ]); // todos en 0: empates en el orden del flujo
  });

  it("ordenesPorEstado: solo las recibidas en el periodo, de mayor a menor", async () => {
    const { casosDeUso: c } = await comoRoberto();
    const porEstado = (await c.dashboard.obtenerResumen({ periodo: "anio" })).series.ordenesPorEstado;
    const valores = porEstado.map((p) => p.valor);
    expect(valores).toEqual([...valores].sort((a, b) => b - a));
    expect(valores.reduce((s, v) => s + v, 0)).toBeLessThanOrEqual(44);
  });
});

describe("reportes (técnico 11.2; reportes/services.py)", () => {
  it("rango por defecto, límites y mensajes", async () => {
    const { casosDeUso: c, repositorios } = await comoRoberto();
    const noviembre = await c.reportes.obtenerReporte("ingresos", { hasta: "2026-11-15" });
    expect(noviembre.desde).toBe("2026-11-01");
    expect(noviembre.porDia).toHaveLength(15);
    expect(noviembre.porMetodoPago.map((m) => m.metodoPago)).toEqual(["efectivo", "tarjeta", "transferencia"]);
    expect((await capturar(c.reportes.obtenerReporte("ingresos", { desde: "2026-12-09", hasta: "2026-12-01" }))).errores.hasta).toBe(
      "La fecha final no puede ser anterior a la inicial.",
    );
    expect((await capturar(c.reportes.obtenerReporte("ingresos", { desde: "2025-01-01", hasta: "2026-12-09" }))).errores.hasta).toBe(
      "El periodo no puede pasar de 366 días.",
    );
    expect((await capturar(c.reportes.obtenerReporte("ingresos", { hasta: "9999-12-31" }))).errores.hasta).toBe(
      "Escribe una fecha anterior al 31/12/9999.",
    );
    // El caso de uso ya rechaza el formato con su propio texto; el repositorio
    // simulado responde como la API si se le llama directo.
    expect((await capturar(repositorios.reportes.descargar("ingresos", { formato: "csv" }))).errores.formato).toBe(
      "Elige json, xlsx o pdf.",
    );
    expect((await capturar(c.dashboard.obtenerResumen({ periodo: "semana" }))).errores.periodo).toBe("Elige 7d, 30d, mes o anio.");
  });

  it("nombre del archivo: AAAA-MM solo para un mes completo o el mes en curso", async () => {
    const { casosDeUso: c } = await comoRoberto();
    const nombre = async (desde, hasta) => (await c.reportes.descargarReporte("ingresos", { desde, hasta, formato: "pdf" })).nombreArchivo;
    expect(await nombre("2026-11-01", "2026-11-30")).toBe("tecnofix-ingresos-2026-11.pdf");
    expect(await nombre("2026-12-01", "2026-12-09")).toBe("tecnofix-ingresos-2026-12.pdf");
    expect(await nombre("2026-11-01", "2026-11-15")).toBe("tecnofix-ingresos-2026-11-01_2026-11-15.pdf");
    expect(await nombre("2026-11-02", "2026-11-30")).toBe("tecnofix-ingresos-2026-11-02_2026-11-30.pdf");
  });

  it("órdenes por técnico incluye a los activos en ceros y ordena por nombre; fallas por total", async () => {
    const { casosDeUso: c } = await comoRoberto();
    const vacio = await c.reportes.obtenerReporte("ordenesPorTecnico", { desde: "2020-01-01", hasta: "2020-01-31" });
    const activos = (await c.usuarios.listarTecnicos()).items.map((t) => t.nombre);
    expect(activos).toHaveLength(2);
    expect(vacio.filas.map((f) => f.tecnico.nombre)).toEqual([...activos].sort((a, b) => a.localeCompare(b, "es")));
    expect(vacio.filas.every((f) => f.recibidas === 0 && f.terminadas === 0 && f.entregadas === 0 && f.abiertas === 0)).toBe(true);
    const fallas = (await c.reportes.obtenerReporte("fallasFrecuentes", { desde: "2026-01-01", hasta: "2026-12-09" })).filas;
    expect(fallas.map((f) => f.total)).toEqual([...fallas.map((f) => f.total)].sort((a, b) => b - a));
  });
});

describe("listados (contratos.md 3.3; técnico 5.3)", () => {
  it("hasta anterior a desde: 400 en órdenes, bitácora y auditoría", async () => {
    const { casosDeUso: c } = await comoRoberto();
    const rango = { desde: "2026-12-09", hasta: "2026-12-01" };
    for (const promesa of [
      c.ordenes.listarOrdenes(rango),
      c.bitacoras.listarBitacora(rango),
      c.bitacoras.listarAuditoria(rango),
    ]) {
      expect((await capturar(promesa)).errores.hasta).toBe("La fecha final no puede ser anterior a la inicial.");
    }
  });

  it("auditoría: q busca en usuario, nombre y objeto, no en la acción", async () => {
    const { casosDeUso: c } = await comoRoberto();
    expect((await c.bitacoras.listarAuditoria({ q: "precio_cambiado" })).total).toBe(0);
    expect((await c.bitacoras.listarAuditoria({ q: "Roberto" })).total).toBeGreaterThan(0);
  });

  it("el historial de una orden sale del más reciente al más antiguo", async () => {
    const { casosDeUso: c } = await comoRoberto();
    const fechas = (await c.ordenes.listarHistorial(1005)).items.map((e) => Date.parse(e.fecha));
    expect(fechas).toEqual([...fechas].sort((a, b) => b - a));
  });
});

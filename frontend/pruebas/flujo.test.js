// El flujo simulado se comporta como el backend: una acción aparece en
// accionesPermitidas si y solo si se puede ejecutar, para cada cuenta, cada
// orden y cada acción; y el guion completo de la demostración funciona.

import { describe, expect, it } from "vitest";

import { ACCIONES_ORDEN } from "../src/domain/entidades/opciones.js";
import { CODIGOS_ERROR } from "../src/domain/entidades/errores.js";
import { puede } from "../src/domain/auth/permisos.js";
import { PERMISO_DE_ACCION } from "../src/infrastructure/simulados/flujo.js";
import { crearServidorSimulado } from "../src/infrastructure/simulados/servidor/index.js";
import { capturar, crearEntorno, crearReloj, entrar } from "./ayudas.js";

const foto = () => new File([new Uint8Array(10)], "foto.jpg", { type: "image/jpeg" });

const CUERPOS = {
  editar: () => ({ prioridad: "urgente" }),
  iniciarDiagnostico: () => ({}),
  cotizar: () => ({
    diagnosticoTecnico: "Diagnóstico de prueba completo.",
    servicio: null,
    costoRefaccion: 100,
    costoManoObra: 100,
    cargoDiagnostico: 50,
  }),
  aprobar: () => undefined,
  rechazar: () => ({}),
  terminar: () => ({ notasReparacion: "Se reparó el equipo y se probó.", costoFinal: 300 }),
  entregar: () => ({ metodoPago: "efectivo" }),
  marcarSinReparacion: () => ({ comentario: "No hay refacción disponible." }),
  devolver: () => ({ metodoPago: "efectivo" }),
  calificar: () => ({ puntuacion: 5 }),
  registrarGarantia: () => ({ fallaReportada: "Volvió a fallar igual que antes.", categoriaFalla: "pantalla" }),
  subirEvidencia: () => ({ imagen: foto(), momento: "recepcion" }),
};
const METODO = { editar: "editar", subirEvidencia: "subirEvidencia" };

describe("accionesPermitidas ⇔ la acción se puede ejecutar", () => {
  it("para las 13 cuentas, las 44 órdenes y las 12 acciones", () => {
    const reloj = crearReloj();
    const nuevoServidor = () => crearServidorSimulado({ almacen: null, ahora: reloj, mostrarEnlaces: false });
    let servidor = nuevoServidor();
    const usuarios = servidor.estado.datos.usuarios.map((u) => ({ ...u }));
    const folios = servidor.estado.datos.ordenes.map((o) => o.folio);
    const conSesion = (usuario) => {
      servidor.estado.sesion = { usuarioId: usuario.id, expiraEn: Number.MAX_SAFE_INTEGER };
    };
    let ejecutadas = 0;

    for (const usuario of usuarios) {
      for (const folio of folios) {
        conSesion(usuario);
        let permitidas = [];
        let visible = true;
        try {
          permitidas = servidor.ordenes.obtener(folio).accionesPermitidas;
        } catch (error) {
          visible = false;
          expect(error.codigo, `${usuario.usuario} ${folio}`).toBe(
            puede(usuario.rol, "ordenes:ver") ? CODIGOS_ERROR.NO_ENCONTRADO : CODIGOS_ERROR.SIN_PERMISO,
          );
        }
        expect(new Set(permitidas).size).toBe(permitidas.length);
        expect(permitidas).toEqual(ACCIONES_ORDEN.filter((a) => permitidas.includes(a)));

        for (const accion of ACCIONES_ORDEN) {
          conSesion(usuario);
          const metodo = METODO[accion] ?? accion;
          const etiqueta = `${usuario.usuario} · ${folio} · ${accion}`;
          let error = null;
          try {
            servidor.ordenes[metodo](folio, CUERPOS[accion]());
          } catch (capturado) {
            error = capturado;
          }
          if (permitidas.includes(accion)) {
            expect(error, etiqueta).toBeNull();
            ejecutadas += 1;
            servidor = nuevoServidor(); // la acción cambió los datos: se vuelve a la semilla
          } else {
            expect(error, etiqueta).not.toBeNull();
            const esperado = !puede(usuario.rol, PERMISO_DE_ACCION[accion])
              ? CODIGOS_ERROR.SIN_PERMISO
              : !visible
                ? CODIGOS_ERROR.NO_ENCONTRADO
                : [CODIGOS_ERROR.NO_ENCONTRADO, CODIGOS_ERROR.CONFLICTO];
            if (Array.isArray(esperado)) expect(esperado, etiqueta).toContain(error.codigo);
            else expect(error.codigo, etiqueta).toBe(esperado);
          }
        }
      }
    }
    expect(ejecutadas).toBeGreaterThan(150);
  }, 60_000);
});

describe("reglas de A3", () => {
  it("(a) el administrador diagnostica, cotiza y termina órdenes de cualquier técnico", async () => {
    const { casosDeUso: c } = crearEntorno();
    await entrar(c, "roberto");
    expect((await c.ordenes.obtenerOrden(1002)).accionesPermitidas).toContain("iniciarDiagnostico");
    expect((await c.ordenes.iniciarDiagnostico(1002)).estado).toBe("diagnostico");
    expect((await c.ordenes.obtenerOrden(1015)).accionesPermitidas).toContain("terminar");
  });

  it("(b) sin técnico no se inicia el diagnóstico: primero se asigna con «editar»", async () => {
    const { casosDeUso: c } = crearEntorno();
    await entrar(c, "roberto");
    const sinTecnico = await c.ordenes.obtenerOrden(1007);
    expect(sinTecnico.tecnico).toBeNull();
    expect(sinTecnico.accionesPermitidas).not.toContain("iniciarDiagnostico");
    expect(sinTecnico.accionesPermitidas).toContain("editar");
    expect((await capturar(c.ordenes.iniciarDiagnostico(1007))).codigo).toBe(CODIGOS_ERROR.CONFLICTO);
    await c.ordenes.editarOrden(1007, { tecnico: 3 });
    expect((await c.ordenes.obtenerOrden(1007)).accionesPermitidas).toContain("iniciarDiagnostico");
  });

  it("(c) se suben evidencias en cualquier estado, también en órdenes cerradas", async () => {
    const { casosDeUso: c } = crearEntorno();
    await entrar(c, "ana");
    expect((await c.ordenes.obtenerOrden(1006)).accionesPermitidas).toContain("subirEvidencia");
    await c.ordenes.subirEvidencia(1006, { imagen: foto(), momento: "entrega" });
  });

  it("(d) una sola garantía por orden y ninguna desde una orden de garantía", async () => {
    const { casosDeUso: c } = crearEntorno();
    await entrar(c, "ana");
    expect((await c.ordenes.obtenerOrden(1030)).accionesPermitidas).not.toContain("registrarGarantia");
    expect((await capturar(c.ordenes.registrarGarantia(1030, CUERPOS.registrarGarantia()))).codigo).toBe(
      CODIGOS_ERROR.CONFLICTO,
    );
    const garantia = await c.ordenes.registrarGarantia(1005, CUERPOS.registrarGarantia());
    expect(garantia).toMatchObject({ estado: "recibido", esDeGarantia: true, ordenOriginal: 1005, tecnico: null });
    expect((await c.ordenes.obtenerOrden(1005)).accionesPermitidas).not.toContain("registrarGarantia");
    expect((await capturar(c.ordenes.registrarGarantia(1005, CUERPOS.registrarGarantia()))).codigo).toBe(
      CODIGOS_ERROR.CONFLICTO,
    );
    // 1006: garantía vencida.
    expect((await c.ordenes.obtenerOrden(1006)).accionesPermitidas).not.toContain("registrarGarantia");
  });

  it("(e) una orden de garantía cotizada lleva cargo de diagnóstico 0", async () => {
    const { casosDeUso: c } = crearEntorno();
    await entrar(c, "roberto");
    await c.ordenes.editarOrden(1031, { tecnico: 3 });
    await c.ordenes.iniciarDiagnostico(1031);
    const cotizada = await c.ordenes.cotizarOrden(1031, { ...CUERPOS.cotizar(), cargoDiagnostico: 150 });
    expect(cotizada.cotizacion.cargoDiagnostico).toBe(0);
    expect(cotizada.cotizacion.total).toBe(200);
  });
});

describe("guion de la demostración (técnico 14.1)", () => {
  it("de la recepción a la calificación y la garantía", async () => {
    const { casosDeUso: c } = crearEntorno();
    await entrar(c, "ana");
    const nueva = await c.ordenes.crearOrden({
      equipo: 1,
      fallaReportada: "La pantalla se quedó en negro.",
      categoriaFalla: "pantalla",
      accesorios: [1],
      otrosAccesorios: "",
      prioridad: "normal",
      fechaEntregaEstimada: "2026-12-12",
      tecnico: 3,
    });
    expect(nueva).toMatchObject({ folio: 1045, estado: "recibido", recibidaPor: { id: 2 } });
    expect(nueva.accionesPermitidas).toEqual(["editar", "subirEvidencia"]);

    await entrar(c, "luis");
    expect((await c.ordenes.obtenerOrden(1045)).accionesPermitidas).toEqual([
      "iniciarDiagnostico",
      "subirEvidencia",
    ]);
    await c.ordenes.iniciarDiagnostico(1045, { comentario: "Empiezo." });
    const cotizada = await c.ordenes.cotizarOrden(1045, { ...CUERPOS.cotizar(), servicio: 1 });
    expect(cotizada.cotizacion).toMatchObject({ servicio: { id: 1 }, total: 250, aprobada: null });

    await entrar(c, "maria");
    expect((await c.ordenes.obtenerOrden(1045)).accionesPermitidas).toEqual(["aprobar", "rechazar"]);
    expect((await c.ordenes.aprobarCotizacion(1045)).estado).toBe("arreglando");

    await entrar(c, "luis");
    expect((await c.ordenes.terminarReparacion(1045, CUERPOS.terminar())).estado).toBe("terminado");

    await entrar(c, "ana");
    const entregada = await c.ordenes.entregarOrden(1045, { metodoPago: "tarjeta" });
    expect(entregada).toMatchObject({ estado: "entregado", costoFinal: 300, metodoPago: "tarjeta", enGarantia: true });
    expect(entregada.accionesPermitidas).toEqual(["registrarGarantia", "subirEvidencia"]);

    await entrar(c, "maria");
    expect((await c.ordenes.calificarOrden(1045, { puntuacion: 5, comentario: "Excelente." })).calificacion.puntuacion).toBe(5);
    expect((await c.ordenes.obtenerOrden(1045)).accionesPermitidas).toEqual([]);

    const historial = await c.ordenes.listarHistorial(1045);
    expect(historial.items.map((e) => e.estadoNuevo)).toEqual([
      "recibido", "diagnostico", "revision", "arreglando", "terminado", "entregado",
    ]);
  });

  it("variante: María rechaza 1001, recepción la devuelve y cobra el diagnóstico", async () => {
    const { casosDeUso: c } = crearEntorno();
    await entrar(c, "maria");
    expect((await c.ordenes.rechazarCotizacion(1001, { comentario: "Muy caro." })).estado).toBe("rechazado");
    await entrar(c, "ana");
    const devuelta = await c.ordenes.devolverOrden(1001, { metodoPago: "efectivo" });
    expect(devuelta).toMatchObject({ estado: "devuelto", costoFinal: 150, enGarantia: false });
    await entrar(c, "maria");
    expect((await c.ordenes.obtenerOrden(1001)).accionesPermitidas).toEqual(["calificar"]);
  });

  it("variante: sin reparación, se devuelve sin cobro", async () => {
    const { casosDeUso: c } = crearEntorno();
    await entrar(c, "luis");
    await c.ordenes.iniciarDiagnostico(1002);
    expect((await c.ordenes.marcarSinReparacion(1002, CUERPOS.marcarSinReparacion())).estado).toBe("rechazado");
    await entrar(c, "ana");
    expect((await c.ordenes.devolverOrden(1002, { metodoPago: "efectivo" })).costoFinal).toBe(0);
  });

  it("cada quien ve solo lo suyo (404) y sin permiso es 403", async () => {
    const { casosDeUso: c } = crearEntorno();
    await entrar(c, "maria");
    expect((await capturar(c.ordenes.obtenerOrden(1004))).codigo).toBe(CODIGOS_ERROR.NO_ENCONTRADO);
    expect((await c.ordenes.listarOrdenes()).items.map((o) => o.folio).sort()).toEqual([1001, 1005, 1027, 1040]);
    expect((await capturar(c.clientes.listarClientes())).codigo).toBe(CODIGOS_ERROR.SIN_PERMISO);
    await entrar(c, "luis");
    expect((await capturar(c.ordenes.obtenerOrden(1008))).codigo).toBe(CODIGOS_ERROR.NO_ENCONTRADO);
    await entrar(c, "ana");
    expect((await capturar(c.ordenes.aprobarCotizacion(1001))).codigo).toBe(CODIGOS_ERROR.SIN_PERMISO);
    expect((await capturar(c.ordenes.entregarOrden(1002, { metodoPago: "efectivo" }))).codigo).toBe(
      CODIGOS_ERROR.CONFLICTO,
    );
    expect((await capturar(c.ordenes.entregarOrden(1003, {}))).codigo).toBe(CODIGOS_ERROR.VALIDACION);
  });
});

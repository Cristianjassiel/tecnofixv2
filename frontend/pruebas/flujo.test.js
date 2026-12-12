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
            // Visible y con el permiso del rol: 409 si el estado no corresponde o
            // 403 si falla la condición de propiedad (validar_accion de flujo.py:
            // el administrador que intenta cotizar, terminar o marcar sin reparación).
            const esperado = !puede(usuario.rol, PERMISO_DE_ACCION[accion])
              ? CODIGOS_ERROR.SIN_PERMISO
              : !visible
                ? CODIGOS_ERROR.NO_ENCONTRADO
                : [CODIGOS_ERROR.CONFLICTO, CODIGOS_ERROR.SIN_PERMISO];
            if (Array.isArray(esperado)) expect(esperado, etiqueta).toContain(error.codigo);
            else expect(error.codigo, etiqueta).toBe(esperado);
          }
        }
      }
    }
    expect(ejecutadas).toBeGreaterThan(150);
  }, 60_000);
});

// Decisión del 11 de diciembre (técnico 1.4.6, tabla 9.1 y sección 20; documento
// del frontend 1.3.1, sección 11), que reemplaza la A3 del 9 de diciembre.
describe("reglas de la tabla 9.1 (decisión del 11 de diciembre)", () => {
  it("(a) el administrador solo inicia el diagnóstico; cotizar, terminar y sin reparación son del técnico asignado", async () => {
    const { casosDeUso: c } = crearEntorno();
    await entrar(c, "roberto");
    expect((await c.ordenes.obtenerOrden(1002)).accionesPermitidas).toContain("iniciarDiagnostico");
    expect((await c.ordenes.iniciarDiagnostico(1002)).estado).toBe("diagnostico");
    // Ya en diagnóstico, el administrador no cotiza ni marca sin reparación.
    expect((await c.ordenes.obtenerOrden(1002)).accionesPermitidas).toEqual(["editar", "subirEvidencia"]);
    const cotizar = await capturar(c.ordenes.cotizarOrden(1002, CUERPOS.cotizar()));
    expect(cotizar).toMatchObject({
      codigo: CODIGOS_ERROR.SIN_PERMISO,
      mensaje: "Solo el técnico asignado puede hacer este paso.",
    });
    expect((await capturar(c.ordenes.marcarSinReparacion(1002, CUERPOS.marcarSinReparacion()))).codigo).toBe(
      CODIGOS_ERROR.SIN_PERMISO,
    );
    expect((await c.ordenes.obtenerOrden(1015)).accionesPermitidas).not.toContain("terminar");
    expect((await capturar(c.ordenes.terminarReparacion(1015, CUERPOS.terminar()))).codigo).toBe(
      CODIGOS_ERROR.SIN_PERMISO,
    );
    // En un estado que no corresponde manda el 409, antes que la condición.
    expect((await capturar(c.ordenes.terminarReparacion(1002, CUERPOS.terminar()))).codigo).toBe(
      CODIGOS_ERROR.CONFLICTO,
    );
    // El técnico asignado (Luis) sí cotiza.
    await entrar(c, "luis");
    expect((await c.ordenes.obtenerOrden(1002)).accionesPermitidas).toContain("cotizar");
  });

  it("(b) el administrador inicia el diagnóstico aunque la orden no tenga técnico", async () => {
    const { casosDeUso: c } = crearEntorno();
    await entrar(c, "roberto");
    const sinTecnico = await c.ordenes.obtenerOrden(1007);
    expect(sinTecnico.tecnico).toBeNull();
    expect(sinTecnico.accionesPermitidas).toEqual(["editar", "iniciarDiagnostico", "subirEvidencia"]);
    expect((await c.ordenes.iniciarDiagnostico(1007)).estado).toBe("diagnostico");
    // Para cotizar hace falta un técnico asignado: se asigna con «editar».
    await c.ordenes.editarOrden(1007, { tecnico: 3 });
    await entrar(c, "luis");
    expect((await c.ordenes.obtenerOrden(1007)).accionesPermitidas).toContain("cotizar");
  });

  it("(c) se suben evidencias en cualquier estado, también en órdenes cerradas", async () => {
    const { casosDeUso: c } = crearEntorno();
    await entrar(c, "ana");
    expect((await c.ordenes.obtenerOrden(1006)).accionesPermitidas).toContain("subirEvidencia");
    await c.ordenes.subirEvidencia(1006, { imagen: foto(), momento: "entrega" });
  });

  it("(d) no hay límite de garantías: se repite, y también desde una orden que ya tiene una", async () => {
    const { casosDeUso: c } = crearEntorno();
    await entrar(c, "ana");
    // 1030 ya generó la 1031 y sigue en garantía.
    expect((await c.ordenes.obtenerOrden(1030)).accionesPermitidas).toContain("registrarGarantia");
    expect(await c.ordenes.registrarGarantia(1030, CUERPOS.registrarGarantia())).toMatchObject({
      esDeGarantia: true,
      ordenOriginal: 1030,
    });
    const garantia = await c.ordenes.registrarGarantia(1005, CUERPOS.registrarGarantia());
    expect(garantia).toMatchObject({
      estado: "recibido",
      esDeGarantia: true,
      ordenOriginal: 1005,
      tecnico: null,
      prioridad: "normal",
      fechaEntregaEstimada: "2026-12-14",
    });
    expect((await c.ordenes.obtenerOrden(1005)).accionesPermitidas).toContain("registrarGarantia");
    expect((await c.ordenes.registrarGarantia(1005, CUERPOS.registrarGarantia())).ordenOriginal).toBe(1005);
    // 1006: garantía vencida; 1002: no está entregada (mensajes de services.py).
    expect((await c.ordenes.obtenerOrden(1006)).accionesPermitidas).not.toContain("registrarGarantia");
    expect(await capturar(c.ordenes.registrarGarantia(1006, CUERPOS.registrarGarantia()))).toMatchObject({
      codigo: CODIGOS_ERROR.CONFLICTO,
      mensaje: "La garantía de esta orden ya venció.",
    });
    expect(await capturar(c.ordenes.registrarGarantia(1002, CUERPOS.registrarGarantia()))).toMatchObject({
      codigo: CODIGOS_ERROR.CONFLICTO,
      mensaje: "Solo una orden entregada tiene garantía.",
    });
  });

  it("(e) una orden de garantía cotizada lleva cargo de diagnóstico 0", async () => {
    const { casosDeUso: c } = crearEntorno();
    await entrar(c, "roberto");
    await c.ordenes.iniciarDiagnostico(1031);
    await entrar(c, "luis"); // técnico asignado de la 1031
    const cotizada = await c.ordenes.cotizarOrden(1031, { ...CUERPOS.cotizar(), cargoDiagnostico: 150 });
    expect(cotizada.cotizacion.cargoDiagnostico).toBe(0);
    expect(cotizada.cotizacion.total).toBe(200);
  });

  it("calificar: solo cerrada y una sola vez, con los mensajes de la API", async () => {
    const { casosDeUso: c } = crearEntorno();
    await entrar(c, "maria");
    expect(await capturar(c.ordenes.calificarOrden(1001, { puntuacion: 4 }))).toMatchObject({
      codigo: CODIGOS_ERROR.CONFLICTO,
      mensaje: "Solo puedes calificar una orden entregada o devuelta.",
    });
    expect(await capturar(c.ordenes.calificarOrden(1027, { puntuacion: 4 }))).toMatchObject({
      codigo: CODIGOS_ERROR.CONFLICTO,
      mensaje: "Esta orden ya tiene calificación.",
    });
  });

  it("editar: una orden cerrada es 409 antes de revisar el técnico", async () => {
    const { casosDeUso: c } = crearEntorno();
    await entrar(c, "ana");
    expect(await capturar(c.ordenes.editarOrden(1005, { tecnico: 999 }))).toMatchObject({
      codigo: CODIGOS_ERROR.CONFLICTO,
    });
    expect(await capturar(c.ordenes.editarOrden(1002, { tecnico: 999 }))).toMatchObject({
      codigo: CODIGOS_ERROR.VALIDACION,
      errores: { tecnico: "Elige un técnico activo de la lista." },
    });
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

    // Del más reciente al más antiguo, como historial_de_orden (-fecha, -id).
    const historial = await c.ordenes.listarHistorial(1045);
    expect(historial.items.map((e) => e.estadoNuevo)).toEqual([
      "entregado", "terminado", "arreglando", "revision", "diagnostico", "recibido",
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

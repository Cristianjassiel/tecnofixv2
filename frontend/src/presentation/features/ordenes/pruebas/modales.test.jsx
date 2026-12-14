// Modales de acción M1–M9: qué dibujan, qué mandan (contrato, técnico 9.3) y qué
// pasa con un 409. Dueño: front-flujo-ordenes.

import { describe, expect, it } from "vitest";

import { CODIGOS_ERROR } from "../../../../domain/entidades/errores.js";
import { validarFormulario } from "../../../../domain/rules/validar.js";
import CampoDeRegla from "../compartido/CampoDeRegla.jsx";
import { DESTINOS_DE_ERROR, clasificarError, mensajeDeError } from "../compartido/errores.js";
import { MODAL_POR_ACCION } from "../modales/ModalesDeOrden.jsx";
import { ENVIOS, camposQueCambiaron, montoComoTexto, totalDeReferencia } from "../modales/envios.js";
import { capturar, crearEntorno, entrar, renderizar, textoDe, todasLasOrdenes } from "./ayudas.jsx";

/** Campos del cuerpo de cada acción en el contrato (técnico 9.3). */
const CUERPO_DEL_CONTRATO = {
  editar: ["tecnico", "prioridad", "fechaEntregaEstimada"],
  iniciarDiagnostico: ["comentario"],
  cotizar: ["diagnosticoTecnico", "servicio", "costoRefaccion", "costoManoObra", "cargoDiagnostico"],
  marcarSinReparacion: ["comentario"],
  terminar: ["notasReparacion", "costoFinal"],
  entregar: ["metodoPago"],
  devolver: ["metodoPago"],
  registrarGarantia: ["fallaReportada", "categoriaFalla"],
  subirEvidencia: ["imagen", "momento"],
};

const nada = () => {};

function dibujarModal(accion, orden, casosDeUso) {
  const Modal = MODAL_POR_ACCION[accion];
  return renderizar(<Modal orden={orden} alCerrar={nada} alTerminar={nada} alCambiarLaOrden={nada} />, { casosDeUso });
}

async function primeraOrden(casosDeUso, estado) {
  const [orden] = await todasLasOrdenes(casosDeUso, { estado: [estado] });
  if (!orden) throw new Error(`No hay orden en «${estado}» para esta cuenta.`);
  return casosDeUso.ordenes.obtenerOrden(orden.folio);
}

/** Valida como el modal y manda como el modal. */
async function enviarComoElModal(casosDeUso, accion, orden, valores) {
  const envio = ENVIOS[accion];
  const resultado = validarFormulario(envio.formulario, { ...envio.iniciales(orden), ...valores }, { hoy: "2026-12-09" });
  expect(resultado.errores, accion).toEqual({});
  expect(Object.keys(resultado.datos).sort(), accion).toEqual([...CUERPO_DEL_CONTRATO[accion]].sort());
  const respuesta = await envio.ejecutar(casosDeUso, orden.folio, resultado.datos);
  return { datos: resultado.datos, respuesta };
}

describe("cada modal dibuja los campos de su tabla de la sección 6", () => {
  it("M1–M9 muestran sus etiquetas, el botón de enviar y «Cancelar»", async () => {
    const entorno = crearEntorno();
    await entrar(entorno, "ana");
    const orden = await entorno.casosDeUso.ordenes.obtenerOrden(1003);
    for (const [accion, envio] of Object.entries(ENVIOS)) {
      const texto = textoDe(dibujarModal(accion, orden, entorno.casosDeUso));
      for (const campo of envio.formulario.campos) {
        expect(texto, `${accion} · ${campo.campo}`).toContain(campo.etiqueta);
      }
      expect(texto).toContain("Cancelar");
    }
  });

  it("M6 muestra el monto a cobrar y la garantía; M7 el cargo por diagnóstico", async () => {
    const entorno = crearEntorno();
    await entrar(entorno, "ana");
    const terminada = await entorno.casosDeUso.ordenes.obtenerOrden(1003);
    const entrega = textoDe(dibujarModal("entregar", terminada, entorno.casosDeUso));
    expect(entrega).toContain("Monto a cobrar");
    expect(entrega).toContain(`Garantía de ${terminada.garantiaDias} días a partir de hoy`);
    expect(entrega).toContain("Registrar entrega");

    const rechazada = await entorno.casosDeUso.ordenes.obtenerOrden(1004);
    const devolucion = textoDe(dibujarModal("devolver", rechazada, entorno.casosDeUso));
    expect(devolucion).toContain("Cargo por diagnóstico a cobrar");
    expect(devolucion).toContain("Registrar devolución");
  });

  it("M5 precarga el costo final con el total de la cotización; M1 con los datos de la orden", async () => {
    const orden = { folio: 1, cotizacion: { total: 1400 }, notasReparacion: "", tecnico: { id: 3 }, prioridad: "urgente", fechaEntregaEstimada: "2026-12-12" };
    expect(ENVIOS.terminar.iniciales(orden).costoFinal).toBe("1400.00");
    expect(ENVIOS.editar.iniciales(orden)).toEqual({ tecnico: "3", prioridad: "urgente", fechaEntregaEstimada: "2026-12-12" });
    expect(ENVIOS.editar.iniciales({ ...orden, tecnico: null }).tecnico).toBe("");
    expect(montoComoTexto(null)).toBe("");
  });

  it("M3 en una orden de garantía avisa que no lleva cargo por diagnóstico", () => {
    expect(ENVIOS.cotizar.iniciales({ esDeGarantia: true }).cargoDiagnostico).toBe("0.00");
    expect(ENVIOS.cotizar.iniciales({ esDeGarantia: false }).cargoDiagnostico).toBe("");
    const html = dibujarModal("cotizar", { folio: 9, equipo: { tipo: "celular" }, esDeGarantia: true }, {});
    expect(textoDe(html)).toContain("No lleva cargo por diagnóstico.");
    expect(textoDe(html)).toContain("Total de referencia");
  });

  it("el total de referencia de M3 suma los tres montos y es solo ayuda visual", () => {
    expect(totalDeReferencia({ costoRefaccion: "850.00", costoManoObra: "400", cargoDiagnostico: "150.5" })).toBe(1400.5);
    expect(totalDeReferencia({ costoRefaccion: "abc", costoManoObra: "", cargoDiagnostico: "150" })).toBe(150);
  });

  it("M1 manda solo lo que cambió (PATCH)", () => {
    const iniciales = { tecnico: "3", prioridad: "normal", fechaEntregaEstimada: "2026-12-01" };
    expect(camposQueCambiaron(iniciales, { ...iniciales })).toBeNull();
    expect(camposQueCambiaron(iniciales, { ...iniciales, tecnico: "4" })).toEqual(["tecnico"]);
    // Con la fecha vencida, cambiar solo el técnico no valida la fecha.
    const { valido, datos } = validarFormulario(ENVIOS.editar.formulario, { tecnico: "4" }, { hoy: "2026-12-09", parcial: true });
    expect(valido).toBe(true);
    expect(datos).toEqual({ tecnico: 4 });
  });
});

describe("validar al salir del campo (F6-28)", () => {
  /** Campos de M1–M9 que validan al salir, con lo que pasa al perder el foco. */
  function camposQueValidanAlSalir(dialogo) {
    const validados = [];
    const esperados = [];
    for (const [accion, envio] of Object.entries(ENVIOS)) {
      for (const definicion of envio.formulario.campos) {
        const forma = { valores: {}, errores: {}, salir: (campo) => validados.push(`${accion}.${campo}`) };
        const { onBlur } = CampoDeRegla({ forma, definicion }).props;
        if (!onBlur) continue;
        esperados.push(`${accion}.${definicion.campo}`);
        onBlur({ currentTarget: { closest: (selector) => (selector === "dialog" ? dialogo : null) } });
      }
    }
    return { validados, esperados };
  }

  it("si el foco se pierde porque el modal se cerró, no marca errores", () => {
    const { validados, esperados } = camposQueValidanAlSalir({ open: false });
    expect(esperados).toEqual(expect.arrayContaining(["cotizar.diagnosticoTecnico", "terminar.notasReparacion"]));
    expect(validados).toEqual([]);
  });

  it("si la persona sale del campo, se valida, en un modal abierto o fuera de un modal", () => {
    for (const dialogo of [{ open: true }, null]) {
      const { validados, esperados } = camposQueValidanAlSalir(dialogo);
      expect(validados).toEqual(esperados);
    }
  });
});

describe("cada modal manda el cuerpo del contrato y la orden cambia en la API", () => {
  it("M1 editar, M2 iniciar diagnóstico y M9 evidencia sobre una orden recibida", async () => {
    const entorno = crearEntorno();
    const { casosDeUso } = entorno;
    await entrar(entorno, "ana");
    let orden = await casosDeUso.ordenes.obtenerOrden(1002);
    const tecnicos = (await casosDeUso.usuarios.listarTecnicos()).items;
    const jorge = tecnicos.find((tecnico) => tecnico.nombre.startsWith("Jorge"));
    const luis = tecnicos.find((tecnico) => tecnico.nombre.startsWith("Luis"));
    await enviarComoElModal(casosDeUso, "editar", orden, { tecnico: String(jorge.id), prioridad: "urgente", fechaEntregaEstimada: "2026-12-20" });
    orden = await casosDeUso.ordenes.obtenerOrden(1002);
    expect(orden).toMatchObject({ prioridad: "urgente", fechaEntregaEstimada: "2026-12-20", tecnico: { id: jorge.id } });
    await enviarComoElModal(casosDeUso, "editar", orden, { tecnico: String(luis.id), prioridad: "normal", fechaEntregaEstimada: "2026-12-20" });

    const imagen = new File([new Uint8Array(2048)], "frente.jpg", { type: "image/jpeg" });
    await enviarComoElModal(casosDeUso, "subirEvidencia", orden, { imagen, momento: "recepcion" });
    expect((await casosDeUso.ordenes.listarEvidencias(1002)).items.some((evidencia) => evidencia.momento === "recepcion")).toBe(true);

    await entrar(entorno, "luis");
    orden = await casosDeUso.ordenes.obtenerOrden(1002);
    expect(orden.accionesPermitidas).toContain("iniciarDiagnostico");
    await enviarComoElModal(casosDeUso, "iniciarDiagnostico", orden, { comentario: "Empiezo revisión de puerto de carga." });
    expect((await casosDeUso.ordenes.obtenerOrden(1002)).estado).toBe("diagnostico");
  });

  it("M3 cotizar (con servicio del catálogo), M4 sin reparación y M5 terminar, como luis", async () => {
    const entorno = crearEntorno();
    const { casosDeUso } = entorno;
    await entrar(entorno, "luis");
    const enDiagnostico = await todasLasOrdenes(casosDeUso, { estado: ["diagnostico"] });
    expect(enDiagnostico.length).toBeGreaterThan(0);

    const aCotizar = await casosDeUso.ordenes.obtenerOrden(enDiagnostico[0].folio);
    const [servicio] = (await casosDeUso.catalogo.listarServicios({ tipoEquipo: aCotizar.equipo.tipo, activo: true })).items;
    await enviarComoElModal(casosDeUso, "cotizar", aCotizar, {
      diagnosticoTecnico: "Puerto de carga dañado por humedad. Requiere cambio.",
      servicio: String(servicio.id),
      costoRefaccion: montoComoTexto(servicio.precioRefaccion),
      costoManoObra: montoComoTexto(servicio.precioManoObra),
      cargoDiagnostico: "150.00",
    });
    const cotizada = await casosDeUso.ordenes.obtenerOrden(aCotizar.folio);
    expect(cotizada.estado).toBe("revision");
    expect(cotizada.cotizacion.servicio.id).toBe(servicio.id);

    // M4 sobre otra orden en diagnóstico (la 1002 después de iniciar su diagnóstico).
    await ENVIOS.iniciarDiagnostico.ejecutar(casosDeUso, 1002, { comentario: "" });
    const sinArreglo = await casosDeUso.ordenes.obtenerOrden(1002);
    expect(sinArreglo.accionesPermitidas).toContain("marcarSinReparacion");
    await enviarComoElModal(casosDeUso, "marcarSinReparacion", sinArreglo, { comentario: "La placa está dañada y no hay refacción disponible." });
    expect((await casosDeUso.ordenes.obtenerOrden(1002)).estado).toBe("rechazado");

    const enReparacion = await primeraOrden(casosDeUso, "arreglando");
    const { datos } = await enviarComoElModal(casosDeUso, "terminar", enReparacion, {
      notasReparacion: "Se cambió el puerto de carga y se probó con 2 cargadores.",
    });
    expect(datos.costoFinal).toBe(enReparacion.cotizacion.total);
    expect((await casosDeUso.ordenes.obtenerOrden(enReparacion.folio)).estado).toBe("terminado");
  });

  it("M6 entregar, M7 devolver y M8 garantía, como ana", async () => {
    const entorno = crearEntorno();
    const { casosDeUso } = entorno;
    await entrar(entorno, "ana");
    await enviarComoElModal(casosDeUso, "entregar", await casosDeUso.ordenes.obtenerOrden(1003), { metodoPago: "efectivo" });
    expect(await casosDeUso.ordenes.obtenerOrden(1003)).toMatchObject({ estado: "entregado", metodoPago: "efectivo" });

    await enviarComoElModal(casosDeUso, "devolver", await casosDeUso.ordenes.obtenerOrden(1004), { metodoPago: "tarjeta" });
    expect((await casosDeUso.ordenes.obtenerOrden(1004)).estado).toBe("devuelto");

    const original = await casosDeUso.ordenes.obtenerOrden(1005);
    expect(original.accionesPermitidas).toContain("registrarGarantia");
    const { respuesta } = await enviarComoElModal(casosDeUso, "registrarGarantia", original, {
      fallaReportada: "La batería se vuelve a descargar muy rápido.",
      categoriaFalla: "bateria",
    });
    expect(respuesta).toMatchObject({ esDeGarantia: true, ordenOriginal: 1005, estado: "recibido" });
  });
});

describe("conflictos (ficha 10.2)", () => {
  it("una transición que ya no es válida es un 409: se muestra el mensaje de la API y se recarga", async () => {
    const entorno = crearEntorno();
    const { casosDeUso } = entorno;
    await entrar(entorno, "luis");
    const vieja = await casosDeUso.ordenes.obtenerOrden(1002);
    await ENVIOS.iniciarDiagnostico.ejecutar(casosDeUso, 1002, { comentario: "" });
    // Otra pestaña (o persona) con la orden vieja intenta lo mismo.
    const error = await capturar(ENVIOS.iniciarDiagnostico.ejecutar(casosDeUso, vieja.folio, { comentario: "" }));
    expect(error.codigo).toBe(CODIGOS_ERROR.CONFLICTO);
    expect(clasificarError(error)).toBe(DESTINOS_DE_ERROR.recargar);
    expect(mensajeDeError(error)).toBe(error.mensaje);
  });

  it("los errores por campo se quedan en el formulario; los demás arriba", async () => {
    const entorno = crearEntorno();
    await entrar(entorno, "ana");
    const error = await capturar(ENVIOS.entregar.ejecutar(entorno.casosDeUso, 1003, { metodoPago: "cheque" }));
    expect(error.codigo).toBe(CODIGOS_ERROR.VALIDACION);
    expect(clasificarError(error)).toBe(DESTINOS_DE_ERROR.campos);
    expect(clasificarError(new Error("x"))).toBe(DESTINOS_DE_ERROR.general);
  });
});

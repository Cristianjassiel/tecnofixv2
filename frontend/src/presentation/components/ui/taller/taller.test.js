// Pruebas de la lógica de presentación de los componentes del taller.
// Dueño: front-diseno-ui.

import { describe, expect, it } from "vitest";

import { ETIQUETAS_ESTADO_ORDEN } from "../../../../utils/formatos.js";
import BadgeEstado from "./BadgeEstado.jsx";
import BarraDeSeguimiento, { pasosDeSeguimiento } from "./BarraDeSeguimiento.jsx";
import CampoArchivo from "./CampoArchivo.jsx";
import Estrellas from "./Estrellas.jsx";
import Kanban from "./Kanban.jsx";
import LineaDeTiempo from "./LineaDeTiempo.jsx";
import SelectorConBusqueda from "./SelectorConBusqueda.jsx";
import { ESTILOS_ESTADO_ORDEN, estiloEstadoOrden } from "./estadosOrden.js";

const ICONOS_2_3 = {
  recibido: "move_to_inbox",
  diagnostico: "troubleshoot",
  revision: "request_quote",
  arreglando: "build",
  terminado: "task_alt",
  entregado: "handshake",
  rechazado: "cancel",
  devuelto: "assignment_return",
};

describe("componentes del taller (sección 9)", () => {
  it("existen los siete componentes", () => {
    for (const componente of [
      BadgeEstado,
      CampoArchivo,
      Estrellas,
      LineaDeTiempo,
      BarraDeSeguimiento,
      Kanban,
      SelectorConBusqueda,
    ]) {
      expect(typeof componente).toBe("function");
    }
  });
});

describe("estados de la orden (2.3)", () => {
  it("los ocho estados tienen color, ícono y etiqueta", () => {
    for (const [estado, icono] of Object.entries(ICONOS_2_3)) {
      expect(ESTILOS_ESTADO_ORDEN[estado].icono).toBe(icono);
      expect(ESTILOS_ESTADO_ORDEN[estado].insignia).toContain(`bg-estado-${estado}-fondo`);
      expect(ETIQUETAS_ESTADO_ORDEN[estado]).toBeTruthy();
    }
  });

  it("un estado desconocido usa el estilo neutral", () => {
    expect(estiloEstadoOrden("otro").insignia).toContain("bg-neutral-suave");
  });
});

describe("barra de seguimiento (F7)", () => {
  const situaciones = (estado) => pasosDeSeguimiento(estado).map((paso) => `${paso.etiqueta}:${paso.situacion}`);

  it("camino normal en reparación", () => {
    expect(situaciones("arreglando")).toEqual([
      "Recibido:hecho",
      "Diagnóstico:hecho",
      "Cotización:hecho",
      "Reparación:actual",
      "Listo:pendiente",
      "Entregado:pendiente",
    ]);
  });

  it("orden entregada: todo completo", () => {
    expect(pasosDeSeguimiento("entregado").every((paso) => paso.situacion === "hecho")).toBe(true);
  });

  it("orden rechazada cambia de camino", () => {
    expect(situaciones("rechazado")).toEqual(["Recibido:hecho", "Diagnóstico:hecho", "Rechazado:actual", "Devuelto:pendiente"]);
    expect(situaciones("devuelto")).toEqual(["Recibido:hecho", "Diagnóstico:hecho", "Rechazado:hecho", "Devuelto:hecho"]);
  });

  it("recién recibida", () => {
    expect(pasosDeSeguimiento("recibido")[0].situacion).toBe("actual");
  });
});

describe("ticket: datos del taller (2.7, A13)", () => {
  it("usa DATOS_DEL_TALLER de la configuración, con el teléfono formateado y sin abreviaturas", async () => {
    const { createElement } = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { DatosTallerTicket } = await import("./Ticket.jsx");
    const { DATOS_DEL_TALLER } = await import("../../../../composicion/configuracion.js");

    const html = renderToStaticMarkup(createElement(DatosTallerTicket));
    expect(html).toContain(DATOS_DEL_TALLER.nombre);
    expect(html).toContain(DATOS_DEL_TALLER.direccion);
    expect(html).toContain(DATOS_DEL_TALLER.horario);
    expect(html).toContain("Teléfono: 418 182 0000");
    // Sin abreviaturas (Tel., Col., Gto., C.P., Lun., Sáb.) y sin el correo, que no se pidió.
    for (const abreviatura of ["Tel.", "Col.", "Gto.", "C.P.", "Lun.", "Sáb."]) {
      expect(html).not.toContain(abreviatura);
    }
    expect(html).not.toContain(DATOS_DEL_TALLER.correo);
  });
});

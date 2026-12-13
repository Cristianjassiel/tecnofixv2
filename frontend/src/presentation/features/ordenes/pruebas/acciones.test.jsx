// Los botones de acción salen solo de accionesPermitidas (ficha 10.2, AGENTS.md).
// Dueño: front-flujo-ordenes.

import { describe, expect, it } from "vitest";

import { ACCIONES_ORDEN } from "../../../../domain/entidades/opciones.js";
import { ACCIONES_DEL_PERSONAL, accionesVisibles, enlacesDelCliente } from "../detalle/acciones.js";
import BarraDeAcciones from "../detalle/BarraDeAcciones.jsx";
import { VistaDetalleOrden } from "../detalle/PaginaDetalleOrden.jsx";
import { MODAL_POR_ACCION } from "../modales/ModalesDeOrden.jsx";
import { ENVIOS } from "../modales/envios.js";
import {
  CUENTAS_DE_DEMOSTRACION,
  HOY_DE_PRUEBA,
  accionesDibujadas,
  crearEntorno,
  entrar,
  renderizar,
  textoDe,
  todasLasOrdenes,
} from "./ayudas.jsx";

const ACCIONES_DEL_CLIENTE = ["aprobar", "rechazar", "calificar"];

describe("catálogo de botones", () => {
  it("cubre las nueve acciones del personal (M1–M9), cada una con su modal y su envío", () => {
    const acciones = ACCIONES_DEL_PERSONAL.map((boton) => boton.accion).sort();
    const esperadas = ACCIONES_ORDEN.filter((accion) => !ACCIONES_DEL_CLIENTE.includes(accion)).sort();
    expect(acciones).toEqual(esperadas);
    for (const accion of acciones) {
      expect(typeof MODAL_POR_ACCION[accion]).toBe("function");
      expect(ENVIOS[accion]).toBeDefined();
    }
    expect(new Set(ACCIONES_DEL_PERSONAL.map((boton) => boton.modal)).size).toBe(9);
  });

  it("solo muestra lo que viene en accionesPermitidas", () => {
    expect(accionesVisibles([])).toEqual([]);
    expect(accionesVisibles(undefined)).toEqual([]);
    expect(accionesVisibles(["entregar", "subirEvidencia"]).map((boton) => boton.accion)).toEqual([
      "entregar",
      "subirEvidencia",
    ]);
    // Las del cliente y las desconocidas no son botones del personal.
    expect(accionesVisibles(["aprobar", "rechazar", "calificar", "borrar"])).toEqual([]);
  });

  it("los enlaces del cliente salen de aprobar, rechazar y calificar", () => {
    expect(enlacesDelCliente([]).map((enlace) => enlace.clave)).toEqual([]);
    expect(enlacesDelCliente(["aprobar", "rechazar"]).map((enlace) => enlace.clave)).toEqual(["revisarCotizacion"]);
    expect(enlacesDelCliente(["calificar"]).map((enlace) => enlace.clave)).toEqual(["calificar"]);
    expect(enlacesDelCliente(["entregar", "editar"])).toEqual([]);
  });

  it("«Ver ticket» va siempre, aunque no haya acciones", () => {
    const html = renderizar(<BarraDeAcciones folio={1004} accionesPermitidas={[]} />);
    expect(accionesDibujadas(html)).toEqual([]);
    expect(textoDe(html)).toContain("Ver ticket");
    expect(html).toContain('href="/ordenes/1004/ticket"');
  });
});

describe("13 cuentas × sus órdenes: ningún botón fuera de accionesPermitidas", () => {
  it("la barra de F3 dibuja exactamente las acciones del personal que manda la API", async () => {
    const entorno = crearEntorno();
    const { casosDeUso } = entorno;
    let revisadas = 0;
    for (const cuenta of CUENTAS_DE_DEMOSTRACION) {
      await entrar(entorno, cuenta);
      const ordenes = await todasLasOrdenes(casosDeUso);
      for (const corta of ordenes) {
        const orden = await casosDeUso.ordenes.obtenerOrden(corta.folio);
        const html = renderizar(<BarraDeAcciones folio={orden.folio} accionesPermitidas={orden.accionesPermitidas} />);
        const esperadas = ACCIONES_DEL_PERSONAL.map((boton) => boton.accion).filter((accion) =>
          orden.accionesPermitidas.includes(accion),
        );
        expect(accionesDibujadas(html), `${cuenta} · #${orden.folio}`).toEqual(esperadas);
        revisadas += 1;
      }
    }
    expect(revisadas).toBeGreaterThan(44);
  });
});

describe("administrador (decisión del 11 de diciembre, técnico 9.1)", () => {
  it("roberto solo ve «Iniciar diagnóstico»; nunca cotizar, terminar ni marcar sin reparación", async () => {
    const entorno = crearEntorno();
    const { casosDeUso } = entorno;
    await entrar(entorno, "roberto");
    const ordenes = await todasLasOrdenes(casosDeUso);
    const porEstado = {};
    for (const corta of ordenes) {
      const orden = await casosDeUso.ordenes.obtenerOrden(corta.folio);
      const html = renderizar(<BarraDeAcciones folio={orden.folio} accionesPermitidas={orden.accionesPermitidas} />);
      const dibujadas = accionesDibujadas(html);
      expect(dibujadas).not.toContain("cotizar");
      expect(dibujadas).not.toContain("terminar");
      expect(dibujadas).not.toContain("marcarSinReparacion");
      porEstado[orden.estado] ??= dibujadas;
    }
    // En una recibida sí puede iniciar el diagnóstico; en diagnóstico y en
    // reparación no tiene el botón de avanzar (lo hace el técnico asignado).
    expect(porEstado.recibido).toContain("iniciarDiagnostico");
    expect(porEstado.diagnostico).toBeDefined();
    expect(porEstado.arreglando).toBeDefined();
    expect(textoDe(renderizar(<BarraDeAcciones folio={1} accionesPermitidas={[]} />))).not.toContain("Enviar cotización");
  });

  it("en la misma orden en diagnóstico, luis (asignado) ve «Enviar cotización» y roberto no", async () => {
    const entorno = crearEntorno();
    const { casosDeUso } = entorno;
    await entrar(entorno, "luis");
    const [orden] = await todasLasOrdenes(casosDeUso, { estado: ["diagnostico"] });
    expect(orden).toBeDefined();
    const deLuis = await casosDeUso.ordenes.obtenerOrden(orden.folio);
    await entrar(entorno, "roberto");
    const deRoberto = await casosDeUso.ordenes.obtenerOrden(orden.folio);

    const htmlLuis = renderizar(<BarraDeAcciones folio={orden.folio} accionesPermitidas={deLuis.accionesPermitidas} />);
    const htmlRoberto = renderizar(<BarraDeAcciones folio={orden.folio} accionesPermitidas={deRoberto.accionesPermitidas} />);
    expect(accionesDibujadas(htmlLuis)).toContain("cotizar");
    expect(accionesDibujadas(htmlLuis)).toContain("marcarSinReparacion");
    expect(accionesDibujadas(htmlRoberto)).not.toContain("cotizar");
    expect(accionesDibujadas(htmlRoberto)).not.toContain("marcarSinReparacion");
  });
});

describe("detalle completo (F3)", () => {
  it("dibuja encabezado, secciones e historial, y los botones de la API", async () => {
    const entorno = crearEntorno();
    const { casosDeUso } = entorno;
    await entrar(entorno, "ana");
    const orden = await casosDeUso.ordenes.obtenerOrden(1003); // terminada
    const historial = (await casosDeUso.ordenes.listarHistorial(1003)).items;
    const html = renderizar(
      <VistaDetalleOrden orden={orden} historial={historial} evidencias={[]} hoy={HOY_DE_PRUEBA} />,
    );
    const texto = textoDe(html);
    expect(texto).toContain("Orden #1003");
    expect(texto).toContain("Listo para entregar");
    for (const seccion of ["Cliente y equipo", "Falla reportada", "Diagnóstico y cotización", "Reparación y cobro", "Evidencias", "Historial"]) {
      expect(texto).toContain(seccion);
    }
    expect(accionesDibujadas(html)).toEqual(
      ACCIONES_DEL_PERSONAL.map((boton) => boton.accion).filter((accion) => orden.accionesPermitidas.includes(accion)),
    );
    expect(orden.accionesPermitidas).toContain("entregar");
  });
});

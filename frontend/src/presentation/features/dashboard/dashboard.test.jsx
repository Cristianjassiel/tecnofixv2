import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { crearComposicion } from "../../../composicion/index.js";
import { hoyEnMexico } from "../../../domain/rules/fechas.js";
import { fechaIsoEnMexico } from "../../../utils/formatos.js";
import {
  DashboardInicio,
  INDICADORES_POR_ROL,
  INDICADORES_SIN_VARIACION,
  destinoIndicador,
  valorIndicador,
  variacionIndicador,
} from "./DashboardInicio.jsx";
import { GraficaAccesible } from "./Graficas.jsx";
import { solicitarArchivoReporte, validarPeriodoReporte } from "./Reportes.jsx";
import { prepararFiltrosBitacoraOrdenes } from "./BitacoraOrdenes.jsx";
import { prepararFiltrosBitacoraSeguridad } from "./BitacoraSeguridad.jsx";

const { consulta, actualizarAlVolver } = vi.hoisted(() => ({
  consulta: vi.fn(),
  actualizarAlVolver: vi.fn(),
}));

vi.mock("./comun.jsx", async (importOriginal) => {
  const comun = await importOriginal();
  return { ...comun, useCarga: () => consulta(), useActualizarAlVolver: actualizarAlVolver };
});
vi.mock("react-chartjs-2", () => ({
  Bar: () => <canvas aria-label="gráfica de barras" />,
  Line: () => <canvas aria-label="gráfica de líneas" />,
}));

function mostrar(elemento) {
  return renderToStaticMarkup(<MemoryRouter>{elemento}</MemoryRouter>);
}

function sumarDias(fecha, cantidad) {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const resultado = new Date(Date.UTC(anio, mes - 1, dia + cantidad));
  return `${resultado.getUTCFullYear()}-${String(resultado.getUTCMonth() + 1).padStart(2, "0")}-${String(resultado.getUTCDate()).padStart(2, "0")}`;
}

describe("Dashboard D1 conforme a 8.1", () => {
  beforeEach(() => {
    consulta.mockReset();
    actualizarAlVolver.mockClear();
  });

  it("conserva los 13 usuarios de demostración y presenta resúmenes simulados por rol", async () => {
    for (const [usuario, rol] of [["roberto", "administrador"], ["ana", "recepcionista"]]) {
      const { casosDeUso } = await crearComposicion({
        modo: "simulados",
        opcionesSimulados: { latenciaMs: 0, almacen: null, ahora: () => new Date("2026-12-12T12:00:00-06:00") },
      });
      await casosDeUso.sesion.iniciarSesion({ usuario, contrasena: "demo1234" });
      const sesion = await casosDeUso.sesion.obtenerSesion();
      expect(sesion.usuario.rol).toBe(rol);
      if (rol === "administrador") {
        const cuentas = await casosDeUso.usuarios.listarUsuarios({ pagina: 1, porPagina: 100 });
        expect(cuentas.items).toHaveLength(13);
      }
      const datos = await casosDeUso.dashboard.obtenerResumen({ periodo: "mes" });
      consulta.mockReturnValue({ estado: "listo", datos, error: null, cargar: vi.fn() });
      const html = mostrar(<DashboardInicio casosDeUso={casosDeUso} sesion={sesion} />);
      const esperado = INDICADORES_POR_ROL[rol].map(([id]) => id);
      expect(datos.indicadores.map((i) => i.id)).toEqual(esperado);
      const etiquetasPorId = new Map(datos.indicadores.map((i) => [i.id, i.etiqueta]));
      let posicionAnterior = -1;
      for (const id of esperado) {
        const etiqueta = etiquetasPorId.get(id);
        const posicion = html.indexOf(etiqueta, posicionAnterior + 1);
        expect(posicion, `orden de ${rol}: ${id}`).toBeGreaterThan(posicionAnterior);
        posicionAnterior = posicion;
      }
      expect(html).toContain("Inicio");
      if (rol === "recepcionista") {
        const etiquetaCobro = etiquetasPorId.get("cobradoHoy");
        const tarjetaCobro = html.slice(html.indexOf(etiquetaCobro) - 200, html.indexOf(etiquetaCobro) + 500);
        expect(tarjetaCobro).not.toContain("<a ");
      }
    }
  });

  it("distingue null de cero en el valor del indicador", () => {
    expect(valorIndicador({ valor: null, unidad: "ordenes" })).toBe("Sin datos");
    expect(valorIndicador({ valor: 0, unidad: "ordenes" })).toBe("0");
    expect(valorIndicador({ valor: 0, unidad: "mxn" })).toMatch(/0/);
  });

  it("mantiene null sin variación para los ocho indicadores de existencias", () => {
    expect(INDICADORES_SIN_VARIACION).toHaveLength(8);
    for (const id of INDICADORES_SIN_VARIACION) {
      expect(variacionIndicador({ id, variacion: null }), `${id} null`).toBeUndefined();
      expect(variacionIndicador({ id, variacion: 0.25 }), `${id} no debe mostrar flecha/porcentaje`).toBeUndefined();
    }

    const sesionRecepcion = { usuario: { rol: "recepcionista" }, permisos: ["dashboard:ver"] };
    const indicadores = INDICADORES_POR_ROL.recepcionista.map(([id, etiqueta, unidad]) => ({ id, etiqueta, unidad, valor: 2, variacion: 0.25 }));
    consulta.mockReturnValue({ estado: "listo", datos: { indicadores, actividadReciente: [], series: { ordenesPorEstado: [] }, actualizadoEn: "2026-12-12T12:00:00-06:00" }, error: null, cargar: vi.fn() });
    const html = mostrar(<DashboardInicio casosDeUso={{ dashboard: { obtenerResumen: vi.fn() } }} sesion={sesionRecepcion} />);
    for (const id of ["listasParaEntregar", "cotizacionesPendientes", "fechaVencida"]) {
      const etiqueta = indicadores.find((i) => i.id === id).etiqueta;
      const posicion = html.indexOf(etiqueta);
      const tarjeta = html.slice(html.lastIndexOf("<a ", posicion), html.indexOf("</a>", posicion));
      expect(tarjeta, id).not.toContain("▲");
      expect(tarjeta, id).not.toContain("%");
    }
    expect(html).toContain("▲ +25 %"); // recibidasHoy y cobradoHoy sí comparan periodos.
  });

  it("fija los destinos de tarjetas según 8.1 y deja cobradoHoy sin enlace", () => {
    const enlaces = {
      ordenesAbiertas: "/ordenes",
      ingresos: "/reportes?reporte=ingresos",
      cobradoHoy: null,
      tiempoPromedio: "/reportes?reporte=tiempo-promedio",
      calificacionPromedio: null,
      cotizacionesPendientes: "/ordenes?estado=revision",
      listasParaEntregar: "/ordenes?estado=terminado&estado=rechazado",
      fechaVencida: "/ordenes?vencidas=1",
      misAbiertas: "/tecnico",
      misUrgentes: "/tecnico",
      porDiagnosticar: "/tecnico",
      enReparacion: "/tecnico",
      terminadasEnPeriodo: "/tecnico",
    };
    for (const [id, href] of Object.entries(enlaces)) expect(destinoIndicador({ id })).toBe(href);
    const hoy = fechaIsoEnMexico();
    expect(destinoIndicador({ id: "recibidasHoy" })).toBe(`/ordenes?desde=${hoy}&hasta=${hoy}`);
  });
});

describe("periodos, exportaciones, gráficas y filtros", () => {
  it("envía solo los filtros poblados de D3 y D4 con nombres de sección 7.6", () => {
    expect(prepararFiltrosBitacoraOrdenes({ folio: "1001", usuario: "", estadoNuevo: "diagnostico", desde: "2026-12-01", hasta: "" })).toEqual({ folio: "1001", estadoNuevo: "diagnostico", desde: "2026-12-01" });
    expect(prepararFiltrosBitacoraSeguridad({ accion: "login_fallido", usuario: "", desde: "", hasta: "2026-12-12", q: "ana.ramirez" })).toEqual({ accion: "login_fallido", hasta: "2026-12-12", q: "ana.ramirez" });
  });

  it("acepta hasta igual o posterior a desde hasta 366 días inclusive y rechaza los demás rangos", () => {
    const hasta = hoyEnMexico();
    const desdeMaximo = sumarDias(hasta, -365);
    const desdeDemasiadoAmplio = sumarDias(hasta, -366);
    expect(validarPeriodoReporte({ desde: desdeMaximo, hasta }).valido).toBe(true);
    expect(validarPeriodoReporte({ desde: hasta, hasta }).valido).toBe(true);
    expect(validarPeriodoReporte({ desde: sumarDias(hasta, -1), hasta: sumarDias(hasta, -2) }).valido).toBe(false);
    expect(validarPeriodoReporte({ desde: desdeDemasiadoAmplio, hasta }).valido).toBe(false);
  });

  it("solicita exportaciones Excel y PDF con el nombre de formato del contrato", async () => {
    const descargarReporte = vi.fn().mockResolvedValue({ blob: new Blob(), nombreArchivo: "reporte" });
    const casosDeUso = { reportes: { descargarReporte } };
    const periodo = { desde: "2026-12-01", hasta: "2026-12-12" };
    await solicitarArchivoReporte(casosDeUso, "ingresos", periodo, "xlsx");
    await solicitarArchivoReporte(casosDeUso, "ingresos", periodo, "pdf");
    expect(descargarReporte).toHaveBeenNthCalledWith(1, "ingresos", { ...periodo, formato: "xlsx" });
    expect(descargarReporte).toHaveBeenNthCalledWith(2, "ingresos", { ...periodo, formato: "pdf" });
  });

  it("proporciona resumen, alternativa tabular y foco de teclado en las gráficas", () => {
    const html = renderToStaticMarkup(<GraficaAccesible titulo="Ingresos por día" resumen="Importes diarios en pesos mexicanos." etiquetas={["12 dic"]} conjuntos={[{ etiqueta: "Total", valores: [0], color: "#000" }]} />);
    expect(html).toContain('role="img"');
    expect(html).toContain("Ingresos por día. Importes diarios en pesos mexicanos.");
    expect(html).toContain("Ver como tabla");
    expect(html).toContain("Ingresos por día: Importes diarios en pesos mexicanos.");
    expect(html).toContain("focus-visible:outline-2");
    expect(html).toContain("0</button>");
  });
});

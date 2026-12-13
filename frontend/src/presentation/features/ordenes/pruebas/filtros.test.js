// Filtros de F2 en la dirección y destinos de enlace del dashboard (6.19, 7.5 y 8.1).
// Dueño: front-flujo-ordenes.

import { describe, expect, it } from "vitest";

import { DESTINOS_DE_INDICADORES, destinoDeIndicador } from "../destinosDeEnlace.js";
import {
  ATAJOS,
  ESTADOS_ABIERTOS,
  FILTROS_VACIOS,
  alternarAtajo,
  cambiarFiltros,
  escribirFiltros,
  filtrosParaLaApi,
  folioExacto,
  hayFiltros,
  leerFiltros,
  rutaDeLista,
} from "../lista/filtros.js";
import { crearEntorno, entrar, todasLasOrdenes } from "./ayudas.jsx";

const leer = (busqueda) => leerFiltros(new URLSearchParams(busqueda));
const busquedaDe = (ruta) => ruta.split("?")[1] ?? "";

describe("filtros en la dirección (6.19)", () => {
  it("sin parámetros: filtros vacíos y el orden por defecto (más reciente primero)", () => {
    expect(leer("")).toEqual(FILTROS_VACIOS);
    expect(escribirFiltros(FILTROS_VACIOS).toString()).toBe("");
    expect(rutaDeLista()).toBe("/ordenes");
  });

  it("ida y vuelta: lo que se escribe se lee igual", () => {
    const filtros = {
      q: "maría",
      estado: ["revision", "recibido"],
      tecnico: 3,
      prioridad: "urgente",
      desde: "2026-12-01",
      hasta: "2026-12-09",
      vencidas: true,
      orden: "folio",
      pagina: 2,
    };
    const leidos = leer(escribirFiltros(filtros).toString());
    // Los estados quedan en el orden del contrato.
    expect(leidos).toEqual({ ...filtros, estado: ["recibido", "revision"] });
  });

  it("estado se repite en la dirección, como en la API", () => {
    expect(escribirFiltros({ estado: ["terminado", "rechazado"] }).toString()).toBe("estado=terminado&estado=rechazado");
  });

  it("lo mal escrito se ignora y la lista no se rompe", () => {
    expect(
      leer("estado=perdido&estado=revision&tecnico=abc&prioridad=alta&desde=2026-13-40&vencidas=si&orden=-precio&pagina=0"),
    ).toEqual({ ...FILTROS_VACIOS, estado: ["revision"] });
    expect(leer(`q=${"x".repeat(150)}`).q).toHaveLength(100);
  });

  it("lo que se manda al caso de uso no lleva vacíos", () => {
    expect(filtrosParaLaApi(FILTROS_VACIOS)).toEqual({ orden: "-fechaRecepcion", pagina: 1 });
    expect(filtrosParaLaApi({ ...FILTROS_VACIOS, estado: ["revision"], vencidas: true, q: "R58" })).toEqual({
      orden: "-fechaRecepcion",
      pagina: 1,
      estado: ["revision"],
      vencidas: 1,
      q: "R58",
    });
  });

  it("cambiar un filtro regresa a la primera página", () => {
    expect(cambiarFiltros({ ...FILTROS_VACIOS, pagina: 4 }, { q: "1004" }).pagina).toBe(1);
    expect(hayFiltros(FILTROS_VACIOS)).toBe(false);
    expect(hayFiltros({ ...FILTROS_VACIOS, orden: "folio", pagina: 3 })).toBe(false);
    expect(hayFiltros({ ...FILTROS_VACIOS, vencidas: true })).toBe(true);
  });
});

describe("atajos rápidos (4.7, F2)", () => {
  it("son los cuatro del documento", () => {
    expect(ATAJOS.map((atajo) => atajo.etiqueta)).toEqual([
      "Listas para entregar",
      "Esperando aprobación",
      "Urgentes",
      "Fecha vencida",
    ]);
  });

  it("se prenden y se apagan", () => {
    let filtros = alternarAtajo(FILTROS_VACIOS, "aprobacion");
    expect(filtros.estado).toEqual(["revision"]);
    expect(ATAJOS.find((atajo) => atajo.clave === "aprobacion").activo(filtros)).toBe(true);
    filtros = alternarAtajo(filtros, "listas");
    expect(filtros.estado).toEqual(["terminado", "rechazado"]);
    filtros = alternarAtajo(filtros, "urgentes");
    filtros = alternarAtajo(filtros, "vencidas");
    expect(filtros).toMatchObject({ prioridad: "urgente", vencidas: true });
    filtros = alternarAtajo(filtros, "listas");
    expect(filtros.estado).toEqual([]);
    filtros = alternarAtajo(alternarAtajo(filtros, "urgentes"), "vencidas");
    expect(hayFiltros(filtros)).toBe(false);
  });
});

describe("folio exacto + Enter", () => {
  it("reconoce «1004» y «#1004», y nada más", () => {
    expect(folioExacto("1004")).toBe(1004);
    expect(folioExacto(" #1004 ")).toBe(1004);
    expect(folioExacto("María")).toBeNull();
    expect(folioExacto("R58T90")).toBeNull();
    expect(folioExacto("0")).toBeNull();
    expect(folioExacto("")).toBeNull();
  });
});

describe("destinos de enlace del dashboard (8.1)", () => {
  it("las rutas son las de la tabla 8.1", () => {
    expect(destinoDeIndicador("cotizacionesPendientes")).toEqual({ ruta: "/ordenes?estado=revision", permiso: "ordenes:ver" });
    expect(destinoDeIndicador("listasParaEntregar").ruta).toBe("/ordenes?estado=terminado&estado=rechazado");
    expect(destinoDeIndicador("fechaVencida").ruta).toBe("/ordenes?vencidas=1");
    expect(destinoDeIndicador("recibidasHoy", { hoy: "2026-12-09" }).ruta).toBe("/ordenes?desde=2026-12-09&hasta=2026-12-09");
    for (const id of ["misAbiertas", "misUrgentes", "porDiagnosticar", "enReparacion", "terminadasEnPeriodo"]) {
      expect(destinoDeIndicador(id)).toEqual({ ruta: "/tecnico", permiso: "ordenes:diagnosticar" });
    }
  });

  it("órdenes abiertas: todas menos las entregadas y devueltas", () => {
    const filtros = leer(busquedaDe(destinoDeIndicador("ordenesAbiertas").ruta));
    expect(filtros.estado).toEqual(ESTADOS_ABIERTOS);
    expect(filtros.estado).not.toContain("entregado");
    expect(filtros.estado).not.toContain("devuelto");
  });

  it("sin enlace o de Dashboard: null", () => {
    for (const id of ["cobradoHoy", "calificacionPromedio", "ingresos", "tiempoPromedio", "otro"]) {
      expect(destinoDeIndicador(id)).toBeNull();
    }
  });

  it("recibidasHoy usa hoy en hora de México si no se le pasa", () => {
    expect(destinoDeIndicador("recibidasHoy").ruta).toMatch(/^\/ordenes\?desde=\d{4}-\d{2}-\d{2}&hasta=\d{4}-\d{2}-\d{2}$/);
  });

  it("cada destino de la lista abre la lista ya filtrada (con datos simulados)", async () => {
    const entorno = crearEntorno();
    await entrar(entorno, "ana");
    const casos = {
      cotizacionesPendientes: (orden) => orden.estado === "revision",
      listasParaEntregar: (orden) => ["terminado", "rechazado"].includes(orden.estado),
      ordenesAbiertas: (orden) => !["entregado", "devuelto"].includes(orden.estado),
      fechaVencida: (orden) => orden.fechaEntregaEstimada < "2026-12-09" && !["entregado", "devuelto"].includes(orden.estado),
    };
    for (const [indicador, cumple] of Object.entries(casos)) {
      const filtros = leer(busquedaDe(DESTINOS_DE_INDICADORES[indicador]({ hoy: "2026-12-09" }).ruta));
      const { orden, pagina, ...soloFiltros } = filtrosParaLaApi(filtros);
      const ordenes = await todasLasOrdenes(entorno.casosDeUso, soloFiltros);
      expect(ordenes.length, indicador).toBeGreaterThan(0);
      expect(ordenes.every(cumple), indicador).toBe(true);
      expect(orden).toBe("-fechaRecepcion");
      expect(pagina).toBe(1);
    }
  });
});

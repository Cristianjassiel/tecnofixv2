// Pruebas de los formatos de presentación (documento del frontend, 5.3).
// Dueño: front-diseno-ui. Cada ejemplo de la tabla 5.3 tiene su prueba.

import { describe, expect, it } from "vitest";

import {
  ETIQUETAS_ACCION_AUDITORIA,
  ETIQUETAS_ESTADO_ORDEN,
  etiquetaActivo,
  etiquetaCategoriaFalla,
  etiquetaEstadoOrden,
  etiquetaTipoEquipo,
  fechaIsoEnMexico,
  formatearCalificacion,
  formatearDias,
  formatearDinero,
  formatearEntero,
  formatearFecha,
  formatearFechaCorta,
  formatearFechaHora,
  formatearFolio,
  formatearIndicador,
  formatearRelativo,
  formatearTamanoArchivo,
  formatearTelefono,
  formatearVariacion,
  opcionesDe,
  SIN_DATO,
} from "./formatos.js";

describe("ejemplos de la tabla 5.3", () => {
  it("dinero: $1,250.00", () => {
    expect(formatearDinero(1250)).toBe("$1,250.00");
    expect(formatearDinero("1250.00")).toBe("$1,250.00");
  });

  it("fecha: 3 de diciembre de 2026", () => {
    expect(formatearFecha("2026-12-03T10:15:00-06:00")).toBe("3 de diciembre de 2026");
  });

  it("fecha corta: 03/12/2026", () => {
    expect(formatearFechaCorta("2026-12-03T10:15:00-06:00")).toBe("03/12/2026");
  });

  it("fecha y hora: 03/12/2026 10:15", () => {
    expect(formatearFechaHora("2026-12-03T10:15:00-06:00")).toBe("03/12/2026 10:15");
  });

  it("relativo: hace 2 horas", () => {
    const ahora = new Date("2026-12-03T12:15:00-06:00");
    expect(formatearRelativo("2026-12-03T10:15:00-06:00", ahora)).toBe("hace 2 horas");
  });

  it("folio: #1004", () => {
    expect(formatearFolio(1004)).toBe("#1004");
  });

  it("teléfono: 418 123 4567", () => {
    expect(formatearTelefono("4181234567")).toBe("418 123 4567");
  });

  it("porcentaje de variación: ▲ +12 %", () => {
    expect(formatearVariacion(12)).toBe("▲ +12 %");
  });

  it("días promedio: 3.4 días", () => {
    expect(formatearDias(3.4)).toBe("3.4 días");
  });
});

describe("zona horaria", () => {
  it("la fecha y hora se muestra en hora de México aunque venga en UTC", () => {
    expect(formatearFechaHora("2026-12-03T16:15:00Z")).toBe("03/12/2026 10:15");
  });

  it("una fecha y hora de madrugada en UTC cae el día anterior en México", () => {
    expect(formatearFechaCorta("2026-12-04T03:00:00Z")).toBe("03/12/2026");
  });

  it("la fecha sola es de calendario: no se corre un día", () => {
    expect(formatearFecha("2026-12-03")).toBe("3 de diciembre de 2026");
    expect(formatearFechaCorta("2026-12-03")).toBe("03/12/2026");
    expect(formatearFechaCorta("2026-01-01")).toBe("01/01/2026");
  });

  it("la fecha de hoy en México sale como AAAA-MM-DD", () => {
    expect(fechaIsoEnMexico(new Date("2026-12-04T03:00:00Z"))).toBe("2026-12-03");
    expect(fechaIsoEnMexico(new Date("2026-12-03T18:00:00Z"))).toBe("2026-12-03");
  });
});

describe("relativo", () => {
  const ahora = new Date("2026-12-10T12:00:00-06:00");

  it("menos de un minuto", () => {
    expect(formatearRelativo("2026-12-10T11:59:30-06:00", ahora)).toBe("hace un momento");
  });

  it("minutos y días", () => {
    expect(formatearRelativo("2026-12-10T11:55:00-06:00", ahora)).toBe("hace 5 minutos");
    expect(formatearRelativo("2026-12-07T12:00:00-06:00", ahora)).toBe("hace 3 días");
  });

  it("a partir de 7 días muestra la fecha corta", () => {
    expect(formatearRelativo("2026-12-01T12:00:00-06:00", ahora)).toBe("01/12/2026");
  });

  it("fechas futuras", () => {
    expect(formatearRelativo("2026-12-12T12:00:00-06:00", ahora)).toBe("dentro de 2 días");
  });
});

describe("otros formatos", () => {
  it("variación negativa y cero", () => {
    expect(formatearVariacion(-5)).toBe("▼ −5 %");
    expect(formatearVariacion(0)).toBe("= 0 %");
    expect(formatearVariacion(12.34)).toBe("▲ +12.3 %");
  });

  it("dinero con miles y centavos", () => {
    expect(formatearDinero(100000)).toBe("$100,000.00");
    expect(formatearDinero("0")).toBe("$0.00");
    expect(formatearDinero("150.5")).toBe("$150.50");
  });

  it("indicadores por unidad", () => {
    expect(formatearIndicador(1250, "ordenes")).toBe("1,250");
    expect(formatearIndicador("8450.00", "mxn")).toBe("$8,450.00");
    expect(formatearIndicador(3.4, "dias")).toBe("3.4 días");
    expect(formatearIndicador(4.6, "estrellas")).toBe("4.6 de 5");
    expect(formatearCalificacion(5)).toBe("5.0 de 5");
    expect(formatearEntero(7)).toBe("7");
  });

  it("teléfono con espacios o guiones y teléfonos incompletos", () => {
    expect(formatearTelefono("418-123-4567")).toBe("418 123 4567");
    expect(formatearTelefono("12345")).toBe("12345");
  });

  it("tamaño de archivo", () => {
    expect(formatearTamanoArchivo(5 * 1024 * 1024)).toBe("5 MB");
    expect(formatearTamanoArchivo(1.5 * 1024 * 1024)).toBe("1.5 MB");
    expect(formatearTamanoArchivo(2048)).toBe("2 KB");
  });

  it("valores vacíos o inválidos", () => {
    for (const formato of [formatearDinero, formatearFecha, formatearFechaCorta, formatearFechaHora, formatearFolio, formatearTelefono, formatearVariacion, formatearDias]) {
      expect(formato(null)).toBe(SIN_DATO);
      expect(formato(undefined)).toBe(SIN_DATO);
      expect(formato("")).toBe(SIN_DATO);
    }
    expect(formatearFecha("no es fecha")).toBe(SIN_DATO);
    expect(formatearDinero("abc")).toBe(SIN_DATO);
  });
});

describe("textos de las listas de valores", () => {
  it("los ocho estados de la orden con las etiquetas de 2.3", () => {
    expect(Object.keys(ETIQUETAS_ESTADO_ORDEN)).toEqual([
      "recibido",
      "diagnostico",
      "revision",
      "arreglando",
      "terminado",
      "entregado",
      "rechazado",
      "devuelto",
    ]);
    expect(etiquetaEstadoOrden("revision")).toBe("Esperando aprobación");
    expect(etiquetaEstadoOrden("terminado")).toBe("Listo para entregar");
  });

  it("textos del contrato", () => {
    expect(etiquetaTipoEquipo("celular")).toBe("Celular");
    expect(etiquetaCategoriaFalla("camara")).toBe("Cámara");
    expect(Object.keys(ETIQUETAS_ACCION_AUDITORIA)).toHaveLength(14);
    expect(etiquetaActivo(false)).toBe("Inactivo");
  });

  it("un valor desconocido se muestra tal cual", () => {
    expect(etiquetaEstadoOrden("otro_estado")).toBe("otro_estado");
  });

  it("opciones para selectores", () => {
    expect(opcionesDe({ celular: "Celular", laptop: "Laptop" })).toEqual([
      { valor: "celular", etiqueta: "Celular" },
      { valor: "laptop", etiqueta: "Laptop" },
    ]);
  });
});

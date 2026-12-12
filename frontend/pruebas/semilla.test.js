// Los datos simulados copian seed_demo: volúmenes, cuentas y casos del guion (técnico 14.1).

import { describe, expect, it } from "vitest";

import { FOLIOS_DEL_GUION, caminoHasta, construirDatosSimulados } from "../src/infrastructure/simulados/semilla.js";
import { TRANSICIONES, enGarantia } from "../src/infrastructure/simulados/flujo.js";
import { fechaEnMexico } from "../src/domain/rules/fechas.js";
import { crearReloj } from "./ayudas.js";

const ahora = crearReloj()();
const datos = construirDatosSimulados(ahora);
const orden = (folio) => datos.ordenes.find((o) => o.folio === folio);
const usuario = (nombre) => datos.usuarios.find((u) => u.usuario === nombre);
const duenio = (o) => {
  const equipo = datos.equipos.find((e) => e.id === o.equipoId);
  return datos.clientes.find((c) => c.id === equipo.clienteId);
};
const diasAtras = (iso) => Math.round((ahora - new Date(iso)) / 86_400_000);

describe("volúmenes", () => {
  it("al menos 25 registros por entidad, como seed_demo", () => {
    expect(datos.usuarios).toHaveLength(13);
    expect(datos.clientes).toHaveLength(26);
    expect(datos.equipos).toHaveLength(36);
    expect(datos.servicios).toHaveLength(17);
    expect(datos.ordenes).toHaveLength(44);
    expect(datos.accesorios.map((a) => a.nombre)).toEqual(["Cargador", "Funda", "Memoria SD", "Chip SIM", "Lápiz óptico"]);
    expect(datos.historial.length).toBeGreaterThanOrEqual(100);
    expect(datos.auditoria).toHaveLength(17);
    expect(datos.ordenes.map((o) => o.folio)).toEqual(Array.from({ length: 44 }, (_, i) => 1001 + i));
  });

  it("las 13 cuentas de demostración con sus roles", () => {
    const porRol = (rol) => datos.usuarios.filter((u) => u.rol === rol).map((u) => u.usuario);
    expect(porRol("administrador")).toEqual(["roberto"]);
    expect(porRol("recepcionista")).toEqual(["ana"]);
    expect(porRol("tecnico")).toEqual(["luis", "jorge"]);
    expect(porRol("cliente")).toEqual([
      "maria", "joseluis", "anakaren", "carlos.mendoza", "fernanda.ruiz",
      "miguel.ortega", "guadalupe.vega", "ricardo.campos", "veronica.salas",
    ]);
    expect(usuario("roberto").correo).toBe("roberto@tecnofix.mx");
    expect(usuario("maria").correo).toBe("maria@example.com");
  });

  it("ningún dato guarda contraseñas", () => {
    expect(JSON.stringify(datos)).not.toContain("demo1234");
  });

  it("los datos son de Dolores Hidalgo y alrededores", () => {
    expect(datos.clientes.every((c) => c.telefono.startsWith("418"))).toBe(true);
    expect(datos.clientes[0].direccion).toBe("Calle Hidalgo 12, Centro");
    expect(datos.clientes[10].correo).toBeNull();
    expect(datos.clientes[9].correo).toBe("juan.ibarra@example.com");
  });

  it("un solo servicio inactivo", () => {
    expect(datos.servicios.filter((s) => !s.activo).map((s) => s.nombre)).toEqual(["Actualización de software de tablet"]);
  });
});

describe("casos del guion (técnico 14.1)", () => {
  it("1001: cotización pendiente de María", () => {
    const o = orden(FOLIOS_DEL_GUION.cotizacionPendienteDeMaria);
    expect(o.estado).toBe("revision");
    expect(duenio(o).usuarioId).toBe(usuario("maria").id);
    expect(o.cotizacion).toMatchObject({ aprobada: null, costoRefaccion: 850, costoManoObra: 400, cargoDiagnostico: 150 });
  });

  it("1002: recibida y asignada a Luis", () => {
    const o = orden(1002);
    expect(o.estado).toBe("recibido");
    expect(o.tecnicoId).toBe(usuario("luis").id);
  });

  it("1003 terminada y 1004 rechazada por José Luis", () => {
    expect(orden(1003).estado).toBe("terminado");
    expect(orden(1004).estado).toBe("rechazado");
    expect(duenio(orden(1004)).usuarioId).toBe(usuario("joseluis").id);
  });

  it("1005 entregada hace 5 días (en garantía) y 1006 hace 45 (vencida)", () => {
    expect(orden(1005).estado).toBe("entregado");
    expect(diasAtras(orden(1005).fechaEntrega)).toBe(5);
    expect(enGarantia(orden(1005), ahora)).toBe(true);
    expect(diasAtras(orden(1006).fechaEntrega)).toBe(45);
    expect(enGarantia(orden(1006), ahora)).toBe(false);
  });

  it("1031 es la orden de garantía de 1030, sin técnico de por medio en el cargo", () => {
    const garantia = datos.ordenes.find((o) => o.ordenOriginal !== null);
    expect(garantia.folio).toBe(1031);
    expect(garantia.ordenOriginal).toBe(1030);
    expect(garantia.estado).toBe("recibido");
  });

  it("hay órdenes sin técnico, urgentes y vencidas para ensayar filtros", () => {
    expect(datos.ordenes.some((o) => o.tecnicoId === null)).toBe(true);
    expect(datos.ordenes.some((o) => o.prioridad === "urgente")).toBe(true);
    const hoy = fechaEnMexico(ahora);
    expect(
      datos.ordenes.some((o) => !["entregado", "devuelto"].includes(o.estado) && o.fechaEntregaEstimada < hoy),
    ).toBe(true);
  });
});

describe("coherencia del historial con la tabla de transiciones", () => {
  it("cada orden tiene un historial que sigue TRANSICIONES y termina en su estado", () => {
    for (const o of datos.ordenes) {
      const eventos = datos.historial.filter((e) => e.folio === o.folio);
      expect(eventos[0].estadoAnterior).toBeNull();
      expect(eventos[0].estadoNuevo).toBe("recibido");
      for (const evento of eventos.slice(1)) {
        expect(TRANSICIONES[`${evento.estadoAnterior}→${evento.estadoNuevo}`]).toBeDefined();
      }
      expect(eventos.at(-1).estadoNuevo).toBe(o.estado);
      const fechas = eventos.map((e) => Date.parse(e.fecha));
      expect([...fechas].sort((a, b) => a - b)).toEqual(fechas);
      expect(Math.max(...fechas)).toBeLessThanOrEqual(ahora.getTime());
    }
  });

  it("costo final, fecha de entrega y método de pago según el estado", () => {
    for (const o of datos.ordenes) {
      const cerrada = o.estado === "entregado" || o.estado === "devuelto";
      expect(o.fechaEntrega !== null).toBe(cerrada);
      expect(o.metodoPago !== null).toBe(cerrada);
      if (o.estado === "devuelto") expect(o.costoFinal).toBe(o.cotizacion ? o.cotizacion.cargoDiagnostico : 0);
      if (["recibido", "diagnostico", "revision", "arreglando", "rechazado"].includes(o.estado)) {
        expect(o.costoFinal).toBeNull();
      }
    }
  });

  it("caminoHasta usa los tres caminos de las fábricas", () => {
    expect(caminoHasta("entregado")).toHaveLength(6);
    expect(caminoHasta("devuelto")).toEqual(["recibido", "diagnostico", "revision", "rechazado", "devuelto"]);
    expect(caminoHasta("devuelto", true)).toEqual(["recibido", "diagnostico", "rechazado", "devuelto"]);
  });
});

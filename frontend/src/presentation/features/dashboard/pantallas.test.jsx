import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BitacoraOrdenes } from "./BitacoraOrdenes.jsx";
import { BitacoraSeguridad } from "./BitacoraSeguridad.jsx";

const { consulta, actualizarAlVolver } = vi.hoisted(() => ({
  consulta: vi.fn(),
  actualizarAlVolver: vi.fn(),
}));

vi.mock("./comun.jsx", async (importOriginal) => {
  const comun = await importOriginal();
  return {
    ...comun,
    useCarga: () => consulta(),
    useActualizarAlVolver: actualizarAlVolver,
  };
});

const sesion = {
  usuario: { rol: "administrador" },
  permisos: ["bitacora:ver", "auditoria:ver"],
};

function mostrar(pantalla) {
  return renderToStaticMarkup(
    <MemoryRouter>{pantalla}</MemoryRouter>,
  );
}

describe("pantallas de bitácora", () => {
  beforeEach(() => {
    consulta.mockReturnValue({
      estado: "listo",
      datos: {
        items: [{
          id: 1,
          fecha: "2026-12-12T18:00:00Z",
          folio: 1201,
          estadoAnterior: "recibido",
          estadoNuevo: "diagnostico",
          usuario: { nombre: "Técnico de prueba" },
          comentario: "Cambio visible después de actualizar",
          accion: "usuario_editado",
          objetoTipo: "cuentas.usuario",
          objetoId: 8,
          ip: "127.0.0.1",
          detalle: { antes: { nombre: "Anterior" }, despues: { nombre: "Nuevo" } },
        }],
        total: 1,
        pagina: 1,
        porPagina: 20,
      },
      error: null,
      cargar: vi.fn(),
    });
    actualizarAlVolver.mockClear();
  });

  it("muestra movimientos y control de actualización en la bitácora de órdenes", () => {
    const html = mostrar(<BitacoraOrdenes casosDeUso={{}} sesion={sesion} />);

    expect(html).toContain("Bitácora de órdenes");
    expect(html).toContain("Cambio visible después de actualizar");
    expect(html).toContain('aria-label="Filtrar bitácora de órdenes"');
    expect(html).toContain("Folio");
    expect(html).toContain("Estado nuevo");
    expect(html).toContain("Desde");
    expect(html).toContain("Hasta");
    expect(html).toContain('aria-label="Actualizar bitácora"');
    expect(html).toContain(">Actualizar</button>");
    expect(actualizarAlVolver).toHaveBeenCalledOnce();
  });

  it("muestra eventos y control de actualización en la bitácora de seguridad", () => {
    const html = mostrar(<BitacoraSeguridad casosDeUso={{}} sesion={sesion} />);

    expect(html).toContain("Bitácora de seguridad");
    expect(html).toContain("Técnico de prueba");
    expect(html).toContain("cuentas.usuario");
    expect(html).toContain('aria-label="Filtrar bitácora de seguridad"');
    expect(html).toContain("Acción");
    expect(html).toContain("Búsqueda");
    expect(html).toContain("Desde");
    expect(html).toContain("Hasta");
    expect(html).toContain('aria-label="Actualizar bitácora"');
    expect(html).toContain(">Actualizar</button>");
    expect(actualizarAlVolver).toHaveBeenCalledOnce();
  });
});

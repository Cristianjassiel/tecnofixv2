// Pruebas de la base del proyecto (capa 1). Dueño: front-arquitecto.
// Comprueban el mismo origen del documento técnico (2.1 y 2.2) y las reglas de
// dependencias que decidió el orquestador.

import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import configuracion from "../vite.config.js";

const paquete = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);

describe("proxy de desarrollo (mismo origen)", () => {
  it("reenvía /api y /media a Django exactamente como la sección 2.2", () => {
    expect(configuracion.server.proxy).toEqual({
      "/api": "http://localhost:8000",
      "/media": "http://localhost:8000",
    });
  });

  it("no cambia el origen: el proxy es una dirección simple, sin changeOrigin", () => {
    for (const destino of Object.values(configuracion.server.proxy)) {
      expect(typeof destino).toBe("string");
    }
  });

  it("usa el puerto 5173 y falla si está ocupado", () => {
    expect(configuracion.server.port).toBe(5173);
    expect(configuracion.server.strictPort).toBe(true);
  });
});

describe("dependencias", () => {
  const aprobadas = [
    "@tailwindcss/vite",
    "@vitejs/plugin-react",
    "chart.js",
    "react",
    "react-chartjs-2",
    "react-dom",
    "react-router",
    "tailwindcss",
    "vite",
    "vitest",
  ];
  const todas = {
    ...paquete.dependencies,
    ...paquete.devDependencies,
  };

  it("solo están las aprobadas", () => {
    expect(Object.keys(todas).sort()).toEqual(aprobadas);
  });

  it("todas tienen versión fija", () => {
    for (const [nombre, version] of Object.entries(todas)) {
      expect(version, nombre).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });

  it("vitest es solo para desarrollo", () => {
    expect(paquete.devDependencies.vitest).toBeDefined();
    expect(paquete.dependencies.vitest).toBeUndefined();
  });

  it("pide el Node mínimo de react-router 8", () => {
    expect(paquete.engines.node).toBe(">=22.22.0");
  });
});

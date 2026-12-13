// Verificación del contraste de los tokens (WCAG 2.2 AA). Dueño: front-diseno-ui.
// Lee los valores reales de tokens.css: si alguien cambia un color, esta prueba avisa.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const css = readFileSync(fileURLToPath(new URL("./tokens.css", import.meta.url)), "utf8");
const global = readFileSync(fileURLToPath(new URL("./global.css", import.meta.url)), "utf8");
const tokens = Object.fromEntries([...css.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));

function luminancia(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a, b) {
  const [x, y] = [luminancia(tokens[a] ?? a), luminancia(tokens[b] ?? b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const ESTADOS = ["recibido", "diagnostico", "revision", "arreglando", "terminado", "entregado", "rechazado", "devuelto"];

describe("tokens de color", () => {
  it("la paleta A (2.1) está sin cambios", () => {
    expect(tokens.primario).toBe("#1d4ed8");
    expect(tokens["borde-fuerte"]).toBe("#64748b");
    expect(tokens.foco).toBe("#3b82f6");
  });

  it.each([
    ["texto-invertido", "primario", 4.5],
    ["texto-invertido", "primario-hover", 4.5],
    ["primario", "primario-suave", 4.5],
    ["texto", "superficie", 4.5],
    ["texto", "fondo", 4.5],
    ["texto-secundario", "superficie", 4.5],
    ["texto-secundario", "fondo", 4.5],
    ["texto-secundario", "neutral-suave", 4.5],
    ["exito", "superficie", 4.5],
    ["advertencia", "superficie", 4.5],
    ["peligro", "superficie", 4.5],
    ["peligro", "fondo", 4.5],
    ["info", "superficie", 4.5],
    ["texto-invertido", "peligro", 4.5],
    ["texto-invertido", "peligro-fuerte", 4.5],
    ["exito-fuerte", "exito-suave", 4.5],
    ["advertencia-fuerte", "advertencia-suave", 4.5],
    ["peligro-fuerte", "peligro-suave", 4.5],
    ["info-fuerte", "info-suave", 4.5],
    ["neutral-fuerte", "neutral-suave", 4.5],
    ["primario", "neutral-suave", 4.5],
    ["borde-fuerte", "superficie", 3],
    ["borde-fuerte", "fondo", 3],
    ["foco", "superficie", 3],
    ["foco", "fondo", 3],
    ["advertencia", "superficie", 3],
  ])("%s sobre %s cumple %s:1", (frente, fondo, minimo) => {
    expect(contraste(frente, fondo)).toBeGreaterThanOrEqual(minimo);
  });

  it.each(ESTADOS)("insignia del estado %s: texto 800 sobre fondo 100 (4.5:1) y barra ≥ 3:1", (estado) => {
    expect(contraste(`estado-${estado}-texto`, `estado-${estado}-fondo`)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(`estado-${estado}-grafica`, "superficie")).toBeGreaterThanOrEqual(3);
  });

  it("las series de las gráficas se distinguen del fondo (≥ 3:1)", () => {
    for (const numero of [1, 2, 3, 4]) {
      expect(contraste(`grafica-${numero}`, "superficie")).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("movimiento (2 y ficha de diseño UI)", () => {
  const animaciones = [...css.matchAll(/--animate-[a-z-]+:\s*[a-z-]+\s+(\d+)ms/g)].map((m) => Number(m[1]));

  it("define animaciones y ninguna supera 400 ms", () => {
    expect(animaciones.length).toBeGreaterThan(0);
    for (const duracion of animaciones) expect(duracion).toBeLessThanOrEqual(400);
  });

  it("solo anima posición y opacidad (translate y opacity)", () => {
    const bloques = [...css.matchAll(/@keyframes\s+[a-z-]+\s*\{([\s\S]*?)\n  \}/g)].map((m) => m[1]);
    expect(bloques.length).toBeGreaterThan(0);
    for (const bloque of bloques) {
      const propiedades = [...bloque.matchAll(/^\s{4}([a-z-]+):/gm)].map((m) => m[1]);
      for (const propiedad of propiedades) expect(["opacity", "translate"]).toContain(propiedad);
    }
  });

  it("con reducir movimiento apaga animaciones y transiciones", () => {
    expect(global).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
    expect(global).toMatch(/animation-duration:\s*0\.01ms\s*!important/);
    expect(global).toMatch(/transition-duration:\s*0\.01ms\s*!important/);
  });
});

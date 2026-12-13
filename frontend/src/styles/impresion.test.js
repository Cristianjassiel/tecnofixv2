// Verificación de los estilos de impresión del ticket (2.7). Dueño: front-diseno-ui.
// Lee impresion.css para que un cambio accidental no rompa el papel.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const css = readFileSync(fileURLToPath(new URL("./impresion.css", import.meta.url)), "utf8");

describe("impresión del ticket (2.7)", () => {
  it("usa hoja tamaño carta con márgenes de 1.5 cm", () => {
    expect(css).toMatch(/@page\s*\{[\s\S]*?size:\s*letter;/);
    expect(css).toMatch(/margin:\s*1\.5cm;/);
  });

  it("imprime en blanco y negro", () => {
    expect(css).toMatch(/--color-tinta/);
    expect(css).toMatch(/--color-papel/);
    expect(css).toMatch(/color:\s*var\(--color-tinta\)\s*!important/);
  });

  it("oculta lo que no va en papel", () => {
    expect(css).toMatch(/\.no-imprimir/);
    expect(css).toMatch(/\bnav\b[\s\S]*?\baside\b[\s\S]*?\bbutton\b/);
    expect(css).toMatch(/\.region-notificaciones/);
  });

  it("deja espacio para la firma del cliente y de quien recibe", () => {
    expect(css).toMatch(/\.ticket-firma\s*\{/);
    expect(css).toMatch(/\.ticket-firma-linea\s*\{[\s\S]*?min-height:\s*2\.5cm/);
    expect(css).toMatch(/\.ticket-firma-etiqueta\s*\{/);
  });
});

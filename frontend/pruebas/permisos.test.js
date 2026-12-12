// La matriz del frontend es copia exacta de la matriz 7.2 del documento técnico
// (y de docs/backend/permisos.md cuando exista; decisión A1).

import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { MATRIZ_DE_PERMISOS, permisosDelRol, puede } from "../src/domain/auth/permisos.js";

const ROLES_POR_COLUMNA = ["cliente", "recepcionista", "tecnico", "administrador"];

/** Lee una tabla «| `permiso` | C | R | T | A | ... |» de un documento Markdown. */
function leerMatriz(texto) {
  const matriz = {};
  for (const linea of texto.split(/\r?\n/)) {
    const coincidencia = /^\|\s*`([a-z]+:[a-z]+)`\s*\|(.*)$/.exec(linea);
    if (!coincidencia) continue;
    const columnas = coincidencia[2].split("|").slice(0, 4);
    matriz[coincidencia[1]] = ROLES_POR_COLUMNA.filter((_, indice) => columnas[indice]?.includes("✔"));
  }
  return matriz;
}

describe("matriz de permisos", () => {
  it("es idéntica a la matriz 7.2 del documento técnico", () => {
    const texto = readFileSync(new URL("../../docs/backend/documento-tecnico.md", import.meta.url), "utf8");
    const seccion = texto.slice(texto.indexOf("### 7.2"), texto.indexOf("### 7.3"));
    const delBackend = leerMatriz(seccion);
    expect(Object.keys(delBackend)).toHaveLength(31);
    expect(MATRIZ_DE_PERMISOS).toEqual(delBackend);
  });

  const rutaPermisos = new URL("../../docs/backend/permisos.md", import.meta.url);
  it.runIf(existsSync(rutaPermisos))("es idéntica a docs/backend/permisos.md", () => {
    const delBackend = leerMatriz(readFileSync(rutaPermisos, "utf8"));
    expect(MATRIZ_DE_PERMISOS).toEqual(delBackend);
  });

  it("el administrador tiene todo menos aprobar y calificar", () => {
    const faltan = Object.keys(MATRIZ_DE_PERMISOS).filter((p) => !puede("administrador", p));
    expect(faltan).toEqual(["ordenes:aprobar", "ordenes:calificar"]);
  });

  it("puede acepta un rol o la lista de permisos de la sesión", () => {
    expect(puede("cliente", "ordenes:aprobar")).toBe(true);
    expect(puede(permisosDelRol("tecnico"), "ordenes:crear")).toBe(false);
    expect(puede(null, "ordenes:ver")).toBe(false);
    expect(permisosDelRol("desconocido")).toEqual([]);
  });
});

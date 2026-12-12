// La matriz del frontend es copia exacta de la matriz 7.2 del documento técnico
// (y de docs/backend/permisos.md cuando exista; decisión A1).

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { MATRIZ_DE_PERMISOS, permisosDelRol, puede } from "../src/domain/auth/permisos.js";

const ROLES_POR_COLUMNA = ["cliente", "recepcionista", "tecnico", "administrador"];

/**
 * Lee una tabla «| `permiso` | C | R | T | A | ... |» de un documento Markdown.
 * Solo lee hasta antes de la sección «## Notas» (si existe): la tabla de notas
 * de docs/backend/permisos.md repite las claves de los permisos y, si se leyera,
 * pisaría las filas de la matriz con listas vacías. Si no hay «## Notas», lee
 * todo el texto.
 */
export function leerMatriz(texto) {
  const inicioDeNotas = texto.search(/^## Notas/m);
  const matrizSola = inicioDeNotas === -1 ? texto : texto.slice(0, inicioDeNotas);
  const matriz = {};
  for (const linea of matrizSola.split(/\r?\n/)) {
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

  // docs/backend/permisos.md ya existe en main: la prueba siempre corre (nunca se omite).
  it("es idéntica a docs/backend/permisos.md", () => {
    const texto = readFileSync(new URL("../../docs/backend/permisos.md", import.meta.url), "utf8");
    const delBackend = leerMatriz(texto);
    expect(Object.keys(delBackend)).toHaveLength(31);
    // Ninguna fila quedó pisada con una lista vacía por la tabla de notas.
    expect(Object.entries(delBackend).filter(([, roles]) => roles.length === 0)).toEqual([]);
    expect(MATRIZ_DE_PERMISOS).toEqual(delBackend);
  });

  it("leerMatriz corta en «## Notas» y lee todo si no existe", () => {
    const tabla = "| `ordenes:ver` | ✔ | ✔ | ✔ | ✔ |\n| `bitacora:ver` | | | | ✔ |";
    const notas = "\n## Notas de la matriz (7.2)\n\n| `ordenes:ver` | El cliente solo ve las suyas |";
    const esperado = { "ordenes:ver": ["cliente", "recepcionista", "tecnico", "administrador"], "bitacora:ver": ["administrador"] };
    expect(leerMatriz(tabla + notas)).toEqual(esperado);
    // Sin «## Notas» no se pierde nada (indexOf -1 habría cortado el último carácter).
    expect(leerMatriz(tabla)).toEqual(esperado);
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

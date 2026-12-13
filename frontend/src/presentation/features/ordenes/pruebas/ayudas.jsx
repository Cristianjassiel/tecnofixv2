// Ayudas de las pruebas del flujo de órdenes. Dueño: front-flujo-ordenes.
// Las pantallas se dibujan con renderToStaticMarkup (entorno «node», sin
// navegador), dentro de un MemoryRouter y del proveedor de casos de uso.

import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";

import { ProveedorDeCasosDeUso } from "../../../../composicion/ProveedorDeCasosDeUso.jsx";
import { ProveedorDeSesionDePrueba } from "../../autenticacion/sesion/ProveedorDeSesion.jsx";

import { entrar as entrarConCasos } from "../../../../../pruebas/ayudas.js";

export { capturar, crearEntorno, crearReloj } from "../../../../../pruebas/ayudas.js";

/**
 * Inicia sesión con una cuenta de demostración. Adelanta el reloj un minuto
 * antes, para no chocar con el límite de inicios de sesión por minuto de los
 * datos simulados (igual que la API).
 * @param {ReturnType<typeof import("../../../../../pruebas/ayudas.js").crearEntorno>} entorno
 */
export async function entrar(entorno, cuenta) {
  entorno.reloj.adelantar(61_000);
  return entrarConCasos(entorno.casosDeUso, cuenta);
}

/** Las 13 cuentas de demostración (las mismas del backend). */
export const CUENTAS_DE_DEMOSTRACION = Object.freeze([
  "roberto",
  "ana",
  "luis",
  "jorge",
  "maria",
  "joseluis",
  "anakaren",
  "carlos.mendoza",
  "fernanda.ruiz",
  "miguel.ortega",
  "guadalupe.vega",
  "ricardo.campos",
  "veronica.salas",
]);

/** Hoy del reloj de las pruebas (9 de diciembre de 2026 en México). */
export const HOY_DE_PRUEBA = "2026-12-09";

/**
 * Dibuja un elemento como HTML.
 * @param {import("react").ReactElement} elemento
 * La sesión es la de prueba de front-autenticacion; por defecto, recepcionista.
 * @param {{casosDeUso?: Object, ruta?: string, patron?: string, rol?: string}} [opciones]
 */
export function renderizar(elemento, { casosDeUso = {}, ruta = "/", patron, rol = "recepcionista" } = {}) {
  const contenido = patron ? (
    <Routes>
      <Route path={patron} element={elemento} />
    </Routes>
  ) : (
    elemento
  );
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[ruta]}>
      <ProveedorDeCasosDeUso casosDeUso={casosDeUso}>
        <ProveedorDeSesionDePrueba rol={rol}>{contenido}</ProveedorDeSesionDePrueba>
      </ProveedorDeCasosDeUso>
    </MemoryRouter>,
  );
}

/** Acciones de los botones dibujados (atributo data-accion). */
export function accionesDibujadas(html) {
  return [...html.matchAll(/data-accion="([^"]+)"/g)].map((coincidencia) => coincidencia[1]);
}

/** Texto visible del HTML, sin etiquetas, para buscar frases. */
export function textoDe(html) {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/** Todas las órdenes que ve el usuario con sesión (recorre las páginas). */
export async function todasLasOrdenes(casosDeUso, filtros = {}) {
  const primera = await casosDeUso.ordenes.listarOrdenes({ ...filtros, porPagina: 100 });
  const items = [...primera.items];
  let pagina = 1;
  while (items.length < primera.total) {
    pagina += 1;
    const siguiente = await casosDeUso.ordenes.listarOrdenes({ ...filtros, porPagina: 100, pagina });
    items.push(...siguiente.items);
  }
  return items;
}

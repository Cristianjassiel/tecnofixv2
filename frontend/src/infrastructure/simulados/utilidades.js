// Utilidades de los datos simulados: listados (paginación, orden, búsqueda y
// filtros del técnico 5.3 y contratos.md 1) y lectura de parámetros.
// Dueño: front-arquitecto.

import { CODIGOS_ERROR, crearErrorApi, errorDeValidacion } from "../../domain/entidades/errores.js";
import { esFechaValida } from "../../domain/rules/fechas.js";

export const POR_PAGINA_POR_DEFECTO = 20;
export const POR_PAGINA_MAXIMO = 100;
export const MAXIMO_Q = 100;

export function clonar(valor) {
  return valor === undefined ? undefined : structuredClone(valor);
}

export function redondear(valor) {
  return Math.round(valor * 100) / 100;
}

/** Nombre completo de un usuario simulado. */
export function nombreCompletoDe(usuario) {
  return `${usuario.nombre} ${usuario.apellidos}`.trim();
}

function enteroPositivo(valor) {
  if (typeof valor === "number") return Number.isInteger(valor) && valor > 0 ? valor : null;
  if (typeof valor === "string" && /^\d+$/.test(valor.trim())) {
    const numero = Number(valor);
    return numero > 0 ? numero : null;
  }
  return null;
}

/** Pagina una lista como PaginacionTecnoFix. Página inexistente: 404. */
export function paginar(items, { pagina, porPagina } = {}) {
  let tamano = enteroPositivo(porPagina) ?? POR_PAGINA_POR_DEFECTO;
  if (tamano > POR_PAGINA_MAXIMO) tamano = POR_PAGINA_MAXIMO;
  const numero = pagina === undefined || pagina === null || pagina === "" ? 1 : enteroPositivo(pagina);
  const paginas = Math.max(1, Math.ceil(items.length / tamano));
  if (numero === null || numero > paginas) {
    throw crearErrorApi(CODIGOS_ERROR.NO_ENCONTRADO);
  }
  return {
    items: items.slice((numero - 1) * tamano, numero * tamano),
    total: items.length,
    pagina: numero,
    porPagina: tamano,
  };
}

function comparar(a, b) {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  if (typeof a === "string" && typeof b === "string") {
    return a.localeCompare(b, "es", { sensitivity: "base" });
  }
  return a < b ? -1 : 1;
}

/**
 * Ordena con el parámetro «orden» (campo en camelCase; «-» = descendente).
 * @param {Object[]} items
 * @param {string|undefined} orden
 * @param {Record<string, (item: Object) => unknown>} campos  Campos permitidos.
 * @param {string} porDefecto
 * @param {Array<(item: Object) => unknown>} [desempates]  Antes del id (ascendentes).
 */
export function ordenar(items, orden, campos, porDefecto, desempates = []) {
  const valor = orden === undefined || orden === null || orden === "" ? porDefecto : orden;
  const descendente = valor.startsWith("-");
  const nombre = descendente ? valor.slice(1) : valor;
  const leer = campos[nombre];
  if (!leer) {
    throw errorDeValidacion({ orden: "Elige un orden válido." });
  }
  // Desempate por id (o folio) en la dirección del primer criterio, como la API
  // (técnico 5.3, defecto QA-08).
  const desempate = (item) => item.id ?? item.folio;
  const signo = descendente ? -1 : 1;
  return [...items].sort((a, b) => {
    const primero = comparar(leer(a), leer(b));
    if (primero !== 0) return signo * primero;
    for (const otro of desempates) {
      const resultado = comparar(otro(a), otro(b));
      if (resultado !== 0) return resultado;
    }
    return signo * comparar(desempate(a), desempate(b));
  });
}

/**
 * Búsqueda libre «q»: sin distinguir mayúsculas, en los textos dados. Los
 * acentos sí cuentan, como FiltroBusqueda del backend (icontains; contratos.md
 * 3.3): «maria» no encuentra «María».
 */
export function coincide(q, textos) {
  const buscado = String(q).toLowerCase();
  return textos.some((texto) => String(texto ?? "").toLowerCase().includes(buscado));
}

export function normalizarTexto(texto) {
  return String(texto)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

/** Lee «q». Vacío: null. Más de 100 caracteres: 400. */
export function leerQ(filtros) {
  const q = typeof filtros.q === "string" ? filtros.q.trim() : "";
  if (q.length > MAXIMO_Q) {
    throw errorDeValidacion({ q: `Escribe como máximo ${MAXIMO_Q} caracteres.` });
  }
  return q === "" ? null : q;
}

/** Lee un filtro entero (id, folio). Vacío: null. Inválido: 400. */
export function leerEntero(filtros, campo) {
  const valor = filtros[campo];
  if (valor === undefined || valor === null || valor === "") return null;
  const numero = enteroPositivo(valor);
  if (numero === null) throw errorDeValidacion({ [campo]: "Escribe un número entero." });
  return numero;
}

/** Lee un filtro de fecha «AAAA-MM-DD». Vacío: null. Inválido: 400. */
export function leerFecha(filtros, campo) {
  const valor = filtros[campo];
  if (valor === undefined || valor === null || valor === "") return null;
  if (!esFechaValida(valor)) throw errorDeValidacion({ [campo]: "Escribe una fecha válida." });
  return valor;
}

/** Lee un filtro de opción. Vacío: null. Fuera de la lista: 400. */
export function leerOpcion(filtros, campo, opciones) {
  const valor = filtros[campo];
  if (valor === undefined || valor === null || valor === "") return null;
  if (!opciones.includes(valor)) throw errorDeValidacion({ [campo]: "Elige una opción válida." });
  return valor;
}

/** Lee un filtro de varias opciones (estado=a&estado=b). */
export function leerOpciones(filtros, campo, opciones) {
  const valor = filtros[campo];
  if (valor === undefined || valor === null || valor === "") return [];
  const lista = Array.isArray(valor) ? valor : [valor];
  if (lista.some((elemento) => !opciones.includes(elemento))) {
    throw errorDeValidacion({ [campo]: "Elige una opción válida." });
  }
  return lista;
}

/** Lee un filtro booleano («true»/«false» o true/false). Vacío: null. */
export function leerBooleano(filtros, campo) {
  const valor = filtros[campo];
  if (valor === undefined || valor === null || valor === "") return null;
  if (valor === true || valor === "true" || valor === "1") return true;
  if (valor === false || valor === "false" || valor === "0") return false;
  throw errorDeValidacion({ [campo]: "Elige una opción válida." });
}

/** Lee el id de una ruta ({id} o {folio}). Inválido: 404, como la API. */
export function leerIdDeRuta(valor) {
  const numero = enteroPositivo(typeof valor === "number" ? valor : String(valor ?? ""));
  if (numero === null) throw crearErrorApi(CODIGOS_ERROR.NO_ENCONTRADO);
  return numero;
}

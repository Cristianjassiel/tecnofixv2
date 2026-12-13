// Contrato de la ruta de regreso. Dueño: front-autenticacion.
//
// Cuando alguien sin sesión abre una ruta protegida (o su sesión vence), el
// guard lo manda a P1 con la ruta pedida en el parámetro «regreso»:
//
//   /ordenes/TF-2026-0012?pestana=historial  →  /login?regreso=%2Fordenes%2FTF-2026-0012%3Fpestana%3Dhistorial
//
// Al iniciar sesión, P1 navega a esa ruta. Sin «regreso» (o si no es segura),
// navega a «/», y Navegación redirige según el rol (frontend 3.1).
//
// Se usa un parámetro de la dirección, no el almacenamiento del navegador:
// sobrevive a recargar /login y no guarda nada de la sesión.
//
// Solo se aceptan rutas internas: empiezan con «/», no con «//» ni «/\» (que el
// navegador trata como otro sitio), sin esquema y sin caracteres de control. Las
// rutas públicas de acceso (/login, /recuperar...) no sirven de regreso.

export const RUTA_INICIAR_SESION = "/login";
export const RUTA_INICIO = "/";
export const PARAMETRO_REGRESO = "regreso";

/** Rutas a las que no tiene sentido regresar después de iniciar sesión. */
const RUTAS_DE_ACCESO = [RUTA_INICIAR_SESION, "/recuperar"];

function rutaSinConsulta(ruta) {
  return ruta.split(/[?#]/)[0];
}

/** ¿Es una ruta interna a la que se puede regresar? */
export function esRutaDeRegresoSegura(ruta) {
  if (typeof ruta !== "string" || ruta.length === 0 || ruta.length > 2000) return false;
  if (!ruta.startsWith("/") || ruta.startsWith("//") || ruta.startsWith("/\\")) return false;
  // Caracteres de control (incluidos tabulador y saltos de línea, que el
  // navegador quita y podrían formar «//»).
  for (const caracter of ruta) {
    const codigo = caracter.codePointAt(0);
    if (codigo < 32 || codigo === 127) return false;
  }
  if (ruta.includes("\\")) return false;
  const camino = rutaSinConsulta(ruta);
  return !RUTAS_DE_ACCESO.some((acceso) => camino === acceso || camino.startsWith(`${acceso}/`));
}

/**
 * Ruta completa de una ubicación del router (pathname + search + hash).
 * @param {{pathname: string, search?: string, hash?: string}} ubicacion
 */
export function rutaDeUbicacion(ubicacion) {
  return `${ubicacion.pathname}${ubicacion.search ?? ""}${ubicacion.hash ?? ""}`;
}

/**
 * Dirección de P1 con la ruta de regreso.
 * @param {string} [regreso]  Ruta pedida. Si no es segura, se omite.
 */
export function rutaDeLoginCon(regreso) {
  if (!esRutaDeRegresoSegura(regreso) || regreso === RUTA_INICIO) return RUTA_INICIAR_SESION;
  return `${RUTA_INICIAR_SESION}?${new URLSearchParams({ [PARAMETRO_REGRESO]: regreso })}`;
}

/**
 * Lee la ruta de regreso del «search» de P1 (por ejemplo, location.search).
 * Devuelve null si no hay o no es segura.
 */
export function leerRutaDeRegreso(search) {
  const valor = new URLSearchParams(search ?? "").get(PARAMETRO_REGRESO);
  return esRutaDeRegresoSegura(valor) ? valor : null;
}

/** A dónde va P1 al iniciar sesión: la ruta de regreso o «/» (inicio por rol). */
export function destinoTrasIniciarSesion(search) {
  return leerRutaDeRegreso(search) ?? RUTA_INICIO;
}

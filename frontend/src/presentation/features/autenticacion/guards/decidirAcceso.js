// Decisión de los guards, sin React. Dueño: front-autenticacion.
//
// El guard es una comodidad del frontend: la seguridad real es del backend, que
// revisa permisos por rol y por objeto en cada endpoint (AGENTS.md).
//
// Decide con lo que manda la API en la sesión (Sesion.permisos). La matriz del
// arquitecto (domain/auth/permisos.js) es la misma tabla; la sesión manda.

import { ESTADOS_SESION, MOTIVOS_SIN_SESION } from "../sesion/almacenDeSesion.js";
import { RUTA_INICIAR_SESION, rutaDeLoginCon, rutaDeUbicacion } from "../sesion/rutaDeRegreso.js";

export const DECISIONES = Object.freeze({
  /** La API no ha respondido: no se muestra nada todavía. */
  esperar: "esperar",
  /** Sin sesión: ir a P1. */
  iniciarSesion: "iniciarSesion",
  /** Con sesión pero sin el permiso: Navegación muestra E1. */
  sinPermiso: "sinPermiso",
  /** La consulta de la sesión falló (sin conexión, 500). */
  error: "error",
  /** Puede pasar. */
  permitir: "permitir",
});

/** Normaliza «permiso» a una lista: string, lista o nada. */
function listaDePermisos(permiso) {
  if (!permiso) return [];
  return Array.isArray(permiso) ? permiso : [permiso];
}

/**
 * ¿Qué hace el guard?
 * @param {{estado: string, permisos?: string[]}} sesion  Lo que da useSesion().
 * @param {string|string[]} [permiso]  Permiso(s) que pide la ruta; todos son necesarios.
 */
export function decidirAcceso(sesion, permiso) {
  switch (sesion.estado) {
    case ESTADOS_SESION.cargando:
      return DECISIONES.esperar;
    case ESTADOS_SESION.error:
      return DECISIONES.error;
    case ESTADOS_SESION.conSesion: {
      const permisos = sesion.permisos ?? [];
      return listaDePermisos(permiso).every((p) => permisos.includes(p))
        ? DECISIONES.permitir
        : DECISIONES.sinPermiso;
    }
    default:
      return DECISIONES.iniciarSesion;
  }
}

/**
 * A dónde manda el guard de sesión cuando no hay sesión.
 * - Si la persona cerró sesión: a /login, sin ruta de regreso.
 * - Si no había sesión o venció: a /login conservando la ruta pedida.
 * @param {{pathname: string, search?: string, hash?: string}} ubicacion
 * @param {string|null} motivo  useSesion().motivo
 */
export function destinoSinSesion(ubicacion, motivo) {
  if (motivo === MOTIVOS_SIN_SESION.cierre) return RUTA_INICIAR_SESION;
  return rutaDeLoginCon(rutaDeUbicacion(ubicacion));
}

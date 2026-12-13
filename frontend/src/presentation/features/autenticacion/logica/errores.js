// Cómo se muestran los errores de la API en P1, P2 y P4. Dueño: front-autenticacion.
//
// Reglas (frontend 6.1 a 6.3; técnico 5.4 y 8.2 a 8.4):
// - 401 en el login: siempre «Usuario o contraseña incorrectos.», sin decir qué
//   falló. Lo mismo para una cuenta sin rol (mismo 401) y para una que no existe.
// - 429: «Demasiados intentos. Intenta de nuevo en {minutos} min.», con los
//   minutos calculados de reintentarEn (segundos), y el envío deshabilitado
//   hasta que termine la espera.
// - 400: un mensaje por campo en el campo; errores.general arriba.
// - Lo demás (sin conexión, CSRF, 500): el mensaje de la API, arriba.

import { CODIGOS_ERROR, MENSAJES_ERROR, esErrorApi } from "../../../../domain/entidades/errores.js";
import { MENSAJES_INICIAR_SESION } from "../../../../domain/rules/formularios.js";

/** Separa los errores por campo de los que no son de un campo. */
function separarErrores(errores = {}, camposDelFormulario = []) {
  const deCampos = {};
  const otros = [];
  for (const [campo, mensaje] of Object.entries(errores)) {
    if (!mensaje) continue;
    if (camposDelFormulario.includes(campo)) deCampos[campo] = mensaje;
    else otros.push(mensaje);
  }
  return { deCampos, otros };
}

/** Segundos que faltan para un instante (milisegundos). Nunca negativo. */
export function segundosRestantes(hastaMs, ahoraMs) {
  if (!hastaMs) return 0;
  return Math.max(0, Math.ceil((hastaMs - ahoraMs) / 1000));
}

/** Mensaje de 6.1 para el bloqueo, con los minutos que faltan. */
export function mensajeDeBloqueo(segundos) {
  return MENSAJES_INICIAR_SESION.bloqueo(segundos);
}

/**
 * Error del inicio de sesión → lo que muestra P1.
 * @param {unknown} error
 * @param {number} ahoraMs  Reloj actual (Date.now()).
 * @returns {{errores: Object, errorGeneral: string|null, bloqueadoHasta: number|null, limpiarContrasena: boolean}}
 */
export function interpretarErrorDeInicioDeSesion(error, ahoraMs) {
  const resultado = { errores: {}, errorGeneral: null, bloqueadoHasta: null, limpiarContrasena: false };
  if (!esErrorApi(error)) {
    resultado.errorGeneral = MENSAJES_ERROR.DESCONOCIDO;
    return resultado;
  }
  switch (error.codigo) {
    case CODIGOS_ERROR.CREDENCIALES_INVALIDAS:
      resultado.errorGeneral = MENSAJES_INICIAR_SESION.credencialesInvalidas;
      resultado.limpiarContrasena = true;
      return resultado;
    case CODIGOS_ERROR.DEMASIADAS_SOLICITUDES: {
      // Si la API no manda la espera (no debería), se bloquea un minuto.
      const segundos = Number.isFinite(error.reintentarEn) && error.reintentarEn > 0 ? error.reintentarEn : 60;
      resultado.bloqueadoHasta = ahoraMs + segundos * 1000;
      resultado.limpiarContrasena = true;
      return resultado;
    }
    case CODIGOS_ERROR.VALIDACION: {
      const { deCampos, otros } = separarErrores(error.errores, ["usuario", "contrasena"]);
      resultado.errores = deCampos;
      resultado.errorGeneral = otros[0] ?? (Object.keys(deCampos).length ? null : error.mensaje);
      return resultado;
    }
    default:
      resultado.errorGeneral = error.mensaje;
      return resultado;
  }
}

/**
 * Error de pedir el correo (P2) → lo que muestra la pantalla.
 * La API responde 204 exista o no el correo; solo falla por formato (400),
 * por el límite de 5 por hora (429) o por conexión.
 */
export function interpretarErrorDeRecuperacion(error) {
  if (!esErrorApi(error)) return { errores: {}, errorGeneral: MENSAJES_ERROR.DESCONOCIDO };
  if (error.codigo === CODIGOS_ERROR.VALIDACION) {
    const { deCampos, otros } = separarErrores(error.errores, ["correo"]);
    return { errores: deCampos, errorGeneral: otros[0] ?? (Object.keys(deCampos).length ? null : error.mensaje) };
  }
  return { errores: {}, errorGeneral: error.mensaje };
}

/**
 * Error de la nueva contraseña (P4) → lo que muestra la pantalla.
 * - errores.token o errores.uid: el enlace no sirve (inválido, usado o vencido).
 *   Se explica y se ofrece pedir otro.
 * - errores.contrasena y errores.confirmarContrasena (validadores de Django,
 *   regla cruzada): en su campo.
 * @returns {{errores: Object, errorGeneral: string|null, enlaceInvalido: string|null}}
 */
export function interpretarErrorDeNuevaContrasena(error) {
  if (!esErrorApi(error)) return { errores: {}, errorGeneral: MENSAJES_ERROR.DESCONOCIDO, enlaceInvalido: null };
  if (error.codigo !== CODIGOS_ERROR.VALIDACION) {
    return { errores: {}, errorGeneral: error.mensaje, enlaceInvalido: null };
  }
  const { token, uid, ...resto } = error.errores ?? {};
  const { deCampos, otros } = separarErrores(resto, ["contrasena", "confirmarContrasena"]);
  const enlaceInvalido = token || uid ? token || MENSAJE_ENLACE_INVALIDO : null;
  const sinDetalle = !enlaceInvalido && Object.keys(deCampos).length === 0;
  return {
    errores: deCampos,
    errorGeneral: otros[0] ?? (sinDetalle ? error.mensaje : null),
    enlaceInvalido,
  };
}

/** Si la API no da el texto, se usa este (mismo sentido que el de services.py). */
export const MENSAJE_ENLACE_INVALIDO =
  "El enlace para recuperar la contraseña no es válido o ya se usó. Pide uno nuevo.";

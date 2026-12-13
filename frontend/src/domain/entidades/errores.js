// Errores del dominio. Dueño: front-arquitecto.
//
// Todo error que llega a una pantalla es un ErrorApi con la forma única de la
// API (técnico 5.4 y contratos.md 2): mensaje, codigo y errores por campo.
// Lo lanzan igual el cliente HTTP y los datos simulados, para que las
// pantallas no sepan de dónde vino.

/** Códigos de CodigoEnum del contrato, más SIN_CONEXION (solo del frontend). */
export const CODIGOS_ERROR = Object.freeze({
  VALIDACION: "VALIDACION",
  CREDENCIALES_INVALIDAS: "CREDENCIALES_INVALIDAS",
  SESION_EXPIRADA: "SESION_EXPIRADA",
  SIN_PERMISO: "SIN_PERMISO",
  TOKEN_SEGURIDAD_INVALIDO: "TOKEN_SEGURIDAD_INVALIDO",
  NO_ENCONTRADO: "NO_ENCONTRADO",
  CONFLICTO: "CONFLICTO",
  DEMASIADAS_SOLICITUDES: "DEMASIADAS_SOLICITUDES",
  DESCONOCIDO: "DESCONOCIDO",
  // Propio del frontend (decidió Joseph, duda A13): la API no respondió o no se
  // pudo conectar. La API nunca lo manda. Lleva estadoHttp 0. Pantalla E4.
  SIN_CONEXION: "SIN_CONEXION",
});

/** Mensajes fijos de contratos.md (tabla de la sección 2). */
export const MENSAJES_ERROR = Object.freeze({
  VALIDACION: "Revisa los campos marcados.",
  CREDENCIALES_INVALIDAS: "Usuario o contraseña incorrectos.",
  SESION_EXPIRADA: "Tu sesión terminó. Inicia sesión de nuevo.",
  SIN_PERMISO: "No tienes permiso para realizar esta acción.",
  TOKEN_SEGURIDAD_INVALIDO: "Tu sesión de seguridad caducó. Recarga la página.",
  NO_ENCONTRADO: "No encontramos lo que buscas.",
  CONFLICTO: "La operación no se puede realizar.",
  DEMASIADAS_SOLICITUDES: "Demasiados intentos. Espera un momento e intenta de nuevo.",
  DESCONOCIDO: "Ocurrió un error inesperado. Intenta de nuevo más tarde.",
  SIN_CONEXION:
    "No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo.",
});

/** Código HTTP de cada código de error. */
export const ESTADO_HTTP_POR_CODIGO = Object.freeze({
  VALIDACION: 400,
  CREDENCIALES_INVALIDAS: 401,
  SESION_EXPIRADA: 401,
  SIN_PERMISO: 403,
  TOKEN_SEGURIDAD_INVALIDO: 403,
  NO_ENCONTRADO: 404,
  CONFLICTO: 409,
  DEMASIADAS_SOLICITUDES: 429,
  DESCONOCIDO: 500,
  SIN_CONEXION: 0,
});

/**
 * Error con la forma de la API.
 * - mensaje: apto para mostrarse al usuario.
 * - codigo: uno de CODIGOS_ERROR.
 * - errores: un mensaje por campo (solo en 400; si no, objeto vacío). Lo que no
 *   es de un campo va en errores.general.
 * - reintentarEn: segundos que faltan (solo en 429); null en los demás.
 * - estadoHttp: código HTTP (0 en SIN_CONEXION).
 */
export class ErrorApi extends Error {
  constructor({ mensaje, codigo, errores = {}, reintentarEn = null, estadoHttp } = {}) {
    const codigoFinal = codigo in CODIGOS_ERROR ? codigo : CODIGOS_ERROR.DESCONOCIDO;
    super(mensaje || MENSAJES_ERROR[codigoFinal]);
    this.name = "ErrorApi";
    this.mensaje = this.message;
    this.codigo = codigoFinal;
    this.errores = errores ?? {};
    this.reintentarEn = reintentarEn ?? null;
    this.estadoHttp = estadoHttp ?? ESTADO_HTTP_POR_CODIGO[codigoFinal];
  }

  /** Forma JSON de la API (sin estadoHttp). */
  aJson() {
    const json = { mensaje: this.mensaje, codigo: this.codigo };
    if (this.estadoHttp === 400) json.errores = this.errores;
    if (this.reintentarEn !== null) json.reintentarEn = this.reintentarEn;
    return json;
  }
}

/** Crea un ErrorApi con el mensaje fijo del código, salvo que se dé otro. */
export function crearErrorApi(codigo, mensaje, extra = {}) {
  return new ErrorApi({ codigo, mensaje: mensaje ?? MENSAJES_ERROR[codigo], ...extra });
}

/** Error 400 con errores por campo. */
export function errorDeValidacion(errores) {
  return new ErrorApi({
    codigo: CODIGOS_ERROR.VALIDACION,
    mensaje: MENSAJES_ERROR.VALIDACION,
    errores,
  });
}

export function esErrorApi(valor) {
  return valor instanceof ErrorApi;
}

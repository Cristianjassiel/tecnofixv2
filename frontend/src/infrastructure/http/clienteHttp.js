// Cliente HTTP único para la API real. Dueño: front-arquitecto.
// Lo usan solo los adaptadores de src/infrastructure/api/ (front-integrador-api).
// Ninguna pantalla ni caso de uso hace peticiones por su cuenta.
//
// Reglas (técnico 2.2, 5 y 8.2; contratos.md 1 y 2):
// - Mismo origen: rutas relativas «/api/...» que el proxy de Vite (desarrollo) o
//   Nginx (producción) mandan a Django. Sin CORS y sin credenciales cruzadas:
//   credentials "same-origin", nunca "include".
// - Rutas siempre con barra final.
// - La sesión es la cookie httpOnly de Django: aquí no se lee ni se guarda.
// - CSRF: antes de la primera escritura pide GET /api/auth/csrf/; en cada
//   escritura lee la cookie «csrftoken» en ese momento (Django la cambia al
//   iniciar sesión) y la manda en X-CSRFToken. Si la escritura falla con
//   TOKEN_SEGURIDAD_INVALIDO, pide la cookie de nuevo y reintenta una sola vez.
//   Un 403 SIN_PERMISO nunca se reintenta.
// - Todo error sale como ErrorApi con la forma de la API. Sin respuesta, o un
//   502/503/504 sin el formato de la API: SIN_CONEXION (estadoHttp 0).

import { CODIGOS_ERROR, ErrorApi, crearErrorApi } from "../../domain/entidades/errores.js";

export const RUTA_CSRF = "/api/auth/csrf/";
export const NOMBRE_COOKIE_CSRF = "csrftoken";
export const CABECERA_CSRF = "X-CSRFToken";

const METODOS_DE_ESCRITURA = ["POST", "PUT", "PATCH", "DELETE"];
const ESTADOS_SIN_CONEXION = [502, 503, 504];

/** Lee una cookie de document.cookie en este momento. */
export function leerCookie(nombre, documento = globalThis.document) {
  const texto = documento?.cookie ?? "";
  for (const parte of texto.split(";")) {
    const [clave, ...resto] = parte.trim().split("=");
    if (clave === nombre) return decodeURIComponent(resto.join("="));
  }
  return null;
}

/** Agrega la barra final si falta y revisa que la ruta sea de la API. */
export function normalizarRuta(ruta) {
  if (typeof ruta !== "string" || !ruta.startsWith("/")) {
    throw new Error(`La ruta debe ser relativa al mismo origen y empezar con «/»: ${ruta}`);
  }
  return ruta.endsWith("/") ? ruta : `${ruta}/`;
}

/**
 * Parámetros de consulta: los vacíos no viajan y las listas se repiten
 * (estado=recibido&estado=diagnostico).
 */
export function construirConsulta(parametros = {}) {
  const consulta = new URLSearchParams();
  for (const [clave, valor] of Object.entries(parametros)) {
    const valores = Array.isArray(valor) ? valor : [valor];
    for (const elemento of valores) {
      if (elemento === undefined || elemento === null || elemento === "") continue;
      consulta.append(clave, String(elemento));
    }
  }
  const texto = consulta.toString();
  return texto ? `?${texto}` : "";
}

/** Nombre del archivo de Content-Disposition (técnico 11.2). */
export function nombreDeArchivo(contentDisposition) {
  if (!contentDisposition) return null;
  const extendido = /filename\*=(?:UTF-8'')?([^;]+)/i.exec(contentDisposition);
  if (extendido) return decodeURIComponent(extendido[1].trim().replace(/^"|"$/g, ""));
  const simple = /filename="?([^";]+)"?/i.exec(contentDisposition);
  return simple ? simple[1].trim() : null;
}

async function leerJson(respuesta) {
  const texto = await respuesta.text();
  if (!texto) return null;
  try {
    return JSON.parse(texto);
  } catch {
    return undefined; // no es JSON
  }
}

/** Convierte una respuesta de error en ErrorApi. */
async function errorDeRespuesta(respuesta) {
  const cuerpo = await leerJson(respuesta);
  if (cuerpo && typeof cuerpo === "object" && typeof cuerpo.codigo === "string") {
    let reintentarEn = typeof cuerpo.reintentarEn === "number" ? cuerpo.reintentarEn : null;
    if (reintentarEn === null && respuesta.status === 429) {
      const cabecera = Number(respuesta.headers.get("Retry-After"));
      reintentarEn = Number.isFinite(cabecera) && cabecera > 0 ? cabecera : null;
    }
    return new ErrorApi({
      mensaje: cuerpo.mensaje,
      codigo: cuerpo.codigo,
      errores: cuerpo.errores ?? {},
      reintentarEn,
      estadoHttp: respuesta.status,
    });
  }
  if (ESTADOS_SIN_CONEXION.includes(respuesta.status)) {
    return crearErrorApi(CODIGOS_ERROR.SIN_CONEXION);
  }
  return crearErrorApi(CODIGOS_ERROR.DESCONOCIDO, undefined, { estadoHttp: respuesta.status });
}

/**
 * Crea el cliente HTTP.
 * @param {{fetch?: typeof fetch, documento?: Document}} [dependencias]
 *   Las pruebas pasan un fetch y un documento falsos.
 */
export function crearClienteHttp({ fetch: hacerFetch, documento = globalThis.document } = {}) {
  const pedir = hacerFetch ?? ((...argumentos) => globalThis.fetch(...argumentos));
  let csrfPedido = null; // promesa de la primera petición de la cookie CSRF

  async function enviar(metodo, ruta, { parametros, cuerpo, formulario, senal } = {}) {
    const cabeceras = { Accept: "application/json" };
    let body;
    if (formulario) {
      body = formulario; // FormData: el navegador pone el Content-Type con su boundary
    } else if (cuerpo !== undefined) {
      cabeceras["Content-Type"] = "application/json";
      body = JSON.stringify(cuerpo);
    }
    if (METODOS_DE_ESCRITURA.includes(metodo)) {
      const token = leerCookie(NOMBRE_COOKIE_CSRF, documento);
      if (token) cabeceras[CABECERA_CSRF] = token;
    }
    try {
      return await pedir(normalizarRuta(ruta) + construirConsulta(parametros), {
        method: metodo,
        headers: cabeceras,
        body,
        credentials: "same-origin",
        signal: senal,
      });
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      throw crearErrorApi(CODIGOS_ERROR.SIN_CONEXION);
    }
  }

  /** Pide la cookie CSRF (una vez, o de nuevo si se fuerza). */
  async function asegurarCsrf(forzar = false) {
    if (!csrfPedido || forzar) {
      csrfPedido = (async () => {
        const respuesta = await enviar("GET", RUTA_CSRF);
        if (!respuesta.ok) throw await errorDeRespuesta(respuesta);
      })();
      csrfPedido.catch(() => {
        csrfPedido = null; // si falló, la siguiente escritura lo intenta otra vez
      });
    }
    return csrfPedido;
  }

  async function peticion(metodo, ruta, opciones = {}) {
    const esEscritura = METODOS_DE_ESCRITURA.includes(metodo);
    if (esEscritura) await asegurarCsrf();
    let respuesta = await enviar(metodo, ruta, opciones);
    if (!respuesta.ok) {
      const error = await errorDeRespuesta(respuesta);
      // Único reintento: escritura que falló por el token CSRF. SIN_PERMISO nunca.
      if (!esEscritura || error.codigo !== CODIGOS_ERROR.TOKEN_SEGURIDAD_INVALIDO) throw error;
      await asegurarCsrf(true);
      respuesta = await enviar(metodo, ruta, opciones);
      if (!respuesta.ok) throw await errorDeRespuesta(respuesta);
    }
    return respuesta;
  }

  async function json(metodo, ruta, opciones) {
    const respuesta = await peticion(metodo, ruta, opciones);
    if (respuesta.status === 204) return null;
    const cuerpo = await leerJson(respuesta);
    if (cuerpo === undefined) throw crearErrorApi(CODIGOS_ERROR.DESCONOCIDO, undefined, { estadoHttp: respuesta.status });
    return cuerpo;
  }

  return Object.freeze({
    /** GET con parámetros de consulta. */
    get: (ruta, parametros, opciones = {}) => json("GET", ruta, { ...opciones, parametros }),
    /** POST con cuerpo JSON (o sin cuerpo). */
    post: (ruta, cuerpo, opciones = {}) => json("POST", ruta, { ...opciones, cuerpo }),
    /** PATCH con cuerpo JSON. */
    patch: (ruta, cuerpo, opciones = {}) => json("PATCH", ruta, { ...opciones, cuerpo }),
    /** DELETE. */
    eliminar: (ruta, opciones = {}) => json("DELETE", ruta, opciones),
    /** POST multipart (evidencias): campos → FormData. */
    enviarFormulario: (ruta, campos, opciones = {}) => {
      const formulario = new FormData();
      for (const [clave, valor] of Object.entries(campos)) {
        if (valor !== undefined && valor !== null) formulario.append(clave, valor);
      }
      return json("POST", ruta, { ...opciones, formulario });
    },
    /** GET de un archivo (reportes xlsx o pdf): { blob, nombreArchivo }. */
    descargar: async (ruta, parametros, opciones = {}) => {
      const respuesta = await peticion("GET", ruta, { ...opciones, parametros });
      return {
        blob: await respuesta.blob(),
        nombreArchivo: nombreDeArchivo(respuesta.headers.get("Content-Disposition")),
      };
    },
    /** Pide la cookie CSRF ya (por ejemplo, al cargar la pantalla de acceso). */
    prepararCsrf: () => asegurarCsrf(),
  });
}

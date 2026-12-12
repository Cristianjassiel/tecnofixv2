// Repositorios simulados: cumplen los mismos puertos que los de la API real
// (src/application/puertos.js) sobre el backend simulado. Dueño: front-arquitecto.
//
// Configuración (variables de entorno de Vite, ver .env.example):
// - VITE_SIMULADOS_LATENCIA_MS: espera de cada respuesta, en milisegundos
//   (por defecto 300), para ver los estados de carga.
// - VITE_SIMULADOS_FALLAS: probabilidad de 0 a 1 de que una petición falle sin
//   conexión (SIN_CONEXION), para ver los estados de error. Por defecto 0.
// - VITE_SIMULADOS_DURACION_SESION_MINUTOS: duración de la sesión sin uso
//   (por defecto 480, como el backend). Bájala para probar la sesión vencida.
//
// En desarrollo, los controles quedan en la consola del navegador como
// window.tecnofixSimulados (ver crearControles).

import { CODIGOS_ERROR, crearErrorApi, esErrorApi } from "../../domain/entidades/errores.js";
import { PUERTOS } from "../../application/puertos.js";
import { crearServidorSimulado } from "./servidor/index.js";
import { clonar } from "./utilidades.js";

const esperar = (milisegundos) =>
  milisegundos > 0 ? new Promise((resolver) => setTimeout(resolver, milisegundos)) : Promise.resolve();

function numeroO(valor, porDefecto) {
  const numero = Number(valor);
  return valor === undefined || valor === null || valor === "" || !Number.isFinite(numero)
    ? porDefecto
    : numero;
}

/** Lee la configuración de los simulados de las variables de entorno. */
export function configuracionDesdeEntorno(entorno = {}) {
  return {
    latenciaMs: Math.max(0, numeroO(entorno.VITE_SIMULADOS_LATENCIA_MS, 300)),
    fallas: Math.min(1, Math.max(0, numeroO(entorno.VITE_SIMULADOS_FALLAS, 0))),
    duracionSesionMinutos: Math.max(1, numeroO(entorno.VITE_SIMULADOS_DURACION_SESION_MINUTOS, 480)),
  };
}

/**
 * Crea los repositorios simulados.
 * @param {{
 *   latenciaMs?: number,
 *   fallas?: number,
 *   duracionSesionMinutos?: number,
 *   almacen?: Storage|null,
 *   ahora?: () => Date,
 *   aleatorio?: () => number,
 *   mostrarEnlaces?: boolean,
 * }} [opciones]
 * @returns {{ repositorios: Object, controles: ReturnType<typeof crearControles> }}
 */
export function crearRepositoriosSimulados(opciones = {}) {
  const configuracion = {
    latenciaMs: opciones.latenciaMs ?? 300,
    fallas: opciones.fallas ?? 0,
    /** Error que se lanzará en la siguiente petición (una sola vez). */
    siguienteError: null,
  };
  const aleatorio = opciones.aleatorio ?? Math.random;
  const servidor = crearServidorSimulado(opciones);

  async function responder(grupo, metodo, argumentos) {
    await esperar(configuracion.latenciaMs);
    if (configuracion.siguienteError) {
      const error = configuracion.siguienteError;
      configuracion.siguienteError = null;
      throw error;
    }
    if (configuracion.fallas > 0 && aleatorio() < configuracion.fallas) {
      throw crearErrorApi(CODIGOS_ERROR.SIN_CONEXION);
    }
    try {
      const resultado = servidor[grupo][metodo](...argumentos);
      // Una copia, como si viniera por la red: la pantalla no puede cambiar el estado.
      return resultado instanceof Object && "blob" in resultado ? resultado : clonar(resultado);
    } catch (error) {
      if (esErrorApi(error)) throw error;
      console.error("[Datos simulados] Error inesperado:", error);
      throw crearErrorApi(CODIGOS_ERROR.DESCONOCIDO);
    }
  }

  const repositorios = {};
  for (const [grupo, metodos] of Object.entries(PUERTOS)) {
    repositorios[grupo] = {};
    for (const metodo of Object.keys(metodos)) {
      repositorios[grupo][metodo] = (...argumentos) => responder(grupo, metodo, argumentos);
    }
  }

  const controles = crearControles({ configuracion, obtenerServidor: () => servidor });
  return { repositorios, controles };
}

/** Controles para pruebas, QA y desarrollo. No existen con la API real. */
function crearControles({ configuracion, obtenerServidor }) {
  return Object.freeze({
    /** Cambia la espera de cada respuesta (milisegundos). */
    fijarLatencia(milisegundos) {
      configuracion.latenciaMs = Math.max(0, Number(milisegundos) || 0);
    },
    /** Cambia la probabilidad (0 a 1) de fallar sin conexión. */
    fijarFallas(probabilidad) {
      configuracion.fallas = Math.min(1, Math.max(0, Number(probabilidad) || 0));
    },
    /**
     * Hace fallar solo la siguiente petición con el código dado
     * (por ejemplo «SIN_CONEXION», «DESCONOCIDO» o «CONFLICTO»).
     */
    fallarLaSiguiente(codigo = CODIGOS_ERROR.SIN_CONEXION, mensaje) {
      configuracion.siguienteError = crearErrorApi(codigo, mensaje);
    },
    /** Vence la sesión ya: la siguiente petición responde 401 SESION_EXPIRADA. */
    expirarSesion() {
      obtenerServidor().controlesDeSesion.expirarSesion();
    },
    /** Vuelve a cargar la semilla y cierra la sesión. */
    reiniciarDatos() {
      obtenerServidor().estado.reiniciar();
    },
    /** Último enlace de recuperación generado: { uid, token, enlace, correo } o null. */
    ultimoEnlaceDeRecuperacion() {
      return obtenerServidor().controlesDeSesion.ultimoEnlaceDeRecuperacion();
    },
    /** Crea un enlace de recuperación ya vencido para el correo dado. */
    crearEnlaceVencido(correo) {
      return obtenerServidor().controlesDeSesion.crearEnlaceVencido(correo);
    },
    /**
     * Abre la sesión de un superusuario sin rol, como una sesión abierta en el
     * panel de administración (técnico 8.2): GET /api/auth/me/ responde 401 y
     * los endpoints con permiso, 403. Devuelve el nombre de usuario («raiz»),
     * cuya contraseña es la de demostración y que el login de la API rechaza.
     */
    abrirSesionDelPanel() {
      return obtenerServidor().controlesDeSesion.abrirSesionDelPanel();
    },
    /** Acceso de solo lectura para pruebas (copia de los datos simulados). */
    datos() {
      return clonar(obtenerServidor().estado.datos);
    },
  });
}

// Estado de la sesión: la única fuente de verdad del frontend. Dueño: front-autenticacion.
//
// - Lo que manda es la respuesta de la API: al cargar se pregunta con
//   casosDeUso.sesion.obtenerSesion() (GET /api/auth/me/, técnico 8.1) y no se
//   decide nada hasta que responde.
// - Nada se guarda en el navegador: ni usuario, ni rol, ni permisos, ni tokens
//   (frontend 9; técnico 8.1). Todo vive en memoria y se pierde al recargar, y
//   por eso al recargar se vuelve a preguntar a la API.
// - No calcula permisos: usa los que manda la sesión (Sesion.permisos).
// - No programa un temporizador con expiraEn: el backend renueva la sesión con
//   el uso, y quien avisa que venció es la API (401 SESION_EXPIRADA, que los
//   casos de uso convierten en el aviso sesion.alExpirarSesion).
//
// Es JavaScript simple (sin React) para poder probarlo sin navegador. El
// proveedor (ProveedorDeSesion.jsx) lo expone a las pantallas con useSesion().

import { puede as puedeConPermisos } from "../../../../domain/auth/permisos.js";
import { CODIGOS_ERROR, esErrorApi } from "../../../../domain/entidades/errores.js";

/** Estados posibles de la sesión. */
export const ESTADOS_SESION = Object.freeze({
  /** Todavía no responde la API: no se decide qué mostrar. */
  cargando: "cargando",
  /** Hay sesión válida. */
  conSesion: "conSesion",
  /** No hay sesión (nunca la hubo, se cerró o venció). */
  sinSesion: "sinSesion",
  /** La API no respondió al preguntar por la sesión (sin conexión o 500). */
  error: "error",
});

/** Por qué no hay sesión. Sirve para el aviso de P1 y para la ruta de regreso. */
export const MOTIVOS_SIN_SESION = Object.freeze({
  /** No había sesión al cargar (o el 401 de me/). */
  inicial: "inicial",
  /** La persona cerró sesión: no se conserva ruta de regreso. */
  cierre: "cierre",
  /** La API avisó que la sesión venció: se conserva la ruta de regreso. */
  vencida: "vencida",
});

const ESTADO_INICIAL = Object.freeze({
  estado: ESTADOS_SESION.cargando,
  sesion: null,
  motivo: null,
  error: null,
});

/** Un 401 (sesión vencida o sin rol) significa «no hay sesión», no un error. */
function esFaltaDeSesion(error) {
  return (
    esErrorApi(error) &&
    (error.codigo === CODIGOS_ERROR.SESION_EXPIRADA ||
      error.codigo === CODIGOS_ERROR.CREDENCIALES_INVALIDAS)
  );
}

/**
 * Crea el almacén de la sesión.
 * @param {{obtenerSesion: Function, iniciarSesion: Function, cerrarSesion: Function}} casosDeSesion
 *   El grupo casosDeUso.sesion del arquitecto (o uno con la misma forma).
 * @param {{estadoInicial?: Object}} [opciones]
 */
export function crearAlmacenDeSesion(casosDeSesion, { estadoInicial = ESTADO_INICIAL } = {}) {
  let actual = Object.freeze({ ...estadoInicial });
  const suscriptores = new Set();
  // Cada consulta lleva un número: si llega tarde una respuesta vieja, se ignora.
  let consulta = 0;

  function cambiar(nuevo) {
    actual = Object.freeze({ ...ESTADO_INICIAL, ...nuevo });
    for (const funcion of suscriptores) funcion(actual);
  }

  function conSesion(sesion) {
    cambiar({ estado: ESTADOS_SESION.conSesion, sesion });
  }

  function sinSesion(motivo) {
    cambiar({ estado: ESTADOS_SESION.sinSesion, motivo });
  }

  return {
    /** Estado actual (objeto congelado; cambia de identidad en cada cambio). */
    obtener: () => actual,

    /** Suscribe una función a los cambios. Devuelve cómo cancelarla. */
    suscribir(funcion) {
      suscriptores.add(funcion);
      return () => suscriptores.delete(funcion);
    },

    /** Pregunta a la API por la sesión (al cargar la aplicación o al reintentar). */
    async cargar() {
      consulta += 1;
      const esta = consulta;
      if (actual.estado !== ESTADOS_SESION.cargando) cambiar({ estado: ESTADOS_SESION.cargando });
      try {
        const sesion = await casosDeSesion.obtenerSesion();
        if (esta === consulta) conSesion(sesion);
      } catch (error) {
        if (esta !== consulta) return;
        if (esFaltaDeSesion(error)) sinSesion(MOTIVOS_SIN_SESION.inicial);
        else cambiar({ estado: ESTADOS_SESION.error, error });
      }
    },

    /**
     * Inicia sesión. Devuelve la sesión; si falla, lanza el ErrorApi tal cual
     * (P1 decide el mensaje: 401, 429 con reintentarEn, 400...).
     * @param {{usuario: string, contrasena: string}} credenciales  Ya normalizadas (6.1).
     */
    async iniciarSesion(credenciales) {
      consulta += 1; // una consulta de me/ en vuelo ya no cuenta
      const sesion = await casosDeSesion.iniciarSesion(credenciales);
      conSesion(sesion);
      return sesion;
    },

    /**
     * Cierra la sesión en el backend y limpia el estado.
     * - Si el backend responde 204, o 401 (ya no había sesión), queda sin sesión.
     * - Si no se pudo (sin conexión, 500), la sesión del backend sigue viva: el
     *   estado no se limpia y se lanza el ErrorApi para que quien tiene el botón
     *   avise. Limpiar solo en el frontend dejaría la cookie activa en una
     *   computadora compartida del mostrador.
     */
    async cerrarSesion() {
      try {
        await casosDeSesion.cerrarSesion();
      } catch (error) {
        if (!esFaltaDeSesion(error)) throw error;
      }
      consulta += 1;
      sinSesion(MOTIVOS_SIN_SESION.cierre);
    },

    /** La API avisó que la sesión venció (suscripción a sesion.alExpirarSesion). */
    marcarVencida() {
      if (actual.estado === ESTADOS_SESION.sinSesion) return;
      consulta += 1;
      sinSesion(MOTIVOS_SIN_SESION.vencida);
    },
  };
}

/**
 * Lo que leen las pantallas: el estado con sus atajos.
 * @param {ReturnType<ReturnType<typeof crearAlmacenDeSesion>["obtener"]>} estado
 */
export function vistaDeSesion(estado) {
  const sesion = estado.sesion;
  const permisos = sesion?.permisos ?? [];
  return {
    estado: estado.estado,
    cargando: estado.estado === ESTADOS_SESION.cargando,
    conSesion: estado.estado === ESTADOS_SESION.conSesion,
    motivo: estado.motivo,
    error: estado.error,
    sesion,
    usuario: sesion?.usuario ?? null,
    rol: sesion?.usuario?.rol ?? null,
    permisos,
    expiraEn: sesion?.expiraEn ?? null,
    /** ¿La sesión trae el permiso «entidad:accion»? Sin sesión: false. */
    puede: (permiso) => puedeConPermisos(permisos, permiso),
  };
}

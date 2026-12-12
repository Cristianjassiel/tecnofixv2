// Estado de los datos simulados. Dueño: front-arquitecto.
//
// EXCEPCIÓN ACOTADA a la regla «nada sensible en el navegador» (AGENTS.md),
// decisión A5 de Cristian, 9 de diciembre de 2026:
// - Solo en modo simulado se guardan en sessionStorage el «id» del usuario
//   simulado con sesión y el estado de los datos simulados, para que la sesión y
//   los datos sobrevivan cuando se escribe una dirección a mano (guards).
// - Nunca se guardan contraseñas, tokens ni credenciales: las contraseñas, los
//   enlaces de recuperación y los contadores de bloqueo viven solo en memoria.
//   Al recargar, todas las contraseñas vuelven a ser demo1234.
// - Con la API real este código no se ejecuta: la composición ni siquiera lo
//   carga, y la sesión es solo la cookie httpOnly del backend.
//   Nota para el Integrador API: no copies este archivo ni su almacenamiento.

import { CONTRASENA_DEMO, construirDatosSimulados } from "./semilla.js";

export const CLAVE_DE_ALMACENAMIENTO = "tecnofix.simulados";
const VERSION = 1;

/** Imagen que reemplaza a las fotos subidas cuando la página se recarga. */
export const IMAGEN_NO_DISPONIBLE =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="100%" height="100%" fill="#E2E8F0"/><text x="50%" y="50%" text-anchor="middle" font-family="sans-serif" font-size="16" fill="#475569">Foto simulada no disponible</text></svg>',
  );

function almacenDelNavegador() {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Crea el estado de los datos simulados.
 * @param {{almacen?: Storage|null, ahora?: () => Date}} [opciones]
 *   - almacen: dónde guardar (por defecto sessionStorage; null para no guardar).
 *   - ahora: reloj (las pruebas lo cambian para simular el paso del tiempo).
 */
export function crearEstadoSimulado({ almacen = almacenDelNavegador(), ahora = () => new Date() } = {}) {
  let datos = null;
  let usuarioConSesionId = null;
  const guardado = leer(almacen);
  if (guardado) {
    datos = guardado.datos;
    usuarioConSesionId = guardado.usuarioConSesionId;
    // Las direcciones temporales de las fotos subidas ya no sirven tras recargar.
    for (const evidencia of datos.evidencias) {
      if (evidencia.imagen.startsWith("blob:")) evidencia.imagen = IMAGEN_NO_DISPONIBLE;
    }
  } else {
    datos = construirDatosSimulados(ahora());
  }

  const estado = {
    ahora,
    datos,
    /** Contraseñas por id de usuario. Solo en memoria. */
    contrasenas: new Map(datos.usuarios.map((usuario) => [usuario.id, CONTRASENA_DEMO])),
    /** Sesión: { usuarioId, expiraEn (milisegundos) } o null. Solo el id se guarda. */
    sesion: null,
    /** Contadores de bloqueo y de límite de peticiones. Solo en memoria. */
    intentos: { porUsuario: new Map(), fallosGlobales: 0, bloqueoGlobalHasta: 0 },
    peticionesDeLogin: [],
    peticionesDeRecuperacion: [],
    /** Enlaces de recuperación. Solo en memoria. */
    tokensDeRecuperacion: [],
    ultimoEnlaceDeRecuperacion: null,

    /** Guarda el estado (solo el id de la sesión y los datos). */
    guardar() {
      if (!almacen) return;
      try {
        almacen.setItem(
          CLAVE_DE_ALMACENAMIENTO,
          JSON.stringify({
            version: VERSION,
            usuarioConSesionId: estado.sesion?.usuarioId ?? null,
            datos: estado.datos,
          }),
        );
      } catch (error) {
        console.warn("No se pudieron guardar los datos simulados.", error);
      }
    },

    /** Vuelve a cargar la semilla y cierra la sesión. */
    reiniciar() {
      estado.datos = construirDatosSimulados(ahora());
      estado.contrasenas = new Map(
        estado.datos.usuarios.map((usuario) => [usuario.id, CONTRASENA_DEMO]),
      );
      estado.sesion = null;
      estado.intentos = { porUsuario: new Map(), fallosGlobales: 0, bloqueoGlobalHasta: 0 };
      estado.peticionesDeLogin = [];
      estado.peticionesDeRecuperacion = [];
      estado.tokensDeRecuperacion = [];
      estado.ultimoEnlaceDeRecuperacion = null;
      estado.guardar();
    },

    /** id del usuario con sesión al cargar (lo usa la autenticación simulada). */
    usuarioConSesionAlCargar: usuarioConSesionId,
  };
  return estado;
}

function leer(almacen) {
  if (!almacen) return null;
  try {
    const texto = almacen.getItem(CLAVE_DE_ALMACENAMIENTO);
    if (!texto) return null;
    const guardado = JSON.parse(texto);
    if (guardado?.version !== VERSION || !guardado.datos) return null;
    return guardado;
  } catch {
    return null;
  }
}

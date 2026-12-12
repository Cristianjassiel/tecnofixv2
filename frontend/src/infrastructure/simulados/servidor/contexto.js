// Contexto común del backend simulado: sesión, permisos, errores y bitácora de
// seguridad. Dueño: front-arquitecto.
//
// Cada operación revisa dos veces, como la API (AGENTS.md y técnico 7.3):
// primero el permiso del rol (sin sesión 401, sin permiso 403) y después el
// objeto (lo que no es del usuario responde 404).

import { CODIGOS_ERROR, crearErrorApi, errorDeValidacion } from "../../../domain/entidades/errores.js";
import { puede } from "../../../domain/auth/permisos.js";
import { validarFormulario } from "../../../domain/rules/validar.js";
import { aIsoMexico, hoyEnMexico } from "../../../domain/rules/fechas.js";

/** Duración de la sesión: 8 horas, renovada en cada petición (SESSION_COOKIE_AGE). */
export const DURACION_SESION_MINUTOS = 8 * 60;
const IP_SIMULADA = "127.0.0.1";

export function noEncontrado() {
  return crearErrorApi(CODIGOS_ERROR.NO_ENCONTRADO);
}

export function conflicto(mensaje) {
  return crearErrorApi(CODIGOS_ERROR.CONFLICTO, mensaje);
}

export function demasiadasSolicitudes(reintentarEn) {
  return crearErrorApi(CODIGOS_ERROR.DEMASIADAS_SOLICITUDES, undefined, {
    reintentarEn: Math.max(1, Math.ceil(reintentarEn)),
  });
}

/**
 * @param {ReturnType<import("../estado.js").crearEstadoSimulado>} estado
 * @param {{duracionSesionMinutos?: number, mostrarEnlaces?: boolean}} [opciones]
 */
export function crearContexto(estado, opciones = {}) {
  const duracionSesionMs = (opciones.duracionSesionMinutos ?? DURACION_SESION_MINUTOS) * 60_000;

  const contexto = {
    estado,
    opciones,
    duracionSesionMs,
    get datos() {
      return estado.datos;
    },
    /** Milisegundos del reloj simulado. */
    ahoraMs: () => estado.ahora().getTime(),
    ahora: () => estado.ahora(),
    ahoraIso: () => aIsoMexico(estado.ahora()),
    hoy: () => hoyEnMexico(estado.ahora()),
    guardar: () => estado.guardar(),

    /** Siguiente id de una tabla («usuario», «cliente», «folio», etc.). */
    siguienteId(tabla) {
      const valor = estado.datos.siguientes[tabla];
      estado.datos.siguientes[tabla] = valor + 1;
      return valor;
    },

    /** Usuario con sesión, o 401 SESION_EXPIRADA. Renueva la sesión. */
    usuarioActual() {
      const sesion = estado.sesion;
      const ahora = contexto.ahoraMs();
      const usuario = sesion && estado.datos.usuarios.find((u) => u.id === sesion.usuarioId);
      if (!sesion || sesion.expiraEn <= ahora || !usuario || !usuario.activo) {
        if (sesion) {
          estado.sesion = null;
          estado.guardar();
        }
        throw crearErrorApi(CODIGOS_ERROR.SESION_EXPIRADA);
      }
      sesion.expiraEn = ahora + duracionSesionMs;
      return usuario;
    },

    /** Usuario con sesión y con el permiso, o 401 / 403. */
    exigir(permiso) {
      const usuario = contexto.usuarioActual();
      if (!puede(usuario.rol, permiso)) throw crearErrorApi(CODIGOS_ERROR.SIN_PERMISO);
      return usuario;
    },

    /** Valida un cuerpo con una regla de la sección 6; si falla, 400. */
    validar(formulario, cuerpo, opcionesDeValidacion = {}) {
      const { valido, errores, datos } = validarFormulario(formulario, cuerpo ?? {}, {
        hoy: contexto.hoy(),
        ...opcionesDeValidacion,
      });
      if (!valido) throw errorDeValidacion(errores);
      return datos;
    },

    /**
     * Escribe en la bitácora de seguridad (registrar_auditoria).
     * @param {string} accion
     * @param {Object|string|null} quien  Usuario, texto tecleado o null.
     * @param {[string, string]|null} [objeto]  [objetoTipo, objetoId].
     * @param {Object|null} [detalle]
     */
    auditar(accion, quien, objeto = null, detalle = null) {
      const esUsuario = quien !== null && typeof quien === "object";
      estado.datos.auditoria.push({
        id: contexto.siguienteId("auditoria"),
        fecha: contexto.ahoraIso(),
        usuarioId: esUsuario ? quien.id : null,
        usuarioTexto: esUsuario ? quien.usuario : typeof quien === "string" ? quien.trim().slice(0, 150) : "",
        accion,
        objetoTipo: objeto?.[0] ?? "",
        objetoId: objeto?.[1] ?? "",
        detalle: quitarContrasenas(detalle ?? {}),
        ip: IP_SIMULADA,
      });
    },
  };
  return contexto;
}

/** Como preparar_detalle: ningún detalle guarda contraseñas. */
function quitarContrasenas(valor) {
  if (Array.isArray(valor)) return valor.map(quitarContrasenas);
  if (valor && typeof valor === "object") {
    return Object.fromEntries(
      Object.entries(valor)
        .filter(([clave]) => !/contrasena|contraseña|password/i.test(clave))
        .map(([clave, contenido]) => [clave, quitarContrasenas(contenido)]),
    );
  }
  return valor;
}

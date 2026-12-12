// Autenticación simulada (técnico 8.1 a 8.4 y 8.6). Dueño: front-arquitecto.
//
// Reproduce lo que Autenticación necesita probar sin backend:
// - Inicio de sesión con usuario o correo; mismo mensaje exista o no la cuenta.
// - Bloqueo: 5 fallos seguidos del mismo usuario (normalizado) o 20 en total
//   (la «misma IP») bloquean 15 minutos; responde 429 con reintentarEn en
//   segundos. El sexto intento ya ve la cuenta regresiva. Un acceso correcto
//   reinicia los contadores. Límite de 10 intentos por minuto.
// - Recuperar contraseña: siempre 204, exista o no el correo; límite de 5 por
//   hora. El enlace es de un solo uso, vence a los 3 días (como Django) y se
//   muestra en la consola (no hay Mailpit en modo simulado).
// - Sesión vencida: 401 SESION_EXPIRADA cuando pasa la duración sin uso.

import { CODIGOS_ERROR, crearErrorApi, errorDeValidacion } from "../../../domain/entidades/errores.js";
import { MATRIZ_DE_PERMISOS } from "../../../domain/auth/permisos.js";
import {
  FORMULARIO_INICIAR_SESION,
  FORMULARIO_NUEVA_CONTRASENA,
  FORMULARIO_RECUPERAR,
} from "../../../domain/rules/formularios.js";
import { ACCIONES_AUDITORIA, valoresDe } from "../../../domain/entidades/opciones.js";
import { fechaEnMexico } from "../../../domain/rules/fechas.js";
import { aRegistroAuditoria, aSesion } from "../serializar.js";
import {
  coincide,
  leerEntero,
  leerFecha,
  leerOpcion,
  leerQ,
  paginar,
} from "../utilidades.js";
import { demasiadasSolicitudes } from "./contexto.js";

export const FALLOS_PARA_BLOQUEAR_USUARIO = 5;
export const FALLOS_PARA_BLOQUEAR_IP = 20;
export const MINUTOS_DE_BLOQUEO = 15;
export const LOGINS_POR_MINUTO = 10;
export const RECUPERACIONES_POR_HORA = 5;
export const DIAS_DE_VIGENCIA_DEL_ENLACE = 3;

const CONTRASENAS_COMUNES = new Set([
  "12345678",
  "123456789",
  "1234567890",
  "11111111",
  "00000000",
  "password",
  "password1",
  "contrasena",
  "contraseña",
  "qwerty123",
  "qwertyui",
  "abcdefgh",
  "abc12345",
  "iloveyou",
  "tecnofix",
]);

/**
 * Validadores de contraseña de Django (técnico 8.4): longitud mínima 8, no
 * común, no solo números y no parecida al usuario. Devuelve el mensaje o null.
 */
export function revisarContrasena(contrasena, usuario) {
  if (contrasena.length < 8) {
    return "Esta contraseña es demasiado corta. Debe contener al menos 8 caracteres.";
  }
  if (CONTRASENAS_COMUNES.has(contrasena.toLowerCase())) {
    return "Esta contraseña es demasiado común.";
  }
  if (/^\d+$/.test(contrasena)) return "Esta contraseña es completamente numérica.";
  if (usuario) {
    const minuscula = contrasena.toLowerCase();
    const atributos = [usuario.usuario, usuario.nombre, usuario.apellidos, usuario.correo.split("@")[0]]
      .filter(Boolean)
      .map((texto) => texto.toLowerCase().replace(/\s+/g, ""));
    if (atributos.some((texto) => texto.length >= 3 && (minuscula.includes(texto) || texto.includes(minuscula)))) {
      return "La contraseña es demasiado parecida a tus datos.";
    }
  }
  return null;
}

function codificarUid(id) {
  return btoa(String(id)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function tokenAleatorio() {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function origenDelNavegador() {
  return globalThis.location?.origin ?? "http://localhost:5173";
}

/** @param {ReturnType<import("./contexto.js").crearContexto>} ctx */
export function crearAutenticacionSimulada(ctx) {
  const { estado } = ctx;

  // Al cargar: si había una sesión simulada guardada, sigue abierta (decisión A5).
  if (estado.usuarioConSesionAlCargar) {
    estado.sesion = {
      usuarioId: estado.usuarioConSesionAlCargar,
      expiraEn: ctx.ahoraMs() + ctx.duracionSesionMs,
    };
  }

  function limitar(lista, limite, ventanaMs) {
    const ahora = ctx.ahoraMs();
    const recientes = lista.filter((instante) => instante > ahora - ventanaMs);
    lista.length = 0;
    lista.push(...recientes);
    if (recientes.length >= limite) {
      throw demasiadasSolicitudes((recientes[0] + ventanaMs - ahora) / 1000);
    }
    lista.push(ahora);
  }

  function buscarPorUsuarioOCorreo(texto) {
    return ctx.datos.usuarios.find(
      (u) => u.usuario.toLowerCase() === texto || u.correo.toLowerCase() === texto,
    );
  }

  function crearEnlace(usuario, venceEn) {
    const token = tokenAleatorio();
    const uid = codificarUid(usuario.id);
    estado.tokensDeRecuperacion.push({ uid, token, usuarioId: usuario.id, venceEn, usado: false });
    const enlace = `${origenDelNavegador()}/recuperar/${uid}/${token}`;
    estado.ultimoEnlaceDeRecuperacion = { uid, token, enlace, correo: usuario.correo };
    return estado.ultimoEnlaceDeRecuperacion;
  }

  return {
    sesion: {
      iniciarSesion(cuerpo) {
        limitar(estado.peticionesDeLogin, LOGINS_POR_MINUTO, 60_000);
        const datos = ctx.validar(FORMULARIO_INICIAR_SESION, cuerpo);
        const ahora = ctx.ahoraMs();
        const clave = datos.usuario; // ya en minúsculas y sin espacios
        const { intentos } = estado;
        const registro = intentos.porUsuario.get(clave) ?? { fallos: 0, bloqueadoHasta: 0 };
        if (registro.bloqueadoHasta > ahora) {
          throw demasiadasSolicitudes((registro.bloqueadoHasta - ahora) / 1000);
        }
        if (intentos.bloqueoGlobalHasta > ahora) {
          throw demasiadasSolicitudes((intentos.bloqueoGlobalHasta - ahora) / 1000);
        }

        const usuario = buscarPorUsuarioOCorreo(clave);
        const correcta =
          usuario && usuario.activo && estado.contrasenas.get(usuario.id) === datos.contrasena;
        if (!correcta) {
          registro.fallos += 1;
          ctx.auditar("login_fallido", clave);
          if (registro.fallos >= FALLOS_PARA_BLOQUEAR_USUARIO) {
            registro.fallos = 0;
            registro.bloqueadoHasta = ahora + MINUTOS_DE_BLOQUEO * 60_000;
            ctx.auditar("cuenta_bloqueada", clave, null, {
              hasta: new Date(registro.bloqueadoHasta).toISOString(),
            });
          }
          intentos.porUsuario.set(clave, registro);
          intentos.fallosGlobales += 1;
          if (intentos.fallosGlobales >= FALLOS_PARA_BLOQUEAR_IP) {
            intentos.fallosGlobales = 0;
            intentos.bloqueoGlobalHasta = ahora + MINUTOS_DE_BLOQUEO * 60_000;
          }
          ctx.guardar();
          throw crearErrorApi(CODIGOS_ERROR.CREDENCIALES_INVALIDAS);
        }

        intentos.porUsuario.delete(clave);
        intentos.porUsuario.delete(usuario.usuario.toLowerCase());
        intentos.porUsuario.delete(usuario.correo.toLowerCase());
        intentos.fallosGlobales = 0;
        estado.sesion = { usuarioId: usuario.id, expiraEn: ahora + ctx.duracionSesionMs };
        ctx.auditar("login_correcto", usuario);
        ctx.guardar();
        return aSesion(usuario, estado.sesion.expiraEn);
      },

      cerrarSesion() {
        const usuario = ctx.usuarioActual();
        ctx.auditar("logout", usuario);
        estado.sesion = null;
        ctx.guardar();
        return null;
      },

      obtenerSesion() {
        const usuario = ctx.usuarioActual();
        return aSesion(usuario, estado.sesion.expiraEn);
      },

      pedirRecuperacion(cuerpo) {
        limitar(estado.peticionesDeRecuperacion, RECUPERACIONES_POR_HORA, 3_600_000);
        const datos = ctx.validar(FORMULARIO_RECUPERAR, cuerpo);
        ctx.auditar("recuperacion_solicitada", null, null, { correo: datos.correo });
        const usuario = ctx.datos.usuarios.find(
          (u) => u.activo && u.correo.toLowerCase() === datos.correo,
        );
        if (usuario) {
          const { enlace } = crearEnlace(
            usuario,
            ctx.ahoraMs() + DIAS_DE_VIGENCIA_DEL_ENLACE * 86_400_000,
          );
          if (ctx.opciones.mostrarEnlaces !== false) {
            console.info(`[Datos simulados] Enlace para recuperar la contraseña: ${enlace}`);
          }
        }
        ctx.guardar();
        return null; // siempre 204, exista o no el correo
      },

      confirmarRecuperacion(cuerpo = {}) {
        const errores = {};
        if (!cuerpo.uid) errores.uid = "Este campo es obligatorio.";
        if (!cuerpo.token) errores.token = "Este campo es obligatorio.";
        if (Object.keys(errores).length > 0) throw errorDeValidacion(errores);

        const registro = estado.tokensDeRecuperacion.find(
          (t) => t.uid === cuerpo.uid && t.token === cuerpo.token,
        );
        if (!registro || registro.usado || registro.venceEn <= ctx.ahoraMs()) {
          throw errorDeValidacion({
            token: "El enlace no es válido o ya venció. Pide uno nuevo.",
          });
        }
        const datos = ctx.validar(FORMULARIO_NUEVA_CONTRASENA, cuerpo);
        const usuario = ctx.datos.usuarios.find((u) => u.id === registro.usuarioId);
        const problema = revisarContrasena(datos.contrasena, usuario);
        if (problema) throw errorDeValidacion({ contrasena: problema });

        estado.contrasenas.set(usuario.id, datos.contrasena);
        for (const token of estado.tokensDeRecuperacion) {
          if (token.usuarioId === usuario.id) token.usado = true;
        }
        estado.intentos.porUsuario.delete(usuario.usuario.toLowerCase());
        estado.intentos.porUsuario.delete(usuario.correo.toLowerCase());
        ctx.auditar("contrasena_cambiada", usuario);
        ctx.guardar();
        return null;
      },
    },

    auditoria: {
      listar(filtros = {}) {
        ctx.exigir("auditoria:ver");
        const q = leerQ(filtros);
        const accion = leerOpcion(filtros, "accion", valoresDe(ACCIONES_AUDITORIA));
        const usuarioId = leerEntero(filtros, "usuario");
        const desde = leerFecha(filtros, "desde");
        const hasta = leerFecha(filtros, "hasta");
        const items = ctx.datos.auditoria
          .filter((r) => (accion ? r.accion === accion : true))
          .filter((r) => (usuarioId ? r.usuarioId === usuarioId : true))
          .filter((r) => (desde ? fechaEnMexico(new Date(r.fecha)) >= desde : true))
          .filter((r) => (hasta ? fechaEnMexico(new Date(r.fecha)) <= hasta : true))
          .filter((r) =>
            q ? coincide(q, [r.usuarioTexto, r.accion, r.objetoTipo, r.objetoId, r.ip]) : true,
          )
          .sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha) || b.id - a.id);
        const pagina = paginar(items, filtros);
        return { ...pagina, items: pagina.items.map((r) => aRegistroAuditoria(ctx.datos, r)) };
      },
    },

    /** Controles para pruebas y desarrollo. */
    controles: {
      /** Cierra la sesión como si hubiera pasado su duración. */
      expirarSesion() {
        if (estado.sesion) estado.sesion.expiraEn = 0;
      },
      ultimoEnlaceDeRecuperacion: () => estado.ultimoEnlaceDeRecuperacion,
      /** Crea un enlace ya vencido para el correo dado (para probar P4). */
      crearEnlaceVencido(correo) {
        const usuario = ctx.datos.usuarios.find((u) => u.correo === correo);
        if (!usuario) throw new Error(`No hay un usuario simulado con el correo ${correo}.`);
        return crearEnlace(usuario, ctx.ahoraMs() - 1000);
      },
    },

    /** Para las pruebas: la matriz con la que responde la sesión simulada. */
    matriz: MATRIZ_DE_PERMISOS,
  };
}

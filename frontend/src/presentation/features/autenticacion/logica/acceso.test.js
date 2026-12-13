// Acceso, bloqueo y recuperación tal como los muestran P1 a P5, con los datos
// simulados del arquitecto. Dueño: front-autenticacion.

import { describe, expect, it } from "vitest";

import { capturar, crearEntorno } from "../../../../../pruebas/ayudas.js";
import { CODIGOS_ERROR, crearErrorApi, errorDeValidacion } from "../../../../domain/entidades/errores.js";
import {
  FORMULARIO_INICIAR_SESION,
  FORMULARIO_NUEVA_CONTRASENA,
  FORMULARIO_RECUPERAR,
} from "../../../../domain/rules/formularios.js";
import { validarFormulario } from "../../../../domain/rules/validar.js";
import { crearAlmacenDeSesion } from "../sesion/almacenDeSesion.js";
import { destinoSinSesion } from "../guards/decidirAcceso.js";
import { destinoTrasIniciarSesion } from "../sesion/rutaDeRegreso.js";
import {
  MENSAJE_ENLACE_INVALIDO,
  interpretarErrorDeInicioDeSesion,
  interpretarErrorDeNuevaContrasena,
  interpretarErrorDeRecuperacion,
  mensajeDeBloqueo,
  segundosRestantes,
} from "./errores.js";
import { propiedadesDeCampo } from "./useFormularioDeAcceso.js";

const AHORA = Date.parse("2026-12-09T12:00:00-06:00");
const MINUTO = 60_000;

/** Lo que hace P1 al enviar: valida con 6.1 y llama a la API. */
async function enviarP1(casosDeUso, valores) {
  const { valido, errores, datos } = validarFormulario(FORMULARIO_INICIAR_SESION, valores);
  if (!valido) return { errores };
  try {
    return { sesion: await casosDeUso.sesion.iniciarSesion(datos) };
  } catch (error) {
    return interpretarErrorDeInicioDeSesion(error, AHORA);
  }
}

describe("P1: formulario 6.1", () => {
  it("normaliza el usuario (recortar y minúsculas) y deja la contraseña tal cual", () => {
    const { datos } = validarFormulario(FORMULARIO_INICIAR_SESION, { usuario: "  ANA@TecnoFix.MX ", contrasena: " demo1234 " });
    expect(datos).toEqual({ usuario: "ana@tecnofix.mx", contrasena: " demo1234 " });
  });

  it("límites: usuario de 3 a 150 y contraseña de 1 a 128", () => {
    const { errores } = validarFormulario(FORMULARIO_INICIAR_SESION, { usuario: "an", contrasena: "" });
    expect(Object.keys(errores).sort()).toEqual(["contrasena", "usuario"]);
    expect(validarFormulario(FORMULARIO_INICIAR_SESION, { usuario: "a".repeat(151), contrasena: "x".repeat(129) }).valido).toBe(false);
    expect(validarFormulario(FORMULARIO_INICIAR_SESION, { usuario: "ana", contrasena: "x" }).valido).toBe(true);
  });

  it("los campos llevan su autocompletado, placeholder y máximo", () => {
    const [usuario, contrasena] = FORMULARIO_INICIAR_SESION.campos.map(propiedadesDeCampo);
    expect(usuario).toMatchObject({ etiqueta: "Usuario o correo", tipo: "text", autoComplete: "username", maxLength: 150, obligatorio: true, placeholder: "ana o ana@tecnofix.mx" });
    expect(contrasena).toMatchObject({ etiqueta: "Contraseña", tipo: "password", autoComplete: "current-password", maxLength: 128 });
  });
});

describe("P1: acceso con los cuatro roles", () => {
  for (const [cuenta, rol] of [["roberto", "administrador"], ["ana", "recepcionista"], ["luis", "tecnico"], ["jorge", "tecnico"], ["maria", "cliente"], ["joseluis", "cliente"], ["anakaren", "cliente"]]) {
    it(`${cuenta} entra como ${rol} (también con su correo y en mayúsculas)`, async () => {
      const { casosDeUso } = crearEntorno();
      expect((await enviarP1(casosDeUso, { usuario: ` ${cuenta.toUpperCase()} `, contrasena: "demo1234" })).sesion.usuario.rol).toBe(rol);
      const correo = (await casosDeUso.sesion.obtenerSesion()).usuario.correo;
      await casosDeUso.sesion.cerrarSesion();
      expect((await enviarP1(casosDeUso, { usuario: correo.toUpperCase(), contrasena: "demo1234" })).sesion.usuario.rol).toBe(rol);
    });
  }
});

describe("P1: error de credenciales, siempre el mismo mensaje", () => {
  it("usuario existente, inexistente y cuenta sin rol: mismo mensaje y se limpia la contraseña", async () => {
    const { casosDeUso, controles } = crearEntorno();
    const existente = await enviarP1(casosDeUso, { usuario: "ana", contrasena: "equivocada" });
    const inexistente = await enviarP1(casosDeUso, { usuario: "nadie.existe", contrasena: "equivocada" });
    const sinRol = controles.abrirSesionDelPanel();
    await casosDeUso.sesion.cerrarSesion();
    const cuentaSinRol = await enviarP1(casosDeUso, { usuario: sinRol, contrasena: "demo1234" });
    for (const resultado of [existente, inexistente, cuentaSinRol]) {
      expect(resultado).toEqual({ errores: {}, errorGeneral: "Usuario o contraseña incorrectos.", bloqueadoHasta: null, limpiarContrasena: true });
    }
  });

  it("otros errores: el mensaje de la API arriba; 400 en su campo", () => {
    expect(interpretarErrorDeInicioDeSesion(crearErrorApi(CODIGOS_ERROR.SIN_CONEXION), AHORA).errorGeneral).toMatch(/No pudimos conectar/);
    expect(interpretarErrorDeInicioDeSesion(crearErrorApi(CODIGOS_ERROR.TOKEN_SEGURIDAD_INVALIDO), AHORA).errorGeneral).toMatch(/Recarga la página/);
    expect(interpretarErrorDeInicioDeSesion(errorDeValidacion({ usuario: "Mínimo 3 caracteres." }), AHORA)).toMatchObject({
      errores: { usuario: "Mínimo 3 caracteres." },
      errorGeneral: null,
    });
    expect(interpretarErrorDeInicioDeSesion(new Error("raro"), AHORA).errorGeneral).toMatch(/inesperado/);
  });
});

describe("P1: bloqueo tras cinco intentos con cuenta regresiva", () => {
  it("el quinto fallo bloquea 15 minutos (reintentarEn 900) y el mensaje baja con el tiempo", async () => {
    const { casosDeUso } = crearEntorno();
    for (let i = 0; i < 4; i += 1) {
      expect((await enviarP1(casosDeUso, { usuario: "ana", contrasena: "mal" })).errorGeneral).toBe("Usuario o contraseña incorrectos.");
    }
    const quinto = await enviarP1(casosDeUso, { usuario: "ana", contrasena: "mal" });
    expect(quinto).toMatchObject({ errorGeneral: null, bloqueadoHasta: AHORA + 900_000, limpiarContrasena: true });

    const hasta = quinto.bloqueadoHasta;
    expect(segundosRestantes(hasta, AHORA)).toBe(900);
    expect(mensajeDeBloqueo(segundosRestantes(hasta, AHORA))).toBe("Demasiados intentos. Intenta de nuevo en 15 min.");
    expect(mensajeDeBloqueo(segundosRestantes(hasta, AHORA + 14 * MINUTO - 1000))).toBe("Demasiados intentos. Intenta de nuevo en 2 min.");
    expect(mensajeDeBloqueo(segundosRestantes(hasta, AHORA + 14 * MINUTO + 59_000))).toBe("Demasiados intentos. Intenta de nuevo en 1 min.");
    // Al terminar, cero segundos: el envío vuelve a estar habilitado.
    expect(segundosRestantes(hasta, AHORA + 15 * MINUTO)).toBe(0);
    expect(segundosRestantes(hasta, AHORA + 16 * MINUTO)).toBe(0);
    expect(segundosRestantes(null, AHORA)).toBe(0);
  });

  it("durante el bloqueo, aun con la contraseña correcta, la API responde con el tiempo que falta", async () => {
    const { casosDeUso, reloj } = crearEntorno();
    for (let i = 0; i < 5; i += 1) await enviarP1(casosDeUso, { usuario: "luis", contrasena: "mal" });
    reloj.adelantar(10 * MINUTO);
    const sexto = await enviarP1(casosDeUso, { usuario: "luis", contrasena: "demo1234" });
    expect(sexto.bloqueadoHasta).toBe(AHORA + 300_000);
    reloj.adelantar(5 * MINUTO);
    expect((await enviarP1(casosDeUso, { usuario: "luis", contrasena: "demo1234" })).sesion.usuario.rol).toBe("tecnico");
  });

  it("si un 429 llegara sin reintentarEn, se espera un minuto", () => {
    expect(interpretarErrorDeInicioDeSesion(crearErrorApi(CODIGOS_ERROR.DEMASIADAS_SOLICITUDES), AHORA).bloqueadoHasta).toBe(AHORA + MINUTO);
  });
});

describe("P2 y P3: pedir el enlace", () => {
  it("la respuesta es la misma exista o no el correo", async () => {
    const { casosDeUso, controles } = crearEntorno();
    const existe = validarFormulario(FORMULARIO_RECUPERAR, { correo: " MARIA@example.com " });
    expect(existe.datos).toEqual({ correo: "maria@example.com" });
    const respuestaExiste = await casosDeUso.sesion.pedirRecuperacion(existe.datos);
    expect(controles.ultimoEnlaceDeRecuperacion().correo).toBe("maria@example.com");
    const respuestaNoExiste = await casosDeUso.sesion.pedirRecuperacion({ correo: "nadie@example.com" });
    expect(respuestaExiste).toEqual(respuestaNoExiste);
  });

  it("formulario 6.2: correo obligatorio, con formato, de 5 a 254, con su ayuda", () => {
    expect(validarFormulario(FORMULARIO_RECUPERAR, { correo: "" }).valido).toBe(false);
    expect(validarFormulario(FORMULARIO_RECUPERAR, { correo: "no-es-correo" }).valido).toBe(false);
    expect(propiedadesDeCampo(FORMULARIO_RECUPERAR.campos[0])).toMatchObject({
      tipo: "email",
      ayuda: "Te enviaremos un enlace para crear una nueva contraseña.",
      placeholder: "nombre@correo.com",
      maxLength: 254,
    });
  });

  it("errores: 400 en el campo; 429 y sin conexión arriba con el mensaje de la API", () => {
    expect(interpretarErrorDeRecuperacion(errorDeValidacion({ correo: "Escribe un correo válido." }))).toEqual({
      errores: { correo: "Escribe un correo válido." },
      errorGeneral: null,
    });
    expect(interpretarErrorDeRecuperacion(crearErrorApi(CODIGOS_ERROR.DEMASIADAS_SOLICITUDES, undefined, { reintentarEn: 3000 })).errorGeneral).toMatch(/Demasiados intentos/);
  });
});

describe("P4 y P5: nueva contraseña", () => {
  async function pedirEnlace(correo = "maria@example.com") {
    const entorno = crearEntorno();
    await entorno.casosDeUso.sesion.pedirRecuperacion({ correo });
    return { ...entorno, enlace: entorno.controles.ultimoEnlaceDeRecuperacion() };
  }

  async function enviarP4(casosDeUso, { uid, token }, valores) {
    const { valido, errores, datos } = validarFormulario(FORMULARIO_NUEVA_CONTRASENA, valores);
    if (!valido) return { errores };
    try {
      await casosDeUso.sesion.confirmarRecuperacion({ uid, token, ...datos });
      return { listo: true };
    } catch (error) {
      return interpretarErrorDeNuevaContrasena(error);
    }
  }

  it("reglas 6.3 en el frontend: mínimo 8, no solo números y la regla cruzada", () => {
    const corto = validarFormulario(FORMULARIO_NUEVA_CONTRASENA, { contrasena: "abc123", confirmarContrasena: "abc123" });
    expect(Object.keys(corto.errores)).toEqual(expect.arrayContaining(["contrasena"]));
    expect(validarFormulario(FORMULARIO_NUEVA_CONTRASENA, { contrasena: "12345678901", confirmarContrasena: "12345678901" }).errores.contrasena).toBeTruthy();
    expect(validarFormulario(FORMULARIO_NUEVA_CONTRASENA, { contrasena: "Taller2026x", confirmarContrasena: "Taller2026y" }).errores).toEqual({
      confirmarContrasena: "Las contraseñas no coinciden.",
    });
    const [nueva, confirmar] = FORMULARIO_NUEVA_CONTRASENA.campos.map(propiedadesDeCampo);
    expect(nueva).toMatchObject({ etiqueta: "Nueva contraseña", tipo: "password", autoComplete: "new-password", ayuda: "Al menos 8 caracteres, con letras y números." });
    expect(confirmar).toMatchObject({ etiqueta: "Confirma la contraseña", tipo: "password", autoComplete: "new-password" });
  });

  it("recuperación completa: pedir, cambiar, entrar con la nueva y el enlace ya no sirve", async () => {
    const { casosDeUso, enlace } = await pedirEnlace();
    expect(await enviarP4(casosDeUso, enlace, { contrasena: "Pantalla2026", confirmarContrasena: "Pantalla2026" })).toEqual({ listo: true });
    expect((await capturar(casosDeUso.sesion.iniciarSesion({ usuario: "maria", contrasena: "demo1234" }))).codigo).toBe(CODIGOS_ERROR.CREDENCIALES_INVALIDAS);
    expect((await casosDeUso.sesion.iniciarSesion({ usuario: "maria", contrasena: "Pantalla2026" })).usuario.rol).toBe("cliente");
    const otraVez = await enviarP4(casosDeUso, enlace, { contrasena: "Otra2026abc", confirmarContrasena: "Otra2026abc" });
    expect(otraVez.enlaceInvalido).toMatch(/no es válido o ya se usó/);
  });

  it("los errores del backend (común, parecida al usuario) aparecen en el campo y el enlace sigue sirviendo", async () => {
    const { casosDeUso, enlace } = await pedirEnlace();
    const comun = await enviarP4(casosDeUso, enlace, { contrasena: "password1", confirmarContrasena: "password1" });
    expect(comun).toEqual({ errores: { contrasena: "Esta contraseña es demasiado común." }, errorGeneral: null, enlaceInvalido: null });
    const parecida = await enviarP4(casosDeUso, enlace, { contrasena: "maria2026x", confirmarContrasena: "maria2026x" });
    expect(parecida.errores.contrasena).toMatch(/parecida/);
    expect(await enviarP4(casosDeUso, enlace, { contrasena: "Pantalla2026", confirmarContrasena: "Pantalla2026" })).toEqual({ listo: true });
  });

  it("un enlace inventado o vencido se explica y ofrece pedir otro", async () => {
    const { casosDeUso, controles } = await pedirEnlace();
    const inventado = await enviarP4(casosDeUso, { uid: "Mg", token: "inventado" }, { contrasena: "Pantalla2026", confirmarContrasena: "Pantalla2026" });
    expect(inventado.enlaceInvalido).toMatch(/Pide uno nuevo/);
    const vencido = controles.crearEnlaceVencido("ana@tecnofix.mx");
    expect((await enviarP4(casosDeUso, vencido, { contrasena: "Pantalla2026", confirmarContrasena: "Pantalla2026" })).enlaceInvalido).toMatch(/no es válido/);
  });

  it("si el error de enlace llega sin texto, se usa el mensaje propio", () => {
    expect(interpretarErrorDeNuevaContrasena(errorDeValidacion({ uid: "" , token: "" })).enlaceInvalido).toBeNull();
    expect(interpretarErrorDeNuevaContrasena(errorDeValidacion({ uid: "Este campo es obligatorio." })).enlaceInvalido).toBe(MENSAJE_ENLACE_INVALIDO);
    expect(interpretarErrorDeNuevaContrasena(crearErrorApi(CODIGOS_ERROR.SIN_CONEXION)).errorGeneral).toMatch(/No pudimos conectar/);
  });
});

describe("sesión vencida: ir al acceso y regresar a la ruta pedida", () => {
  it("vence en /ordenes/TF…, P1 recibe la ruta de regreso y, tras entrar, vuelve a ella", async () => {
    const { casosDeUso, controles } = crearEntorno();
    const almacen = crearAlmacenDeSesion(casosDeUso.sesion);
    casosDeUso.sesion.alExpirarSesion(() => almacen.marcarVencida());
    await almacen.cargar();
    await almacen.iniciarSesion({ usuario: "ana", contrasena: "demo1234" });

    controles.expirarSesion();
    await capturar(casosDeUso.ordenes.listarOrdenes({ estado: ["revision"] }));
    const { motivo } = almacen.obtener();
    expect(motivo).toBe("vencida");

    const login = destinoSinSesion({ pathname: "/ordenes", search: "?estado=revision" }, motivo);
    expect(login).toBe("/login?regreso=%2Fordenes%3Festado%3Drevision");
    await almacen.iniciarSesion({ usuario: "ana", contrasena: "demo1234" });
    expect(destinoTrasIniciarSesion(new URL(login, "http://localhost").search)).toBe("/ordenes?estado=revision");
  });
});

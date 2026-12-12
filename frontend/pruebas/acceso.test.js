// Acceso simulado: bloqueo, recuperación de contraseña, sesión vencida y lo que
// se guarda en el navegador (decisión A5).

import { describe, expect, it } from "vitest";

import { CODIGOS_ERROR } from "../src/domain/entidades/errores.js";
import { CLAVE_DE_ALMACENAMIENTO } from "../src/infrastructure/simulados/estado.js";
import { capturar, crearAlmacen, crearEntorno, entrar } from "./ayudas.js";

const MINUTO = 60_000;
const fallar = (c, usuario = "ana") => capturar(c.sesion.iniciarSesion({ usuario, contrasena: "incorrecta" }));

describe("inicio de sesión", () => {
  it("con usuario o correo, sin distinguir mayúsculas; devuelve la sesión con sus permisos", async () => {
    const { casosDeUso: c } = crearEntorno();
    const sesion = await c.sesion.iniciarSesion({ usuario: " ANA ", contrasena: "demo1234" });
    expect(sesion.usuario).toEqual({ id: 2, nombre: "Ana Ramírez Soto", correo: "ana@tecnofix.mx", rol: "recepcionista" });
    expect(sesion.permisos).toContain("ordenes:entregar");
    expect(sesion.expiraEn).toBe("2026-12-09T20:00:00-06:00");
    await c.sesion.cerrarSesion();
    expect((await c.sesion.iniciarSesion({ usuario: "maria@example.com", contrasena: "demo1234" })).usuario.rol).toBe("cliente");
  });

  it("mismo mensaje exista o no la cuenta", async () => {
    const { casosDeUso: c } = crearEntorno();
    const existe = await fallar(c, "ana");
    const noExiste = await fallar(c, "nadie");
    expect(existe.codigo).toBe(CODIGOS_ERROR.CREDENCIALES_INVALIDAS);
    expect(existe.aJson()).toEqual(noExiste.aJson());
    expect(existe.estadoHttp).toBe(401);
  });

  it("una cuenta desactivada no entra", async () => {
    const { casosDeUso: c } = crearEntorno();
    await entrar(c, "roberto");
    await c.usuarios.desactivarUsuario(13);
    await c.sesion.cerrarSesion();
    expect((await capturar(entrar(c, "veronica.salas"))).codigo).toBe(CODIGOS_ERROR.CREDENCIALES_INVALIDAS);
  });
});

describe("bloqueo tras cinco intentos (técnico 8.3)", () => {
  // Antes: «el quinto fallo aún es 401». La API responde 429 desde el quinto
  // fallo (registrar_fallo de cuentas/services.py; test_sesion.py, líneas 211-255).
  it("el quinto fallo ya es 429 con la espera en segundos, aunque después la contraseña sea correcta", async () => {
    const { casosDeUso: c, reloj } = crearEntorno();
    for (let i = 0; i < 4; i += 1) expect((await fallar(c)).codigo).toBe(CODIGOS_ERROR.CREDENCIALES_INVALIDAS);
    const quinto = await fallar(c);
    expect(quinto.codigo).toBe(CODIGOS_ERROR.DEMASIADAS_SOLICITUDES);
    expect(quinto.estadoHttp).toBe(429);
    expect(quinto.reintentarEn).toBe(900);
    const bloqueo = await capturar(c.sesion.iniciarSesion({ usuario: "ana", contrasena: "demo1234" }));
    expect(bloqueo.codigo).toBe(CODIGOS_ERROR.DEMASIADAS_SOLICITUDES);
    expect(bloqueo.reintentarEn).toBe(900);
    reloj.adelantar(10 * MINUTO);
    expect((await capturar(entrar(c, "ana"))).reintentarEn).toBe(300);
    reloj.adelantar(5 * MINUTO);
    expect((await entrar(c, "ana")).usuario.id).toBe(2);
  });

  it("el bloqueo es por usuario normalizado y no afecta a otros", async () => {
    const { casosDeUso: c } = crearEntorno();
    for (let i = 0; i < 5; i += 1) await fallar(c, i % 2 ? "ANA" : " ana ");
    expect((await capturar(entrar(c, "ana"))).codigo).toBe(CODIGOS_ERROR.DEMASIADAS_SOLICITUDES);
    expect((await entrar(c, "luis")).usuario.rol).toBe("tecnico");
  });

  it("el correo y el nombre de usuario comparten el contador", async () => {
    const { casosDeUso: c } = crearEntorno();
    for (let i = 0; i < 4; i += 1) await fallar(c, i % 2 ? "ana@tecnofix.mx" : "Ana");
    expect((await fallar(c, "ANA@TECNOFIX.MX")).codigo).toBe(CODIGOS_ERROR.DEMASIADAS_SOLICITUDES);
    expect((await capturar(entrar(c, "ana"))).codigo).toBe(CODIGOS_ERROR.DEMASIADAS_SOLICITUDES);
  });

  it("20 fallos de la misma IP bloquean a todos; un acceso correcto no reinicia ese contador", async () => {
    const { casosDeUso: c, reloj } = crearEntorno();
    // 4 fallos de cada cuenta (sin llegar al bloqueo por usuario), en ventanas de un minuto.
    for (const usuario of ["ana", "luis", "jorge", "maria"]) {
      for (let i = 0; i < 4; i += 1) await fallar(c, usuario);
      reloj.adelantar(MINUTO);
    }
    // 16 fallos. Un acceso correcto reinicia el contador de Roberto, no el de la IP.
    await entrar(c, "roberto");
    await c.sesion.cerrarSesion();
    for (let i = 0; i < 3; i += 1) expect((await fallar(c, "joseluis")).codigo).toBe(CODIGOS_ERROR.CREDENCIALES_INVALIDAS);
    const vigesimo = await fallar(c, "anakaren");
    expect(vigesimo.codigo).toBe(CODIGOS_ERROR.DEMASIADAS_SOLICITUDES);
    expect(vigesimo.reintentarEn).toBe(900);
    reloj.adelantar(MINUTO);
    expect((await capturar(entrar(c, "roberto"))).reintentarEn).toBe(840);
  });

  it("un acceso correcto reinicia el contador", async () => {
    const { casosDeUso: c } = crearEntorno();
    for (let i = 0; i < 4; i += 1) await fallar(c);
    await entrar(c, "ana");
    await c.sesion.cerrarSesion();
    for (let i = 0; i < 4; i += 1) expect((await fallar(c)).codigo).toBe(CODIGOS_ERROR.CREDENCIALES_INVALIDAS);
  });

  it("deja login_fallido y cuenta_bloqueada en la bitácora de seguridad", async () => {
    const { casosDeUso: c } = crearEntorno();
    for (let i = 0; i < 5; i += 1) await fallar(c, "ana.ramirez");
    await entrar(c, "roberto");
    const acciones = (await c.bitacoras.listarAuditoria({ porPagina: 10 })).items.map((r) => r.accion);
    expect(acciones.slice(0, 3)).toEqual(["login_correcto", "cuenta_bloqueada", "login_fallido"]);
  });

  it("detalle como services.py; los intentos durante el bloqueo no se registran", async () => {
    const { casosDeUso: c } = crearEntorno();
    for (let i = 0; i < 5; i += 1) await fallar(c, " Ana ");
    await fallar(c, "ana");
    await fallar(c, "ana");
    await entrar(c, "roberto");
    const registros = (await c.bitacoras.listarAuditoria({ porPagina: 20 })).items;
    // La semilla ya trae fallos de otras cuentas: se cuentan solo los de «Ana».
    expect(registros.filter((r) => r.accion === "login_fallido" && r.usuarioTexto === "Ana")).toHaveLength(5);
    const fallido = registros.find((r) => r.accion === "login_fallido");
    expect(fallido).toMatchObject({ usuarioTexto: "Ana", detalle: { usuario_tecleado: "Ana" } });
    const bloqueada = registros.find((r) => r.accion === "cuenta_bloqueada");
    expect(bloqueada.detalle).toMatchObject({ usuario_tecleado: "Ana", motivo: "usuario" });
    expect(bloqueada.detalle.hasta).toBe("2026-12-09T12:15:00-06:00");
  });

  it("límite de 10 intentos por minuto", async () => {
    const { casosDeUso: c, reloj } = crearEntorno();
    for (let i = 0; i < 10; i += 1) await fallar(c, `nadie${i}`);
    const limite = await capturar(entrar(c, "roberto"));
    expect(limite.codigo).toBe(CODIGOS_ERROR.DEMASIADAS_SOLICITUDES);
    reloj.adelantar(MINUTO);
    expect((await entrar(c, "roberto")).usuario.rol).toBe("administrador");
  });
});

describe("recuperar contraseña (técnico 8.4)", () => {
  it("responde igual exista o no el correo", async () => {
    const { casosDeUso: c, controles } = crearEntorno();
    expect(await c.sesion.pedirRecuperacion({ correo: "nadie@example.com" })).toBeNull();
    expect(controles.ultimoEnlaceDeRecuperacion()).toBeNull();
    expect(await c.sesion.pedirRecuperacion({ correo: "Maria@Example.com" })).toBeNull();
    const enlace = controles.ultimoEnlaceDeRecuperacion();
    expect(enlace.correo).toBe("maria@example.com");
    expect(enlace.enlace).toMatch(/\/recuperar\/[\w-]+\/[0-9a-f]{32}$/);
  });

  it("cambia la contraseña una sola vez y rechaza el enlace usado, inválido o vencido", async () => {
    const { casosDeUso: c, controles } = crearEntorno();
    await c.sesion.pedirRecuperacion({ correo: "maria@example.com" });
    const { uid, token } = controles.ultimoEnlaceDeRecuperacion();
    const confirmar = (datos) => c.sesion.confirmarRecuperacion({ uid, token, ...datos });

    const debil = await capturar(confirmar({ contrasena: "password", confirmarContrasena: "password" }));
    expect(debil.errores.contrasena).toBeTruthy();
    const parecida = await capturar(confirmar({ contrasena: "maria2026", confirmarContrasena: "maria2026" }));
    expect(parecida.errores.contrasena).toBeTruthy();

    expect(await confirmar({ contrasena: "Taller-Dolores-7", confirmarContrasena: "Taller-Dolores-7" })).toBeNull();
    const reusado = await capturar(confirmar({ contrasena: "Otra-Clave-88", confirmarContrasena: "Otra-Clave-88" }));
    // Mensaje de confirmar_recuperacion (cuentas/services.py); antes «El enlace no es válido o ya venció».
    expect(reusado.errores.token).toBe(
      "El enlace para recuperar la contraseña no es válido o ya se usó. Pide uno nuevo.",
    );

    expect((await capturar(entrar(c, "maria"))).codigo).toBe(CODIGOS_ERROR.CREDENCIALES_INVALIDAS);
    expect((await entrar(c, "maria", "Taller-Dolores-7")).usuario.rol).toBe("cliente");

    const inventado = await capturar(
      c.sesion.confirmarRecuperacion({ uid: "MQ", token: "x", contrasena: "Taller-Dolores-7", confirmarContrasena: "Taller-Dolores-7" }),
    );
    expect(inventado.codigo).toBe(CODIGOS_ERROR.VALIDACION);

    const vencido = controles.crearEnlaceVencido("ana@tecnofix.mx");
    const error = await capturar(
      c.sesion.confirmarRecuperacion({ uid: vencido.uid, token: vencido.token, contrasena: "Taller-Dolores-7", confirmarContrasena: "Taller-Dolores-7" }),
    );
    expect(error.errores.token).toBeTruthy();
  });

  it("límite de 5 solicitudes por hora", async () => {
    const { casosDeUso: c } = crearEntorno();
    for (let i = 0; i < 5; i += 1) await c.sesion.pedirRecuperacion({ correo: "nadie@example.com" });
    expect((await capturar(c.sesion.pedirRecuperacion({ correo: "nadie@example.com" }))).codigo).toBe(
      CODIGOS_ERROR.DEMASIADAS_SOLICITUDES,
    );
  });
});

describe("sesión vencida", () => {
  it("expirarSesion: la siguiente petición es 401 y avisa a los suscritos", async () => {
    const { casosDeUso: c, controles } = crearEntorno();
    await entrar(c, "ana");
    const avisos = [];
    const cancelar = c.sesion.alExpirarSesion((error) => avisos.push(error.codigo));
    controles.expirarSesion();
    const error = await capturar(c.ordenes.listarOrdenes());
    expect(error.codigo).toBe(CODIGOS_ERROR.SESION_EXPIRADA);
    expect(error.estadoHttp).toBe(401);
    expect(avisos).toEqual([CODIGOS_ERROR.SESION_EXPIRADA]);
    // obtenerSesion no avisa: sin sesión es una respuesta normal.
    await capturar(c.sesion.obtenerSesion());
    expect(avisos).toHaveLength(1);
    cancelar();
  });

  it("vence tras 8 horas sin uso y se renueva con cada petición", async () => {
    const { casosDeUso: c, reloj } = crearEntorno();
    await entrar(c, "ana");
    reloj.adelantar(7 * 60 * MINUTO);
    await c.ordenes.listarOrdenes();
    reloj.adelantar(7 * 60 * MINUTO);
    expect((await c.sesion.obtenerSesion()).usuario.id).toBe(2);
    reloj.adelantar(8 * 60 * MINUTO + 1);
    expect((await capturar(c.sesion.obtenerSesion())).codigo).toBe(CODIGOS_ERROR.SESION_EXPIRADA);
  });

  it("la duración se configura (VITE_SIMULADOS_DURACION_SESION_MINUTOS)", async () => {
    const { casosDeUso: c, reloj } = crearEntorno({ duracionSesionMinutos: 2 });
    await entrar(c, "ana");
    reloj.adelantar(2 * MINUTO);
    expect((await capturar(c.ordenes.listarOrdenes())).codigo).toBe(CODIGOS_ERROR.SESION_EXPIRADA);
  });
});

describe("lo que se guarda en el navegador (decisión A5)", () => {
  it("solo el id de la sesión y los datos; nunca contraseñas ni enlaces", async () => {
    const almacen = crearAlmacen();
    const { casosDeUso: c, controles } = crearEntorno({ almacen });
    await entrar(c, "roberto");
    await c.clientes.crearCliente({ nombreCompleto: "Cliente Nuevo", telefono: "4181234567", correo: "", direccion: "" });
    await c.sesion.pedirRecuperacion({ correo: "maria@example.com" });
    const { token } = controles.ultimoEnlaceDeRecuperacion();

    expect([...almacen.valores.keys()]).toEqual([CLAVE_DE_ALMACENAMIENTO]);
    const texto = almacen.getItem(CLAVE_DE_ALMACENAMIENTO);
    expect(texto).not.toContain("demo1234");
    expect(texto).not.toContain(token);
    const guardado = JSON.parse(texto);
    // Ninguna clave guarda credenciales (la acción «contrasena_cambiada» de la
    // auditoría es un dato, no una credencial).
    const claves = [];
    const recorrer = (valor) => {
      if (valor && typeof valor === "object") {
        for (const [clave, contenido] of Object.entries(valor)) {
          claves.push(clave);
          recorrer(contenido);
        }
      }
    };
    recorrer(guardado);
    expect(claves.filter((clave) => /contrasena|password|token|sesion(?!Id)/i.test(clave))).toEqual([]);
    expect(Object.keys(guardado).sort()).toEqual(["datos", "usuarioConSesionId", "version"]);
    expect(guardado.usuarioConSesionId).toBe(1);

    // Al recargar: misma sesión y mismos datos.
    const recargado = crearEntorno({ almacen });
    expect((await recargado.casosDeUso.sesion.obtenerSesion()).usuario.id).toBe(1);
    expect((await recargado.casosDeUso.clientes.listarClientes({ q: "Cliente Nuevo" })).total).toBe(1);

    // reiniciarDatos vuelve a la semilla y cierra la sesión.
    recargado.controles.reiniciarDatos();
    expect(JSON.parse(almacen.getItem(CLAVE_DE_ALMACENAMIENTO)).usuarioConSesionId).toBeNull();
  });

  it("una contraseña cambiada no sobrevive a la recarga: vuelve a ser demo1234", async () => {
    const almacen = crearAlmacen();
    const { casosDeUso: c, controles } = crearEntorno({ almacen });
    await c.sesion.pedirRecuperacion({ correo: "ana@tecnofix.mx" });
    const { uid, token } = controles.ultimoEnlaceDeRecuperacion();
    await c.sesion.confirmarRecuperacion({ uid, token, contrasena: "Taller-Dolores-7", confirmarContrasena: "Taller-Dolores-7" });
    const recargado = crearEntorno({ almacen });
    expect((await entrar(recargado.casosDeUso, "ana")).usuario.id).toBe(2);
  });
});

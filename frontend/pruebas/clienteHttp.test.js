// Cliente HTTP: mismo origen, barra final, errores normalizados y CSRF con un
// solo reintento.

import { describe, expect, it } from "vitest";

import { CODIGOS_ERROR } from "../src/domain/entidades/errores.js";
import {
  construirConsulta,
  crearClienteHttp,
  leerCookie,
  nombreDeArchivo,
  normalizarRuta,
} from "../src/infrastructure/http/clienteHttp.js";
import { capturar } from "./ayudas.js";

const json = (estado, cuerpo, cabeceras = {}) =>
  new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), {
    status: estado,
    headers: { "Content-Type": "application/json", ...cabeceras },
  });

/**
 * fetch falso: responde en orden con las respuestas dadas (o con una función)
 * y registra cada llamada con la cookie CSRF que había en ese momento.
 */
function crearServidorFalso(respuestas, documento = { cookie: "" }) {
  const llamadas = [];
  const fetch = async (url, opciones) => {
    llamadas.push({ url, ...opciones, headers: { ...opciones.headers } });
    const siguiente = respuestas.shift();
    if (!siguiente) throw new Error(`Petición inesperada: ${opciones.method} ${url}`);
    return typeof siguiente === "function" ? siguiente(url, opciones) : siguiente;
  };
  return { cliente: crearClienteHttp({ fetch, documento }), llamadas, documento };
}

const ERROR_CSRF = { mensaje: "Tu sesión de seguridad caducó. Recarga la página.", codigo: "TOKEN_SEGURIDAD_INVALIDO" };
const ERROR_PERMISO = { mensaje: "No tienes permiso para realizar esta acción.", codigo: "SIN_PERMISO" };

describe("utilidades", () => {
  it("rutas relativas con barra final", () => {
    expect(normalizarRuta("/api/clientes")).toBe("/api/clientes/");
    expect(normalizarRuta("/api/clientes/")).toBe("/api/clientes/");
    expect(() => normalizarRuta("http://otro.com/api/")).toThrow();
  });

  it("consulta: listas repetidas y vacíos fuera", () => {
    expect(construirConsulta({ estado: ["recibido", "diagnostico"], q: "", tecnico: null, pagina: 2 })).toBe(
      "?estado=recibido&estado=diagnostico&pagina=2",
    );
    expect(construirConsulta({})).toBe("");
  });

  it("cookies y nombre de archivo", () => {
    expect(leerCookie("csrftoken", { cookie: "a=1; csrftoken=abc%3D; b=2" })).toBe("abc=");
    expect(leerCookie("csrftoken", { cookie: "" })).toBeNull();
    expect(nombreDeArchivo('attachment; filename="tecnofix-ingresos-2026-12.xlsx"')).toBe("tecnofix-ingresos-2026-12.xlsx");
  });
});

describe("peticiones", () => {
  it("GET de mismo origen, sin credenciales cruzadas, con la consulta", async () => {
    const { cliente, llamadas } = crearServidorFalso([json(200, { items: [], total: 0, pagina: 1, porPagina: 20 })]);
    await cliente.get("/api/ordenes", { estado: ["recibido"], q: "ana" });
    expect(llamadas).toHaveLength(1);
    expect(llamadas[0].url).toBe("/api/ordenes/?estado=recibido&q=ana");
    expect(llamadas[0].credentials).toBe("same-origin");
    expect(llamadas[0].headers["X-CSRFToken"]).toBeUndefined();
  });

  it("204 devuelve null", async () => {
    const documento = { cookie: "csrftoken=t1" };
    const { cliente } = crearServidorFalso([json(200, {}), new Response(null, { status: 204 })], documento);
    expect(await cliente.post("/api/auth/logout/")).toBeNull();
  });
});

describe("CSRF", () => {
  it("antes de la primera escritura pide la cookie, y solo una vez", async () => {
    const documento = { cookie: "" };
    const { cliente, llamadas } = crearServidorFalso(
      [
        () => {
          documento.cookie = "csrftoken=inicial";
          return new Response(null, { status: 204 });
        },
        json(201, { id: 1 }),
        json(201, { id: 2 }),
      ],
      documento,
    );
    await cliente.post("/api/clientes/", { nombreCompleto: "A" });
    await cliente.post("/api/clientes/", { nombreCompleto: "B" });
    expect(llamadas.map((l) => `${l.method} ${l.url}`)).toEqual([
      "GET /api/auth/csrf/",
      "POST /api/clientes/",
      "POST /api/clientes/",
    ]);
    expect(llamadas[1].headers["X-CSRFToken"]).toBe("inicial");
    expect(llamadas[1].headers["Content-Type"]).toBe("application/json");
    expect(llamadas[1].body).toBe('{"nombreCompleto":"A"}');
  });

  it("lee la cookie vigente en cada escritura (Django la cambia al iniciar sesión)", async () => {
    const documento = { cookie: "csrftoken=antes" };
    const { cliente, llamadas } = crearServidorFalso(
      [
        new Response(null, { status: 204 }),
        () => {
          documento.cookie = "csrftoken=despues";
          return json(200, { usuario: {}, permisos: [], expiraEn: "" });
        },
        json(200, {}),
      ],
      documento,
    );
    await cliente.post("/api/auth/login/", { usuario: "ana", contrasena: "x" });
    await cliente.patch("/api/ordenes/1001/", { prioridad: "urgente" });
    expect(llamadas[1].headers["X-CSRFToken"]).toBe("antes");
    expect(llamadas[2].headers["X-CSRFToken"]).toBe("despues");
  });

  it("ante TOKEN_SEGURIDAD_INVALIDO pide la cookie y reintenta una sola vez", async () => {
    const documento = { cookie: "csrftoken=viejo" };
    const { cliente, llamadas } = crearServidorFalso(
      [
        new Response(null, { status: 204 }),
        json(403, ERROR_CSRF),
        () => {
          documento.cookie = "csrftoken=nuevo";
          return new Response(null, { status: 204 });
        },
        json(200, { folio: 1001 }),
      ],
      documento,
    );
    expect(await cliente.post("/api/ordenes/1001/aprobar/")).toEqual({ folio: 1001 });
    expect(llamadas.map((l) => `${l.method} ${l.url}`)).toEqual([
      "GET /api/auth/csrf/",
      "POST /api/ordenes/1001/aprobar/",
      "GET /api/auth/csrf/",
      "POST /api/ordenes/1001/aprobar/",
    ]);
    expect(llamadas[3].headers["X-CSRFToken"]).toBe("nuevo");
  });

  it("si el reintento también falla, no hay un tercer intento", async () => {
    const { cliente, llamadas } = crearServidorFalso(
      [new Response(null, { status: 204 }), json(403, ERROR_CSRF), new Response(null, { status: 204 }), json(403, ERROR_CSRF)],
      { cookie: "csrftoken=t" },
    );
    const error = await capturar(cliente.post("/api/clientes/", {}));
    expect(error.codigo).toBe(CODIGOS_ERROR.TOKEN_SEGURIDAD_INVALIDO);
    expect(llamadas).toHaveLength(4);
  });

  it("SIN_PERMISO nunca se reintenta, aunque también sea 403", async () => {
    const { cliente, llamadas } = crearServidorFalso([new Response(null, { status: 204 }), json(403, ERROR_PERMISO)], {
      cookie: "csrftoken=t",
    });
    const error = await capturar(cliente.post("/api/clientes/", {}));
    expect(error.codigo).toBe(CODIGOS_ERROR.SIN_PERMISO);
    expect(llamadas).toHaveLength(2);
  });

  it("un GET con TOKEN_SEGURIDAD_INVALIDO no se reintenta", async () => {
    const { cliente, llamadas } = crearServidorFalso([json(403, ERROR_CSRF)]);
    await capturar(cliente.get("/api/ordenes/"));
    expect(llamadas).toHaveLength(1);
  });
});

describe("errores normalizados", () => {
  it("400 con errores por campo", async () => {
    const { cliente } = crearServidorFalso([
      json(400, { mensaje: "Revisa los campos marcados.", codigo: "VALIDACION", errores: { telefono: "Escribe 10 dígitos." } }),
    ]);
    const error = await capturar(cliente.get("/api/clientes/"));
    expect(error).toMatchObject({ codigo: "VALIDACION", estadoHttp: 400, errores: { telefono: "Escribe 10 dígitos." } });
  });

  it("429 con reintentarEn del cuerpo o de Retry-After", async () => {
    const { cliente } = crearServidorFalso([
      json(429, { mensaje: "Demasiados intentos.", codigo: "DEMASIADAS_SOLICITUDES", reintentarEn: 840 }),
      json(429, { mensaje: "Demasiados intentos.", codigo: "DEMASIADAS_SOLICITUDES" }, { "Retry-After": "60" }),
    ]);
    expect((await capturar(cliente.get("/api/auth/me/"))).reintentarEn).toBe(840);
    expect((await capturar(cliente.get("/api/auth/me/"))).reintentarEn).toBe(60);
  });

  it("401 SESION_EXPIRADA llega como tal (los casos de uso avisan)", async () => {
    const { cliente } = crearServidorFalso([json(401, { mensaje: "Tu sesión terminó.", codigo: "SESION_EXPIRADA" })]);
    expect((await capturar(cliente.get("/api/ordenes/"))).codigo).toBe(CODIGOS_ERROR.SESION_EXPIRADA);
  });

  it("sin red, o 502/503/504 sin el formato de la API: SIN_CONEXION", async () => {
    const { cliente } = crearServidorFalso([
      () => {
        throw new TypeError("Failed to fetch");
      },
      new Response("<html>Bad Gateway</html>", { status: 502 }),
      new Response("", { status: 504 }),
    ]);
    for (let i = 0; i < 3; i += 1) {
      const error = await capturar(cliente.get("/api/salud/"));
      expect(error.codigo).toBe(CODIGOS_ERROR.SIN_CONEXION);
      expect(error.estadoHttp).toBe(0);
    }
  });

  it("503 de la salud (su JSON no trae «codigo»): también SIN_CONEXION", async () => {
    const { cliente } = crearServidorFalso([json(503, { estado: "error", baseDatos: "error" })]);
    expect((await capturar(cliente.get("/api/salud/"))).codigo).toBe(CODIGOS_ERROR.SIN_CONEXION);
  });

  it("500 sin formato: DESCONOCIDO con su estado", async () => {
    const { cliente } = crearServidorFalso([new Response("error", { status: 500 })]);
    expect(await capturar(cliente.get("/api/clientes/"))).toMatchObject({ codigo: "DESCONOCIDO", estadoHttp: 500 });
  });

  it("una petición cancelada no se convierte en SIN_CONEXION", async () => {
    const { cliente } = crearServidorFalso([
      () => {
        throw new DOMException("Cancelada", "AbortError");
      },
    ]);
    expect((await capturar(cliente.get("/api/clientes/"))).name).toBe("AbortError");
  });
});

describe("archivos", () => {
  it("multipart sin Content-Type propio y descarga con nombre", async () => {
    const { cliente, llamadas } = crearServidorFalso(
      [
        new Response(null, { status: 204 }),
        json(201, { id: 1 }),
        new Response(new Blob(["x"]), {
          status: 200,
          headers: { "Content-Disposition": 'attachment; filename="tecnofix-ingresos-2026-12.pdf"' },
        }),
      ],
      { cookie: "csrftoken=t" },
    );
    await cliente.enviarFormulario("/api/ordenes/1001/evidencias/", {
      imagen: new File(["x"], "f.png", { type: "image/png" }),
      momento: "recepcion",
    });
    expect(llamadas[1].body).toBeInstanceOf(FormData);
    expect(llamadas[1].headers["Content-Type"]).toBeUndefined();
    expect(llamadas[1].headers["X-CSRFToken"]).toBe("t");
    const archivo = await cliente.descargar("/api/reportes/ingresos/", { formato: "pdf" });
    expect(archivo.nombreArchivo).toBe("tecnofix-ingresos-2026-12.pdf");
    expect(llamadas[2].url).toBe("/api/reportes/ingresos/?formato=pdf");
  });
});

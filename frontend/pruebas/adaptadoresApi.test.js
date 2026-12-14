// Adaptadores de la API real (src/infrastructure/api/). Dueño: front-integrador-api.
//
// 1. Cada método de cada puerto llama a su endpoint, con un cliente HTTP falso,
//    y ese endpoint existe en docs/api/openapi.yaml.
// 2. Con el cliente HTTP real y un fetch falso: consulta, cuerpos, CSRF, 401,
//    403, 404, 405, 409, 400, 429, descargas y evidencias, hasta los casos de uso.
// Lo que es solo del cliente HTTP ya lo prueba clienteHttp.test.js.

import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

import { crearCasosDeUso } from "../src/application/casos-de-uso/index.js";
import { crearEventosDeSesion } from "../src/application/eventosDeSesion.js";
import { PUERTOS, verificarRepositorios } from "../src/application/puertos.js";
import { REPORTES } from "../src/domain/entidades/opciones.js";
import { crearRepositoriosApi } from "../src/infrastructure/api/index.js";
import { crearClienteHttp } from "../src/infrastructure/http/clienteHttp.js";
import { capturar } from "./ayudas.js";

// ---------------------------------------------------------------- Ayudas

const OPERACIONES = ["get", "post", "patch", "eliminar", "enviarFormulario", "descargar"];

/** Cliente HTTP falso: anota cada llamada y devuelve siempre el mismo objeto. */
function crearClienteFalso() {
  const llamadas = [];
  const respuesta = { deLaApi: true };
  const clienteHttp = Object.fromEntries(
    OPERACIONES.map((operacion) => [
      operacion,
      async (...argumentos) => {
        llamadas.push([operacion, ...argumentos]);
        return respuesta;
      },
    ]),
  );
  return { repositorios: crearRepositoriosApi({ clienteHttp }), llamadas, respuesta };
}

/** Quita los undefined del final: «sin cuerpo» y «cuerpo undefined» son lo mismo. */
function sinVaciosAlFinal(lista) {
  const copia = [...lista];
  while (copia.length > 0 && copia.at(-1) === undefined) copia.pop();
  return copia;
}

const json = (estado, cuerpo, cabeceras = {}) =>
  new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { "Content-Type": "application/json", ...cabeceras },
  });
const vacia = () => new Response(null, { status: 204 });

/**
 * Casos de uso sobre los adaptadores, el cliente HTTP real y un fetch falso.
 * La petición de la cookie CSRF se contesta sola; las demás, en orden.
 */
function crearEntornoApi(...respuestas) {
  const documento = { cookie: "csrftoken=ficha0" };
  const peticiones = [];
  let cookiesPedidas = 0;
  const fetch = async (url, opciones) => {
    peticiones.push({ linea: `${opciones.method} ${url}`, url, ...opciones });
    if (url === "/api/auth/csrf/") {
      cookiesPedidas += 1;
      documento.cookie = `csrftoken=ficha${cookiesPedidas}`;
      return vacia();
    }
    const siguiente = respuestas.shift();
    if (!siguiente) throw new Error(`Petición inesperada: ${opciones.method} ${url}`);
    return siguiente;
  };
  const eventosDeSesion = crearEventosDeSesion();
  const casosDeUso = crearCasosDeUso({
    repositorios: crearRepositoriosApi({ clienteHttp: crearClienteHttp({ fetch, documento }) }),
    eventosDeSesion,
  });
  const avisos = [];
  casosDeUso.sesion.alExpirarSesion((error) => avisos.push(error.codigo));
  return { casosDeUso, peticiones, avisos, lineas: () => peticiones.map((p) => p.linea) };
}

/** «METODO /ruta/» que declara el contrato. */
function operacionesDelContrato() {
  const lineas = readFileSync(new URL("../../docs/api/openapi.yaml", import.meta.url), "utf8").split(/\r?\n/);
  const operaciones = new Set();
  let ruta = null;
  for (const linea of lineas) {
    if (linea === "components:") break;
    const deRuta = /^  (\/api\/\S*):$/.exec(linea);
    if (deRuta) ruta = deRuta[1];
    const deMetodo = /^    (get|post|put|patch|delete):$/.exec(linea);
    if (deMetodo && ruta) operaciones.add(`${deMetodo[1].toUpperCase()} ${ruta}`);
  }
  return operaciones;
}

afterEach(() => vi.restoreAllMocks());

// ---------------------------------------------------------------- 1. Puerto → endpoint

const filtros = { q: "ana", pagina: 2, porPagina: 50, orden: "-nombre" };
const pagina = { pagina: 1, porPagina: 100 };
const datos = { campo: "valor", opcional: null, texto: "" };
const periodo = { desde: "2026-12-01", hasta: "2026-12-14" };
const imagen = new File(["x"], "foto.png", { type: "image/png" });

/** [puerto, método, argumentos, operación del cliente, ruta, lo que viaja] */
const MAPA = [
  ["sesion", "iniciarSesion", [datos], "post", "/api/auth/login/", datos],
  ["sesion", "cerrarSesion", [], "post", "/api/auth/logout/"],
  ["sesion", "obtenerSesion", [], "get", "/api/auth/me/"],
  ["sesion", "pedirRecuperacion", [datos], "post", "/api/auth/recuperar/", datos],
  ["sesion", "confirmarRecuperacion", [datos], "post", "/api/auth/recuperar/confirmar/", datos],
  ...["clientes", "equipos"].flatMap((recurso) => [
    [recurso, "listar", [filtros], "get", `/api/${recurso}/`, filtros],
    [recurso, "obtener", [7], "get", `/api/${recurso}/7/`],
    [recurso, "crear", [datos], "post", `/api/${recurso}/`, datos],
    [recurso, "editar", [7, datos], "patch", `/api/${recurso}/7/`, datos],
    [recurso, "eliminar", [7], "eliminar", `/api/${recurso}/7/`],
    [recurso, "listarOrdenes", [7, pagina], "get", `/api/${recurso}/7/ordenes/`, pagina],
  ]),
  ...["servicios", "usuarios"].flatMap((recurso) => [
    [recurso, "listar", [filtros], "get", `/api/${recurso}/`, filtros],
    [recurso, "obtener", ["7"], "get", `/api/${recurso}/7/`],
    [recurso, "crear", [datos], "post", `/api/${recurso}/`, datos],
    [recurso, "editar", ["7", datos], "patch", `/api/${recurso}/7/`, datos],
    [recurso, "activar", [7], "post", `/api/${recurso}/7/activar/`],
    [recurso, "desactivar", [7], "post", `/api/${recurso}/7/desactivar/`],
  ]),
  ["accesorios", "listar", [], "get", "/api/accesorios/"],
  ["tecnicos", "listar", [pagina], "get", "/api/tecnicos/", pagina],
  ["ordenes", "listar", [filtros], "get", "/api/ordenes/", filtros],
  ["ordenes", "obtener", [1001], "get", "/api/ordenes/1001/"],
  ["ordenes", "crear", [datos], "post", "/api/ordenes/", datos],
  ["ordenes", "editar", [1001, datos], "patch", "/api/ordenes/1001/", datos],
  ["ordenes", "iniciarDiagnostico", [1001, datos], "post", "/api/ordenes/1001/iniciar-diagnostico/", datos],
  ["ordenes", "cotizar", [1001, datos], "post", "/api/ordenes/1001/cotizar/", datos],
  ["ordenes", "aprobar", [1001], "post", "/api/ordenes/1001/aprobar/"],
  ["ordenes", "rechazar", [1001, datos], "post", "/api/ordenes/1001/rechazar/", datos],
  ["ordenes", "terminar", [1001, datos], "post", "/api/ordenes/1001/terminar/", datos],
  ["ordenes", "entregar", [1001, datos], "post", "/api/ordenes/1001/entregar/", datos],
  ["ordenes", "marcarSinReparacion", [1001, datos], "post", "/api/ordenes/1001/marcar-sin-reparacion/", datos],
  ["ordenes", "devolver", [1001, datos], "post", "/api/ordenes/1001/devolver/", datos],
  ["ordenes", "calificar", [1001, datos], "post", "/api/ordenes/1001/calificar/", datos],
  ["ordenes", "registrarGarantia", [1001, datos], "post", "/api/ordenes/1001/garantia/", datos],
  ["ordenes", "listarHistorial", [1001, pagina], "get", "/api/ordenes/1001/historial/", pagina],
  ["ordenes", "listarEvidencias", [1001, pagina], "get", "/api/ordenes/1001/evidencias/", pagina],
  [
    "ordenes", "subirEvidencia", [1001, { imagen, momento: "recepcion" }],
    "enviarFormulario", "/api/ordenes/1001/evidencias/", { imagen, momento: "recepcion" },
  ],
  ["bitacora", "listar", [filtros], "get", "/api/bitacora/", filtros],
  ["auditoria", "listar", [filtros], "get", "/api/auditoria/", filtros],
  ["dashboard", "obtenerResumen", [{ periodo: "7d" }], "get", "/api/dashboard/resumen/", { periodo: "7d" }],
  ...Object.values(REPORTES).flatMap((ruta) => [
    ["reportes", "obtener", [ruta, periodo], "get", `/api/reportes/${ruta}/`, periodo],
    [
      "reportes", "descargar", [ruta, { ...periodo, formato: "xlsx" }],
      "descargar", `/api/reportes/${ruta}/`, { ...periodo, formato: "xlsx" },
    ],
  ]),
  ["salud", "consultar", [], "get", "/api/salud/"],
];

describe("cada puerto llama a su endpoint", () => {
  it("cumple todos los puertos, sin métodos de más, y el mapa los prueba todos", () => {
    const { repositorios } = crearClienteFalso();
    expect(() => verificarRepositorios(repositorios)).not.toThrow();
    const nombres = (grupos) =>
      Object.entries(grupos).flatMap(([puerto, metodos]) => Object.keys(metodos).map((m) => `${puerto}.${m}`)).sort();
    expect(nombres(repositorios)).toEqual(nombres(PUERTOS));
    expect([...new Set(MAPA.map(([puerto, metodo]) => `${puerto}.${metodo}`))].sort()).toEqual(nombres(PUERTOS));
  });

  it.each(MAPA)("%s.%s", async (puerto, metodo, argumentos, operacion, ruta, viaja) => {
    const { repositorios, llamadas, respuesta } = crearClienteFalso();
    const resultado = await repositorios[puerto][metodo](...argumentos);
    expect(llamadas.map(sinVaciosAlFinal)).toEqual([sinVaciosAlFinal([operacion, ruta, viaja])]);
    expect(resultado).toBe(respuesta); // el JSON llega tal cual
  });

  it("todas las rutas están en el contrato con ese método", () => {
    const contrato = operacionesDelContrato();
    expect(contrato.size).toBeGreaterThan(50);
    const metodoHttp = { get: "GET", post: "POST", patch: "PATCH", eliminar: "DELETE", enviarFormulario: "POST", descargar: "GET" };
    const faltan = MAPA.map(([, , , operacion, ruta]) => {
      const plantilla = ruta.replace(/(\/ordenes)\/\d+\//, "$1/{folio}/").replace(/\/\d+\//, "/{id}/");
      return `${metodoHttp[operacion]} ${plantilla}`;
    }).filter((linea) => !contrato.has(linea));
    expect(faltan).toEqual([]);
  });

  it("un identificador que no es un número da 404 sin llegar a otro endpoint", async () => {
    const { repositorios, llamadas } = crearClienteFalso();
    for (const id of ["..", "../usuarios", "abc", "", "1/activar", "-1", "1.5", null, undefined]) {
      expect(await capturar(repositorios.clientes.obtener(id))).toMatchObject({ codigo: "NO_ENCONTRADO", estadoHttp: 404 });
      expect((await capturar(repositorios.ordenes.aprobar(id))).codigo).toBe("NO_ENCONTRADO");
    }
    expect(llamadas).toEqual([]);
  });

  it("el reporte en pantalla nunca pide un archivo", async () => {
    const { repositorios, llamadas } = crearClienteFalso();
    await repositorios.reportes.obtener("ingresos", { ...periodo, formato: "pdf" });
    expect(llamadas).toEqual([["get", "/api/reportes/ingresos/", periodo]]);
  });
});

// ---------------------------------------------------------------- 2. Con el cliente HTTP real

describe("lo que viaja a la API", () => {
  const PAGINA = { items: [], total: 0, pagina: 1, porPagina: 20 };

  it("órdenes: estado múltiple repetido, vencidas=1 y vacíos fuera", async () => {
    const { casosDeUso, lineas } = crearEntornoApi(json(200, PAGINA));
    const respuesta = await casosDeUso.ordenes.listarOrdenes({
      q: "", estado: ["terminado", "rechazado"], tecnico: null, vencidas: 1, orden: "-fechaRecepcion", pagina: 1,
    });
    expect(respuesta).toEqual(PAGINA);
    expect(lineas()).toEqual([
      "GET /api/ordenes/?estado=terminado&estado=rechazado&vencidas=1&orden=-fechaRecepcion&pagina=1",
    ]);
  });

  it("activo=false sí viaja", async () => {
    const { casosDeUso, lineas } = crearEntornoApi(json(200, PAGINA));
    await casosDeUso.catalogo.listarServicios({ activo: false });
    expect(lineas()).toEqual(["GET /api/servicios/?activo=false"]);
  });

  it("en un cuerpo, null, la cadena vacía y el 0 sí viajan", async () => {
    const cuerpo = { diagnosticoTecnico: "Pantalla rota.", servicio: null, costoRefaccion: 0, costoManoObra: 120.5, cargoDiagnostico: 0 };
    const { casosDeUso, peticiones } = crearEntornoApi(json(200, { folio: 1 }), json(200, { id: 1 }));
    await casosDeUso.ordenes.cotizarOrden(1, cuerpo);
    expect(JSON.parse(peticiones.at(-1).body)).toEqual(cuerpo);
    await casosDeUso.clientes.editarCliente(1, { correo: null, direccion: "" });
    expect(JSON.parse(peticiones.at(-1).body)).toEqual({ correo: null, direccion: "" });
  });

  it("eliminar responde null (204)", async () => {
    const { casosDeUso, lineas } = crearEntornoApi(vacia());
    expect(await casosDeUso.clientes.eliminarCliente(4)).toBeNull();
    expect(lineas()).toEqual(["GET /api/auth/csrf/", "DELETE /api/clientes/4/"]);
  });

  it("evidencia: multipart con imagen y momento, y la dirección de la foto tal cual", async () => {
    const evidencia = { id: 1, imagen: "/media/evidencias/a.png", momento: "entrega", fecha: "2026-12-14T10:00:00-06:00" };
    const { casosDeUso, peticiones } = crearEntornoApi(json(201, evidencia));
    expect(await casosDeUso.ordenes.subirEvidencia(1001, { imagen, momento: "entrega" })).toEqual(evidencia);
    const { linea, body, headers } = peticiones.at(-1);
    expect(linea).toBe("POST /api/ordenes/1001/evidencias/");
    expect([...body.keys()]).toEqual(["imagen", "momento"]);
    expect(body.get("imagen").name).toBe("foto.png");
    expect(headers["Content-Type"]).toBeUndefined();
    expect(headers["X-CSRFToken"]).toBe("ficha1");
  });

  it.each(["xlsx", "pdf"])("descarga en %s: archivo y nombre que manda la API", async (formato) => {
    const nombre = `tecnofix-ingresos-2026-12.${formato}`;
    const { casosDeUso, lineas } = crearEntornoApi(
      new Response("contenido", { status: 200, headers: { "Content-Disposition": `attachment; filename="${nombre}"` } }),
    );
    const archivo = await casosDeUso.reportes.descargarReporte("ingresos", { ...periodo, formato });
    expect(archivo.nombreArchivo).toBe(nombre);
    expect(await archivo.blob.text()).toBe("contenido");
    expect(lineas()).toEqual([`GET /api/reportes/ingresos/?desde=2026-12-01&hasta=2026-12-14&formato=${formato}`]);
  });

  it("una descarga que falla entrega el error de la API, no un archivo", async () => {
    const { casosDeUso } = crearEntornoApi(
      json(400, { mensaje: "Revisa los campos marcados.", codigo: "VALIDACION", errores: { hasta: "Fecha no válida." } }),
    );
    const error = await capturar(casosDeUso.reportes.descargarReporte("ingresos", { ...periodo, formato: "pdf" }));
    expect(error).toMatchObject({ codigo: "VALIDACION", errores: { hasta: "Fecha no válida." } });
  });
});

describe("errores de la API hasta los casos de uso", () => {
  const ERROR_CSRF = { mensaje: "Tu sesión de seguridad caducó. Recarga la página.", codigo: "TOKEN_SEGURIDAD_INVALIDO" };

  it("CSRF: pide la cookie y reintenta una vez con el valor nuevo; también una evidencia", async () => {
    const { casosDeUso, peticiones, lineas } = crearEntornoApi(json(403, ERROR_CSRF), json(201, { id: 1 }));
    await casosDeUso.ordenes.subirEvidencia(1001, { imagen, momento: "recepcion" });
    expect(lineas()).toEqual([
      "GET /api/auth/csrf/",
      "POST /api/ordenes/1001/evidencias/",
      "GET /api/auth/csrf/",
      "POST /api/ordenes/1001/evidencias/",
    ]);
    expect(peticiones[1].headers["X-CSRFToken"]).toBe("ficha1");
    expect(peticiones[3].headers["X-CSRFToken"]).toBe("ficha2");
    expect(peticiones[3].body.get("imagen").name).toBe("foto.png");
  });

  it("CSRF: si el reintento también falla, no hay un tercer intento", async () => {
    const { casosDeUso, lineas } = crearEntornoApi(json(403, ERROR_CSRF), json(403, ERROR_CSRF));
    expect((await capturar(casosDeUso.ordenes.aprobarCotizacion(1001))).codigo).toBe("TOKEN_SEGURIDAD_INVALIDO");
    expect(lineas().filter((linea) => linea.startsWith("POST"))).toHaveLength(2);
  });

  it("403 SIN_PERMISO: sin reintento y sin aviso de sesión", async () => {
    const { casosDeUso, lineas, avisos } = crearEntornoApi(
      json(403, { mensaje: "No tienes permiso para realizar esta acción.", codigo: "SIN_PERMISO" }),
    );
    expect((await capturar(casosDeUso.clientes.crearCliente({}))).codigo).toBe("SIN_PERMISO");
    expect(lineas()).toHaveLength(2);
    expect(avisos).toEqual([]);
  });

  it("401 SESION_EXPIRADA en cualquier endpoint avisa; en el inicio de sesión y en me/, no", async () => {
    const vencida = { mensaje: "Tu sesión terminó. Inicia sesión de nuevo.", codigo: "SESION_EXPIRADA" };
    const credenciales = { mensaje: "Usuario o contraseña incorrectos.", codigo: "CREDENCIALES_INVALIDAS" };
    const { casosDeUso, avisos } = crearEntornoApi(json(401, vencida), json(401, credenciales), json(401, vencida));
    await capturar(casosDeUso.sesion.obtenerSesion());
    const error = await capturar(casosDeUso.sesion.iniciarSesion({ usuario: "ana", contrasena: "incorrecta" }));
    expect(error).toMatchObject({ ...credenciales, estadoHttp: 401 });
    expect(avisos).toEqual([]);
    await capturar(casosDeUso.ordenes.listarOrdenes());
    expect(avisos).toEqual(["SESION_EXPIRADA"]);
  });

  it("405: conserva el mensaje, lo anota en la consola sin los datos y no reintenta", async () => {
    const consola = vi.spyOn(console, "error").mockImplementation(() => {});
    const { casosDeUso, lineas } = crearEntornoApi(
      json(405, { mensaje: "Ocurrió un error inesperado. Intenta de nuevo más tarde.", codigo: "DESCONOCIDO" }),
    );
    const error = await capturar(casosDeUso.usuarios.editarUsuario(3, { correo: "privado@example.com" }));
    expect(error).toMatchObject({ codigo: "DESCONOCIDO", estadoHttp: 405 });
    expect(error.mensaje).toMatch(/error inesperado/);
    expect(lineas()).toEqual(["GET /api/auth/csrf/", "PATCH /api/usuarios/3/"]);
    expect(consola).toHaveBeenCalledTimes(1);
    expect(consola.mock.calls[0].join(" ")).toContain("PATCH /api/usuarios/3/");
    expect(consola.mock.calls[0].join(" ")).not.toContain("privado");
  });

  it("409: el mensaje de la API tal cual, sin reintento ni registro en la consola", async () => {
    const consola = vi.spyOn(console, "error").mockImplementation(() => {});
    const { casosDeUso, lineas } = crearEntornoApi(json(409, { mensaje: "Elimina primero sus equipos.", codigo: "CONFLICTO" }));
    expect(await capturar(casosDeUso.clientes.eliminarCliente(4))).toMatchObject({
      codigo: "CONFLICTO", estadoHttp: 409, mensaje: "Elimina primero sus equipos.",
    });
    expect(lineas()).toHaveLength(2);
    expect(consola).not.toHaveBeenCalled();
  });

  it("400, 404 y 429 conservan errores por campo, mensaje y espera", async () => {
    const { casosDeUso } = crearEntornoApi(
      json(400, { mensaje: "Revisa los campos marcados.", codigo: "VALIDACION", errores: { telefono: "Teléfono debe tener 10 dígitos." } }),
      json(404, { mensaje: "No encontramos lo que buscas.", codigo: "NO_ENCONTRADO" }),
      json(429, { mensaje: "Demasiados intentos.", codigo: "DEMASIADAS_SOLICITUDES", reintentarEn: 900 }),
    );
    expect((await capturar(casosDeUso.clientes.crearCliente({}))).errores).toEqual({ telefono: "Teléfono debe tener 10 dígitos." });
    expect((await capturar(casosDeUso.ordenes.obtenerOrden(9999))).codigo).toBe("NO_ENCONTRADO");
    expect((await capturar(casosDeUso.sesion.iniciarSesion({}))).reintentarEn).toBe(900);
  });
});

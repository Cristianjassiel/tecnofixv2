// Composición: un solo punto decide entre datos simulados y API real.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { crearComposicion } from "../src/composicion/index.js";
import { DATOS_DEL_TALLER, MODO_DE_DATOS } from "../src/composicion/configuracion.js";
import { configuracionDesdeEntorno } from "../src/infrastructure/simulados/index.js";

const SRC = fileURLToPath(new URL("../src/", import.meta.url));

function archivos(carpeta) {
  return readdirSync(carpeta).flatMap((nombre) => {
    const ruta = join(carpeta, nombre);
    return statSync(ruta).isDirectory() ? archivos(ruta) : [ruta];
  });
}

describe("composición", () => {
  it("por defecto usa datos simulados y arma todos los casos de uso", async () => {
    expect(MODO_DE_DATOS).toBe("simulados");
    const { modo, casosDeUso, controlesSimulados } = await crearComposicion({
      opcionesSimulados: { latenciaMs: 0, almacen: null },
    });
    expect(modo).toBe("simulados");
    expect(Object.keys(casosDeUso).sort()).toEqual(
      ["bitacoras", "catalogo", "clientes", "dashboard", "equipos", "ordenes", "reportes", "salud", "sesion", "usuarios"],
    );
    expect(controlesSimulados.expirarSesion).toBeTypeOf("function");
    const sesion = await casosDeUso.sesion.iniciarSesion({ usuario: "roberto", contrasena: "demo1234" });
    expect(sesion.usuario.rol).toBe("administrador");
  });

  it("en modo api exige los adaptadores del Integrador API", async () => {
    await expect(crearComposicion({ modo: "api" })).rejects.toThrow(/adaptadores de la API real/);
  });

  it("la configuración de los simulados sale de las variables de entorno", () => {
    expect(configuracionDesdeEntorno({})).toEqual({ latenciaMs: 300, fallas: 0, duracionSesionMinutos: 480 });
    expect(
      configuracionDesdeEntorno({
        VITE_SIMULADOS_LATENCIA_MS: "0",
        VITE_SIMULADOS_FALLAS: "0.2",
        VITE_SIMULADOS_DURACION_SESION_MINUTOS: "2",
      }),
    ).toEqual({ latenciaMs: 0, fallas: 0.2, duracionSesionMinutos: 2 });
  });

  it("datos del taller (F4): exactamente los de la sección 1.5", () => {
    expect(DATOS_DEL_TALLER).toEqual({
      nombre: "TecnoFix Dolores",
      direccion: "Calle Hidalgo 45, Centro, Dolores Hidalgo, Guanajuato",
      telefono: "4181820000",
      correo: "contacto@tecnofix.mx",
      horario: "Lunes a viernes de 9:00 a 19:00, sábados de 9:00 a 14:00",
    });
    expect(Object.isFrozen(DATOS_DEL_TALLER)).toBe(true);
  });
});

describe("reglas de arquitectura", () => {
  const codigo = archivos(SRC).filter((ruta) => /\.(js|jsx)$/.test(ruta));
  const relativo = (ruta) => ruta.slice(SRC.length).replaceAll("\\", "/");
  /** Código sin comentarios (aproximado, suficiente para estas reglas). */
  const sinComentarios = (ruta) =>
    readFileSync(ruta, "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|[^:])\/\/.*$/gm, "$1");
  const usan = (patron, lista = codigo) => lista.filter((ruta) => patron.test(sinComentarios(ruta))).map(relativo);

  it("solo el cliente HTTP llama a fetch", () => {
    expect(usan(/\bfetch\s*\(/)).toEqual(["infrastructure/http/clienteHttp.js"]);
  });

  it("solo los simulados usan sessionStorage; nadie usa localStorage", () => {
    expect(usan(/localStorage/)).toEqual([]);
    expect(usan(/sessionStorage/)).toEqual(["infrastructure/simulados/estado.js"]);
  });

  it("solo la composición importa los simulados o los adaptadores", () => {
    const fuera = codigo.filter((ruta) => !relativo(ruta).startsWith("infrastructure/"));
    expect(usan(/(from\s+|import\s*\(\s*|glob\(\s*)["'][^"']*infrastructure\/(simulados|api)\//, fuera)).toEqual([
      "composicion/index.js",
    ]);
  });
});

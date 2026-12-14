// Composición: un solo punto decide entre datos simulados y API real.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PUERTOS } from "../src/application/puertos.js";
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

  describe("en modo api", () => {
    const ADAPTADORES = "../src/infrastructure/api/index.js";

    afterEach(() => {
      vi.doUnmock(ADAPTADORES);
      vi.resetModules();
      vi.unstubAllGlobals();
    });

    it("carga los adaptadores de la API real, sin controles simulados", async () => {
      const peticiones = [];
      vi.stubGlobal("fetch", async (url) => {
        peticiones.push(String(url));
        return new Response(JSON.stringify({ estado: "ok" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      });
      const { modo, casosDeUso, controlesSimulados } = await crearComposicion({ modo: "api" });
      expect(modo).toBe("api");
      expect(controlesSimulados).toBeNull();
      // Un caso de uso llega a la API por el cliente HTTP, no a los simulados.
      expect(await casosDeUso.salud.consultarSalud()).toEqual({ estado: "ok" });
      expect(peticiones).toEqual(["/api/salud/"]);
    });

    it("los adaptadores tienen todos los métodos de los puertos", async () => {
      const { crearRepositoriosApi } = await import("../src/infrastructure/api/index.js");
      const repositorios = crearRepositoriosApi({ clienteHttp: {} });
      const faltantes = Object.entries(PUERTOS).flatMap(([puerto, metodos]) =>
        Object.keys(metodos)
          .filter((metodo) => typeof repositorios[puerto]?.[metodo] !== "function")
          .map((metodo) => `${puerto}.${metodo}`),
      );
      expect(faltantes).toEqual([]);
    });

    it("no arranca si a los adaptadores les falta un método", async () => {
      vi.resetModules();
      vi.doMock(ADAPTADORES, async (importarOriginal) => {
        const original = await importarOriginal();
        return {
          crearRepositoriosApi: (dependencias) => {
            const repositorios = original.crearRepositoriosApi(dependencias);
            return { ...repositorios, ordenes: { ...repositorios.ordenes, aprobar: undefined } };
          },
        };
      });
      const composicion = await import("../src/composicion/index.js");
      await expect(composicion.crearComposicion({ modo: "api" })).rejects.toThrow(/faltan estos métodos: ordenes\.aprobar$/);
    });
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

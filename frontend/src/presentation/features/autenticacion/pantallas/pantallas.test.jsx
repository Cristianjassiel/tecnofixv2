// P1 a P5 dibujadas con los componentes de Diseño UI, el manifiesto y lo que el
// módulo no debe hacer (almacenamiento, peticiones propias). Dueño: front-autenticacion.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";

import { crearEntorno } from "../../../../../pruebas/ayudas.js";
import { ProveedorDeCasosDeUso } from "../../../../composicion/ProveedorDeCasosDeUso.jsx";
import { RUTAS_AUTENTICACION } from "../rutas.js";
import { ProveedorDeSesionDePrueba } from "../sesion/ProveedorDeSesion.jsx";
import { MENSAJE_REVISA_TU_CORREO } from "./PantallaRevisaTuCorreo.jsx";

function dibujar(ruta, sesion = {}) {
  const { casosDeUso } = crearEntorno();
  return renderToStaticMarkup(
    <ProveedorDeCasosDeUso casosDeUso={casosDeUso}>
      <ProveedorDeSesionDePrueba {...sesion}>
        <MemoryRouter initialEntries={[ruta]}>
          <Routes>
            {RUTAS_AUTENTICACION.map(({ ruta: camino, componente: Pantalla }) => (
              <Route key={camino} path={camino} element={<Pantalla />} />
            ))}
          </Routes>
        </MemoryRouter>
      </ProveedorDeSesionDePrueba>
    </ProveedorDeCasosDeUso>,
  );
}

describe("manifiesto de P1 a P5", () => {
  it("cinco pantallas públicas con su ruta del catálogo 4.1, en LayoutPublico y sin sesión", () => {
    expect(RUTAS_AUTENTICACION.map(({ id, ruta }) => [id, ruta])).toEqual([
      ["P1", "/login"],
      ["P2", "/recuperar"],
      ["P3", "/recuperar/enviado"],
      ["P4", "/recuperar/:uid/:token"],
      ["P5", "/recuperar/listo"],
    ]);
    for (const entrada of RUTAS_AUTENTICACION) {
      expect(entrada).toMatchObject({ layout: "publico", requiereSesion: false, permiso: null });
      expect(typeof entrada.componente).toBe("function");
    }
  });
});

describe("P1 Iniciar sesión", () => {
  it("formulario 6.1 con etiquetas, autocompletado y enlace a recuperar", () => {
    const html = dibujar("/login");
    expect(html).toContain("<h1");
    expect(html).toContain("Usuario o correo");
    expect(html).toMatch(/autocomplete="username"/i);
    expect(html).toMatch(/autocomplete="current-password"/i);
    expect(html).toContain('type="password"');
    expect(html).toMatch(/maxlength="150"/i);
    expect(html).toContain('placeholder="ana o ana@tecnofix.mx"');
    expect(html).toContain('type="submit"');
    expect(html).toContain('href="/recuperar"');
    expect(html).toMatch(/novalidate/i);
  });

  it("si la sesión venció, avisa al llegar", () => {
    expect(dibujar("/login?regreso=%2Fordenes", { motivo: "vencida" })).toContain("Tu sesión terminó. Inicia sesión de nuevo.");
    expect(dibujar("/login", { motivo: "cierre" })).not.toContain("Tu sesión terminó");
  });

  it("mientras la API responde por la sesión, no muestra el formulario", () => {
    const html = dibujar("/login", { estado: "cargando" });
    expect(html).toContain("Revisando tu sesión");
    expect(html).not.toContain("Usuario o correo");
  });

  it("con sesión no muestra el formulario (navega a la ruta de regreso o a «/»)", () => {
    expect(dibujar("/login", { rol: "recepcionista" })).not.toContain("Usuario o correo");
  });
});

describe("P2 a P5", () => {
  it("P2: correo con su ayuda y el botón de enviar", () => {
    const html = dibujar("/recuperar");
    expect(html).toContain("Correo electrónico");
    expect(html).toContain("Te enviaremos un enlace para crear una nueva contraseña.");
    expect(html).toContain('type="email"');
    expect(html).toContain("Enviar enlace");
    expect(html).toContain('href="/login"');
  });

  it("P3: siempre el mismo texto, sin datos del correo", () => {
    const html = dibujar("/recuperar/enviado");
    expect(html).toContain(MENSAJE_REVISA_TU_CORREO);
    expect(html).not.toMatch(/@/);
    expect(html).toContain('href="/recuperar"');
  });

  it("P4: las dos contraseñas con su ayuda", () => {
    const html = dibujar("/recuperar/Mg/abc123");
    expect(html).toContain("Nueva contraseña");
    expect(html).toContain("Confirma la contraseña");
    expect(html).toContain("Al menos 8 caracteres, con letras y números.");
    expect(html.match(/autocomplete="new-password"/gi)).toHaveLength(2);
  });

  it("P5: listo, con el acceso", () => {
    const html = dibujar("/recuperar/listo");
    expect(html).toContain("Tu contraseña cambió");
    expect(html).toContain('href="/login"');
  });
});

describe("reglas del módulo", () => {
  const carpeta = join(fileURLToPath(new URL(".", import.meta.url)), "..");
  const archivos = (function listar(directorio) {
    return readdirSync(directorio).flatMap((nombre) => {
      const ruta = join(directorio, nombre);
      return statSync(ruta).isDirectory() ? listar(ruta) : [ruta];
    });
  })(carpeta).filter((ruta) => /\.(js|jsx)$/.test(ruta) && !/\.test\.(js|jsx)$/.test(ruta));

  // Los nombres se arman por partes para que la regla de arquitectura del
  // arquitecto (pruebas/composicion.test.js) no confunda esta prueba con un uso.
  const almacenamiento = new RegExp(["local", "session"].map((tipo) => `${tipo}Storage`).concat("document\\.cookie", "indexedDB").join("|"));

  it("nada en el almacenamiento del navegador ni en cookies, y ninguna petición propia", () => {
    expect(archivos.length).toBeGreaterThan(10);
    for (const archivo of archivos) {
      const codigo = readFileSync(archivo, "utf8").replace(/^\s*\/\/.*$/gm, "");
      expect(codigo, archivo).not.toMatch(almacenamiento);
      expect(codigo, archivo).not.toMatch(/\bfetch\(|XMLHttpRequest|clienteHttp/);
    }
  });

  it("no crea campos ni botones propios: usa los de Diseño UI", () => {
    for (const archivo of archivos.filter((ruta) => ruta.endsWith(".jsx"))) {
      const codigo = readFileSync(archivo, "utf8");
      expect(codigo, archivo).not.toMatch(/<input|<button|<form/);
    }
  });
});

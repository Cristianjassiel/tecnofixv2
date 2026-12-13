// Contrato de la ruta de regreso. Dueño: front-autenticacion.

import { describe, expect, it } from "vitest";

import {
  destinoTrasIniciarSesion,
  esRutaDeRegresoSegura,
  leerRutaDeRegreso,
  rutaDeLoginCon,
  rutaDeUbicacion,
} from "./rutaDeRegreso.js";

describe("ruta de regreso", () => {
  it("ida y vuelta: la ruta pedida, con su consulta, regresa igual", () => {
    const pedida = rutaDeUbicacion({ pathname: "/ordenes/TF-2026-0012", search: "?pestana=historial", hash: "#fotos" });
    const login = rutaDeLoginCon(pedida);
    expect(login).toBe("/login?regreso=%2Fordenes%2FTF-2026-0012%3Fpestana%3Dhistorial%23fotos");
    expect(destinoTrasIniciarSesion(login.slice("/login".length))).toBe(pedida);
  });

  it("sin regreso, o con «/», P1 va a «/» (Navegación resuelve el inicio por rol)", () => {
    expect(rutaDeLoginCon("/")).toBe("/login");
    expect(rutaDeLoginCon(undefined)).toBe("/login");
    expect(destinoTrasIniciarSesion("")).toBe("/");
    expect(destinoTrasIniciarSesion("?otra=1")).toBe("/");
  });

  it("solo acepta rutas internas: nada de otros sitios", () => {
    for (const mala of [
      "https://otro.sitio/robar",
      "//otro.sitio",
      "/\\otro.sitio",
      "/\t/otro.sitio",
      "javascript:alert(1)",
      "ordenes",
      "",
      null,
      "/ordenes\\..\\x",
    ]) {
      expect(esRutaDeRegresoSegura(mala)).toBe(false);
      expect(leerRutaDeRegreso(`?regreso=${encodeURIComponent(mala ?? "")}`)).toBeNull();
    }
    expect(destinoTrasIniciarSesion("?regreso=https%3A%2F%2Fotro.sitio")).toBe("/");
  });

  it("no regresa a las pantallas de acceso", () => {
    for (const acceso of ["/login", "/login?regreso=/x", "/recuperar", "/recuperar/enviado", "/recuperar/abc/def"]) {
      expect(esRutaDeRegresoSegura(acceso)).toBe(false);
    }
    expect(esRutaDeRegresoSegura("/recuperaciones")).toBe(true);
    expect(esRutaDeRegresoSegura("/mis-ordenes/TF-2026-0001")).toBe(true);
  });
});

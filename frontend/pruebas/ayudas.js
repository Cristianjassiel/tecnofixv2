// Ayudas de las pruebas del arquitecto.

import { crearCasosDeUso } from "../src/application/casos-de-uso/index.js";
import { crearEventosDeSesion } from "../src/application/eventosDeSesion.js";
import { crearRepositoriosSimulados } from "../src/infrastructure/simulados/index.js";

/** Reloj que se puede adelantar. Por defecto: 9 de diciembre de 2026, 12:00 en México. */
export function crearReloj(inicio = "2026-12-09T12:00:00-06:00") {
  let actual = new Date(inicio).getTime();
  const reloj = () => new Date(actual);
  reloj.adelantar = (milisegundos) => {
    actual += milisegundos;
  };
  return reloj;
}

/** Almacén en memoria con la interfaz de sessionStorage. */
export function crearAlmacen() {
  const valores = new Map();
  return {
    getItem: (clave) => (valores.has(clave) ? valores.get(clave) : null),
    setItem: (clave, valor) => valores.set(clave, String(valor)),
    removeItem: (clave) => valores.delete(clave),
    clear: () => valores.clear(),
    valores,
  };
}

/** Casos de uso sobre datos simulados sin latencia ni fallas. */
export function crearEntorno({ almacen = null, reloj = crearReloj(), ...resto } = {}) {
  const { repositorios, controles } = crearRepositoriosSimulados({
    latenciaMs: 0,
    fallas: 0,
    almacen,
    ahora: reloj,
    mostrarEnlaces: false,
    ...resto,
  });
  const eventosDeSesion = crearEventosDeSesion();
  const casosDeUso = crearCasosDeUso({ repositorios, eventosDeSesion });
  return { casosDeUso, repositorios, controles, reloj, eventosDeSesion };
}

/** Inicia sesión con una cuenta de demostración. */
export async function entrar(casosDeUso, usuario, contrasena = "demo1234") {
  await casosDeUso.sesion.cerrarSesion().catch(() => {});
  return casosDeUso.sesion.iniciarSesion({ usuario, contrasena });
}

/** Ejecuta y devuelve el error (o falla si no hubo). */
export async function capturar(promesa) {
  try {
    await promesa;
  } catch (error) {
    return error;
  }
  throw new Error("Se esperaba un error y no lo hubo.");
}

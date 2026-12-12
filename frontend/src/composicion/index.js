// Composición: el único punto donde se decide entre datos simulados y la API
// real. Dueño: front-arquitecto.
//
// Para cambiar de uno a otro basta la variable VITE_DATOS («simulados» o «api»)
// en .env.local; no se edita ninguna pantalla.
//
// Contrato para el Integrador API: crea src/infrastructure/api/index.js con
//   export function crearRepositoriosApi({ clienteHttp }) { return { sesion, clientes, ... } }
// que cumpla todos los puertos de src/application/puertos.js con el cliente
// HTTP de src/infrastructure/http/clienteHttp.js. La composición lo encuentra
// sola y verifica que no falte ningún método.
//
// Con VITE_DATOS=api, el código de los datos simulados ni siquiera entra al
// paquete de producción (ni sus contraseñas de demostración ni su sessionStorage,
// decisión A5).

import { crearCasosDeUso } from "../application/casos-de-uso/index.js";
import { crearEventosDeSesion } from "../application/eventosDeSesion.js";
import { verificarRepositorios } from "../application/puertos.js";
import { crearClienteHttp } from "../infrastructure/http/clienteHttp.js";
import { MODOS_DE_DATOS, MODO_DE_DATOS } from "./configuracion.js";

// Adaptadores reales, si ya existen (los escribe front-integrador-api).
const ADAPTADORES_API = import.meta.glob("../infrastructure/api/index.js");

// Con VITE_DATOS=api, Vite sustituye la variable por su texto, la condición
// queda constante y el import dinámico de los simulados sale del paquete.
const importarSimulados =
  import.meta.env.VITE_DATOS === "api" ? null : () => import("../infrastructure/simulados/index.js");

async function cargarRepositoriosSimulados(opciones) {
  if (!importarSimulados) {
    throw new Error("Los datos simulados no están disponibles con VITE_DATOS=api.");
  }
  const simulados = await importarSimulados();
  return simulados.crearRepositoriosSimulados({
    ...simulados.configuracionDesdeEntorno(import.meta.env),
    ...opciones,
  });
}

async function cargarRepositoriosApi() {
  const cargar = ADAPTADORES_API["../infrastructure/api/index.js"];
  if (!cargar) {
    throw new Error(
      "VITE_DATOS=api, pero aún no existen los adaptadores de la API real " +
        "(src/infrastructure/api/index.js, de front-integrador-api).",
    );
  }
  const modulo = await cargar();
  return modulo.crearRepositoriosApi({ clienteHttp: crearClienteHttp() });
}

/**
 * Arma los casos de uso.
 * @param {{modo?: "simulados"|"api", opcionesSimulados?: Object}} [opciones]
 *   Las pruebas pasan opcionesSimulados (latenciaMs 0, almacen null, ahora).
 * @returns {Promise<{modo: string, casosDeUso: ReturnType<typeof crearCasosDeUso>, controlesSimulados: Object|null}>}
 */
export async function crearComposicion({ modo = MODO_DE_DATOS, opcionesSimulados = {} } = {}) {
  let repositorios;
  let controlesSimulados = null;
  if (modo === MODOS_DE_DATOS.api) {
    repositorios = await cargarRepositoriosApi();
  } else {
    const simulados = await cargarRepositoriosSimulados(opcionesSimulados);
    repositorios = simulados.repositorios;
    controlesSimulados = simulados.controles;
    if (import.meta.env.DEV && typeof window !== "undefined") {
      // Controles en la consola del navegador: latencia, fallas, sesión vencida, etc.
      window.tecnofixSimulados = controlesSimulados;
    }
  }
  const casosDeUso = crearCasosDeUso({
    repositorios: verificarRepositorios(repositorios),
    eventosDeSesion: crearEventosDeSesion(),
  });
  return { modo, casosDeUso, controlesSimulados };
}

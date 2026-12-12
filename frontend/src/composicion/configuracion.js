// Configuración del frontend. Dueño: front-arquitecto.

/**
 * Datos del taller para el ticket y los encabezados (decisión F4 de Cristian).
 * El teléfono es ficticio a propósito (prefijo 555). Si el taller da datos
 * reales, se cambian solo aquí.
 *
 * Uso (Flujo de órdenes, ticket F4):
 *   import { DATOS_DEL_TALLER } from "../../composicion/configuracion.js";
 *   DATOS_DEL_TALLER.nombre  // "TecnoFix Dolores"
 * El teléfono va en dígitos; el formato de presentación es de Diseño UI.
 */
export const DATOS_DEL_TALLER = Object.freeze({
  nombre: "TecnoFix Dolores",
  ciudad: "Dolores Hidalgo",
  estado: "Guanajuato",
  telefono: "4185550100",
});

/** Modos de datos posibles. */
export const MODOS_DE_DATOS = Object.freeze({ simulados: "simulados", api: "api" });

/**
 * Modo de datos: «simulados» o «api», de la variable VITE_DATOS (.env.example).
 * Sin la variable, «simulados». Es el único interruptor: las pantallas no lo leen.
 */
export const MODO_DE_DATOS =
  import.meta.env.VITE_DATOS === MODOS_DE_DATOS.api ? MODOS_DE_DATOS.api : MODOS_DE_DATOS.simulados;

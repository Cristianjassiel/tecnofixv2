// Configuración del frontend. Dueño: front-arquitecto.

/**
 * Datos del taller para el ticket (F4) y el pie del portal del cliente.
 * Son exactamente los de la sección 1.5 del documento del frontend: inventados,
 * como todo el proyecto, y se cambian solo aquí.
 *
 * Uso (Flujo de órdenes, ticket F4; Diseño UI, bloque del ticket):
 *   import { DATOS_DEL_TALLER } from "../../composicion/configuracion.js";
 *   DATOS_DEL_TALLER.nombre     // "TecnoFix Dolores"
 *   DATOS_DEL_TALLER.direccion  // ya incluye la ciudad y el estado
 * El teléfono va en dígitos; el formato de presentación es de Diseño UI
 * (formatearTelefono: «418 182 0000»).
 */
export const DATOS_DEL_TALLER = Object.freeze({
  nombre: "TecnoFix Dolores",
  direccion: "Calle Hidalgo 45, Centro, Dolores Hidalgo, Guanajuato",
  telefono: "4181820000",
  correo: "contacto@tecnofix.mx",
  horario: "Lunes a viernes de 9:00 a 19:00, sábados de 9:00 a 14:00",
});

/** Modos de datos posibles. */
export const MODOS_DE_DATOS = Object.freeze({ simulados: "simulados", api: "api" });

/**
 * Modo de datos: «simulados» o «api», de la variable VITE_DATOS (.env.example).
 * Sin la variable, «simulados». Es el único interruptor: las pantallas no lo leen.
 */
export const MODO_DE_DATOS =
  import.meta.env.VITE_DATOS === MODOS_DE_DATOS.api ? MODOS_DE_DATOS.api : MODOS_DE_DATOS.simulados;

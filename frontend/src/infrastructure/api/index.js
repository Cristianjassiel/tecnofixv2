// Adaptadores de la API real: cumplen los mismos puertos que los datos
// simulados (src/application/puertos.js). Dueño: front-integrador-api.
//
// La composición (src/composicion/index.js) los usa con VITE_DATOS=api. Cada
// método traduce un caso de uso a su endpoint de docs/api/openapi.yaml y
// devuelve el JSON del contrato tal cual: aquí no se calcula ni se valida nada
// del negocio. La sesión (cookie), el token CSRF con su único reintento y la
// conversión de los errores a ErrorApi son del cliente HTTP compartido.

import { crearRepositoriosDeGestion } from "./gestion.js";
import { crearRepositoriosDeOrdenes } from "./ordenes.js";
import { conRegistroDeMetodoNoPermitido } from "./registroDeErrores.js";
import { crearRepositoriosDeReportes } from "./reportes.js";
import { crearRepositoriosDeSesion } from "./sesion.js";

/**
 * Crea los repositorios de la API real.
 * @param {{clienteHttp: ReturnType<typeof import("../http/clienteHttp.js").crearClienteHttp>}} dependencias
 */
export function crearRepositoriosApi({ clienteHttp }) {
  const cliente = conRegistroDeMetodoNoPermitido(clienteHttp);
  return {
    ...crearRepositoriosDeSesion(cliente),
    ...crearRepositoriosDeGestion(cliente),
    ...crearRepositoriosDeOrdenes(cliente),
    ...crearRepositoriosDeReportes(cliente),
  };
}

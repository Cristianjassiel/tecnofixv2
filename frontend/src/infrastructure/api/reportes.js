// Dashboard, reportes y salud (técnico 11; contratos.md 5.5 y 5.6).
// Dueño: front-integrador-api.

const REPORTES = "/api/reportes/";

export function crearRepositoriosDeReportes(cliente) {
  return {
    dashboard: {
      obtenerResumen: async ({ periodo } = {}) => cliente.get("/api/dashboard/resumen/", { periodo }),
    },
    reportes: {
      // «ruta» es el valor de REPORTES de domain/entidades/opciones.js
      // («ordenes-por-tecnico»...): la pone el caso de uso, nunca la persona.
      /** Siempre en JSON: sin «formato», la API responde json. */
      obtener: async (ruta, { desde, hasta } = {}) => cliente.get(`${REPORTES}${ruta}/`, { desde, hasta }),
      /** Archivo xlsx o pdf con el nombre que manda la API. */
      descargar: async (ruta, { desde, hasta, formato } = {}) =>
        cliente.descargar(`${REPORTES}${ruta}/`, { desde, hasta, formato }),
    },
    salud: {
      consultar: async () => cliente.get("/api/salud/"),
    },
  };
}

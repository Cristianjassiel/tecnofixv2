// Puertos: los métodos que debe tener cada repositorio. Dueño: front-arquitecto.
//
// Los casos de uso solo hablan con estos repositorios. Hay dos implementaciones
// intercambiables, que elige la composición (src/composicion/):
//   - infrastructure/simulados/  (front-arquitecto): datos simulados.
//   - infrastructure/api/        (front-integrador-api): API real con el cliente HTTP.
// Ambas devuelven exactamente el JSON del contrato (docs/api/openapi.yaml) y
// lanzan ErrorApi (domain/entidades/errores.js) con la forma de la sección 5.4.
//
// Junto a cada método va el endpoint que le corresponde. «filtros» son los
// parámetros de consulta del contrato (q, pagina, porPagina, orden y los
// filtros de cada recurso) y viajan tal cual. Los cuerpos son los «datos» que
// devuelve validarFormulario.

export const PUERTOS = Object.freeze({
  sesion: {
    iniciarSesion: "POST /api/auth/login/  ({ usuario, contrasena }) → Sesion",
    cerrarSesion: "POST /api/auth/logout/ → null",
    obtenerSesion: "GET /api/auth/me/ → Sesion (401 SESION_EXPIRADA sin sesión)",
    pedirRecuperacion: "POST /api/auth/recuperar/ ({ correo }) → null (siempre 204)",
    confirmarRecuperacion:
      "POST /api/auth/recuperar/confirmar/ ({ uid, token, contrasena, confirmarContrasena }) → null",
  },
  clientes: {
    listar: "GET /api/clientes/ (filtros) → Pagina<Cliente>",
    obtener: "GET /api/clientes/{id}/ → Cliente",
    crear: "POST /api/clientes/ (datos) → Cliente",
    editar: "PATCH /api/clientes/{id}/ (datos) → Cliente",
    eliminar: "DELETE /api/clientes/{id}/ → null",
    listarOrdenes: "GET /api/clientes/{id}/ordenes/ (paginación) → Pagina<OrdenCorta>",
  },
  equipos: {
    listar: "GET /api/equipos/ (filtros) → Pagina<Equipo>",
    obtener: "GET /api/equipos/{id}/ → Equipo",
    crear: "POST /api/equipos/ (datos) → Equipo",
    editar: "PATCH /api/equipos/{id}/ (datos) → Equipo",
    eliminar: "DELETE /api/equipos/{id}/ → null",
    listarOrdenes: "GET /api/equipos/{id}/ordenes/ (paginación) → Pagina<OrdenCorta>",
  },
  servicios: {
    listar: "GET /api/servicios/ (filtros) → Pagina<Servicio>",
    obtener: "GET /api/servicios/{id}/ → Servicio",
    crear: "POST /api/servicios/ (datos) → Servicio",
    editar: "PATCH /api/servicios/{id}/ (datos) → Servicio",
    activar: "POST /api/servicios/{id}/activar/ → Servicio",
    desactivar: "POST /api/servicios/{id}/desactivar/ → Servicio",
  },
  accesorios: {
    listar: "GET /api/accesorios/ → Accesorio[] (sin paginación)",
  },
  usuarios: {
    listar: "GET /api/usuarios/ (filtros) → Pagina<Usuario>",
    obtener: "GET /api/usuarios/{id}/ → Usuario",
    crear: "POST /api/usuarios/ (datos) → Usuario",
    editar: "PATCH /api/usuarios/{id}/ (datos) → Usuario",
    activar: "POST /api/usuarios/{id}/activar/ → Usuario",
    desactivar: "POST /api/usuarios/{id}/desactivar/ → Usuario",
  },
  tecnicos: {
    listar: "GET /api/tecnicos/ (paginación) → Pagina<Tecnico>",
  },
  ordenes: {
    listar: "GET /api/ordenes/ (filtros; estado admite varios) → Pagina<OrdenCorta>",
    obtener: "GET /api/ordenes/{folio}/ → OrdenDetalle",
    crear: "POST /api/ordenes/ (datos) → OrdenDetalle",
    editar: "PATCH /api/ordenes/{folio}/ (datos) → OrdenDetalle",
    iniciarDiagnostico: "POST /api/ordenes/{folio}/iniciar-diagnostico/ (datos) → OrdenDetalle",
    cotizar: "POST /api/ordenes/{folio}/cotizar/ (datos) → OrdenDetalle",
    aprobar: "POST /api/ordenes/{folio}/aprobar/ → OrdenDetalle",
    rechazar: "POST /api/ordenes/{folio}/rechazar/ (datos) → OrdenDetalle",
    terminar: "POST /api/ordenes/{folio}/terminar/ (datos) → OrdenDetalle",
    entregar: "POST /api/ordenes/{folio}/entregar/ (datos) → OrdenDetalle",
    marcarSinReparacion: "POST /api/ordenes/{folio}/marcar-sin-reparacion/ (datos) → OrdenDetalle",
    devolver: "POST /api/ordenes/{folio}/devolver/ (datos) → OrdenDetalle",
    calificar: "POST /api/ordenes/{folio}/calificar/ (datos) → OrdenDetalle",
    registrarGarantia: "POST /api/ordenes/{folio}/garantia/ (datos) → OrdenDetalle (201, la orden nueva)",
    listarHistorial: "GET /api/ordenes/{folio}/historial/ (paginación) → Pagina<EventoHistorial>",
    listarEvidencias: "GET /api/ordenes/{folio}/evidencias/ (paginación) → Pagina<Evidencia>",
    subirEvidencia:
      "POST /api/ordenes/{folio}/evidencias/ (multipart: imagen, momento) → Evidencia",
  },
  bitacora: {
    listar: "GET /api/bitacora/ (filtros) → Pagina<EventoBitacora>",
  },
  auditoria: {
    listar: "GET /api/auditoria/ (filtros) → Pagina<RegistroAuditoria>",
  },
  dashboard: {
    obtenerResumen: "GET /api/dashboard/resumen/ ({ periodo }) → Resumen",
  },
  reportes: {
    obtener: "GET /api/reportes/{ruta}/ ({ desde, hasta }) → Reporte*",
    descargar:
      "GET /api/reportes/{ruta}/ ({ desde, hasta, formato: xlsx|pdf }) → { blob, nombreArchivo }",
  },
  salud: {
    consultar: "GET /api/salud/ → Salud",
  },
});

/**
 * Comprueba que un conjunto de repositorios cumple todos los puertos.
 * La composición la llama al arrancar: si falta un método, falla en ese
 * momento y no cuando la pantalla lo use.
 */
export function verificarRepositorios(repositorios) {
  const faltantes = [];
  for (const [nombre, metodos] of Object.entries(PUERTOS)) {
    for (const metodo of Object.keys(metodos)) {
      if (typeof repositorios?.[nombre]?.[metodo] !== "function") {
        faltantes.push(`${nombre}.${metodo}`);
      }
    }
  }
  if (faltantes.length > 0) {
    throw new Error(`A los repositorios les faltan estos métodos: ${faltantes.join(", ")}`);
  }
  return repositorios;
}

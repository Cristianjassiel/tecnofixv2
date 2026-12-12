// Listas de opciones del dominio. Dueño: front-arquitecto.
//
// Los valores son exactamente los de las enumeraciones de docs/api/openapi.yaml
// (EstadoOrdenEnum, RolEnum, TipoEquipoEnum, etc.) y van en el mismo orden.
// Las etiquetas son las de la API («estadoEtiqueta» y las descripciones del
// contrato). El texto que se muestra en pantalla lo decide Diseño UI en
// utils/formatos.js (documento del frontend, 2.3); estas etiquetas solo sirven
// como respaldo y para que los datos simulados respondan igual que la API.

/** @param {Array<[string, string]>} pares */
function opciones(pares) {
  return Object.freeze(
    pares.map(([valor, etiqueta]) => Object.freeze({ valor, etiqueta })),
  );
}

/** Valores de una lista de opciones, en orden. */
export function valoresDe(lista) {
  return lista.map((opcion) => opcion.valor);
}

/** Etiqueta de un valor, o el propio valor si no existe. */
export function etiquetaDe(lista, valor) {
  return lista.find((opcion) => opcion.valor === valor)?.etiqueta ?? valor;
}

/** EstadoOrdenEnum (técnico 6.2). */
export const ESTADOS_ORDEN = opciones([
  ["recibido", "Recibido"],
  ["diagnostico", "En diagnóstico"],
  ["revision", "En revisión"],
  ["arreglando", "Arreglando"],
  ["terminado", "Terminado"],
  ["entregado", "Entregado"],
  ["rechazado", "Rechazado"],
  ["devuelto", "Devuelto sin reparar"],
]);

/** Estados finales: la orden está cerrada (técnico 9.1). */
export const ESTADOS_CERRADOS = Object.freeze(["entregado", "devuelto"]);

/** RolEnum (técnico 6.1 y 7.2). */
export const ROLES = opciones([
  ["cliente", "Cliente"],
  ["recepcionista", "Recepcionista"],
  ["tecnico", "Técnico"],
  ["administrador", "Administrador"],
]);

/** TipoEquipoEnum. */
export const TIPOS_EQUIPO = opciones([
  ["celular", "Celular"],
  ["laptop", "Laptop"],
  ["tablet", "Tablet"],
]);

/** CategoriaFallaEnum. */
export const CATEGORIAS_FALLA = opciones([
  ["pantalla", "Pantalla"],
  ["bateria", "Batería"],
  ["carga", "Carga"],
  ["software", "Software"],
  ["teclado", "Teclado"],
  ["humedad", "Humedad"],
  ["audio", "Audio"],
  ["camara", "Cámara"],
  ["otro", "Otro"],
]);

/** PrioridadEnum. */
export const PRIORIDADES = opciones([
  ["normal", "Normal"],
  ["urgente", "Urgente"],
]);

/** MetodoPagoEnum. */
export const METODOS_PAGO = opciones([
  ["efectivo", "Efectivo"],
  ["tarjeta", "Tarjeta"],
  ["transferencia", "Transferencia"],
]);

/** MomentoEnum (evidencias). */
export const MOMENTOS_EVIDENCIA = opciones([
  ["recepcion", "Recepción"],
  ["entrega", "Entrega"],
]);

/** EspecialidadEnum (solo técnicos). */
export const ESPECIALIDADES = opciones([
  ["celulares", "Celulares"],
  ["laptops_tablets", "Laptops y tablets"],
  ["general", "General"],
]);

/**
 * AccionesPermitidasEnum, en el orden de la tabla 9.2 del técnico. El botón de
 * cada acción solo aparece si viene en «accionesPermitidas» de la orden.
 */
export const ACCIONES_ORDEN = Object.freeze([
  "editar",
  "iniciarDiagnostico",
  "cotizar",
  "aprobar",
  "rechazar",
  "terminar",
  "entregar",
  "marcarSinReparacion",
  "devolver",
  "calificar",
  "registrarGarantia",
  "subirEvidencia",
]);

/** AccionEnum de la bitácora de seguridad (técnico 8.6). */
export const ACCIONES_AUDITORIA = opciones([
  ["login_correcto", "Inicio de sesión correcto"],
  ["login_fallido", "Inicio de sesión fallido"],
  ["cuenta_bloqueada", "Cuenta bloqueada"],
  ["logout", "Cierre de sesión"],
  ["recuperacion_solicitada", "Recuperación de contraseña solicitada"],
  ["contrasena_cambiada", "Contraseña cambiada"],
  ["usuario_creado", "Usuario creado"],
  ["usuario_editado", "Usuario editado"],
  ["usuario_activado", "Usuario activado"],
  ["usuario_desactivado", "Usuario desactivado"],
  ["precio_cambiado", "Precio cambiado"],
  ["servicio_activado", "Servicio activado"],
  ["servicio_desactivado", "Servicio desactivado"],
  ["reporte_exportado", "Reporte exportado"],
]);

/** UnidadEnum de los indicadores del dashboard. */
export const UNIDADES = opciones([
  ["ordenes", "Órdenes"],
  ["mxn", "Pesos mexicanos"],
  ["dias", "Días"],
  ["estrellas", "Estrellas"],
]);

/** Periodos del dashboard (técnico 11.1). Sin periodo, la API usa «mes». */
export const PERIODOS_DASHBOARD = Object.freeze(["7d", "30d", "mes", "anio"]);
export const PERIODO_DASHBOARD_POR_DEFECTO = "mes";

/** Reportes del técnico 11.2: nombre que usan los casos de uso → ruta de la API. */
export const REPORTES = Object.freeze({
  ordenesPorTecnico: "ordenes-por-tecnico",
  tiempoPromedio: "tiempo-promedio",
  ingresos: "ingresos",
  fallasFrecuentes: "fallas-frecuentes",
});

/** Formatos de descarga de los reportes (el JSON lo leen los casos de uso). */
export const FORMATOS_DESCARGA = Object.freeze(["xlsx", "pdf"]);

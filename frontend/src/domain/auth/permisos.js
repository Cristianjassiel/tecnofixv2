// Matriz de permisos por rol. Dueño: front-arquitecto.
//
// ORIGEN: copia exacta de la matriz 7.2 del documento técnico del backend,
// versión 1.4.4 (técnico 7.1: «el arquitecto del front copia esa matriz»).
// docs/backend/permisos.md todavía no existe: lo publica back-autenticacion en
// el paso 3 del backend. Cuando exista, se compara con esta copia y QA verifica
// que sean iguales (decisión A1 del orquestador, 9 de diciembre de 2026).
//
// El backend es la autoridad. Esta copia solo sirve para esconder botones y
// menús, y para que los datos simulados respondan como la API. Con sesión real,
// los permisos del usuario vienen en Sesion.permisos.
//
// C = cliente, R = recepcionista, T = técnico, A = administrador.

const C = "cliente";
const R = "recepcionista";
const T = "tecnico";
const A = "administrador";

/** Permiso → roles que lo tienen, en el orden de la tabla 7.2. */
export const MATRIZ_DE_PERMISOS = Object.freeze({
  "clientes:ver": [R, A],
  "clientes:crear": [R, A],
  "clientes:editar": [R, A],
  "clientes:eliminar": [A], // 409 si tiene equipos registrados (técnico 10)
  "equipos:ver": [R, T, A],
  "equipos:crear": [R, A],
  "equipos:editar": [R, A],
  "equipos:eliminar": [A], // 409 si tiene órdenes
  "catalogo:ver": [R, T, A], // incluye GET /api/accesorios/
  "catalogo:crear": [A],
  "catalogo:editar": [A], // incluye activar y desactivar
  "ordenes:ver": [C, R, T, A], // C solo las suyas; T solo las asignadas
  "ordenes:crear": [R, A],
  "ordenes:editar": [R, A], // técnico, prioridad y fecha estimada; solo si no está cerrada
  "ordenes:diagnosticar": [T, A], // incluye marcar «sin reparación»
  "ordenes:cotizar": [T, A],
  "ordenes:aprobar": [C], // aprobar o rechazar; solo el dueño, desde su portal
  "ordenes:terminar": [T, A],
  "ordenes:entregar": [R, A],
  "ordenes:devolver": [R, A], // devolver sin reparar y cobrar el diagnóstico
  "ordenes:garantia": [R, A], // crear orden de garantía
  "ordenes:calificar": [C], // solo el dueño; orden entregada o devuelta
  "evidencias:subir": [R, T, A],
  "bitacora:ver": [A], // bitácora global de estados
  "auditoria:ver": [A], // bitácora de seguridad
  "usuarios:ver": [A],
  "usuarios:crear": [A],
  "usuarios:editar": [A], // incluye activar, desactivar y cambiar rol
  "tecnicos:ver": [R, A], // lista de técnicos para asignar
  "dashboard:ver": [R, T, A], // cada rol recibe sus propios indicadores (11.1)
  "reportes:ver": [A],
});

/** Todos los permisos, en el orden de la tabla. */
export const PERMISOS = Object.freeze(Object.keys(MATRIZ_DE_PERMISOS));

/** Permisos de un rol, en el orden de la tabla. Rol desconocido: ninguno. */
export function permisosDelRol(rol) {
  return PERMISOS.filter((permiso) => MATRIZ_DE_PERMISOS[permiso].includes(rol));
}

/**
 * ¿Tiene el permiso? Acepta la lista de permisos de la sesión (lo normal en las
 * pantallas: Sesion.permisos) o el nombre de un rol.
 * @param {string[]|string|null|undefined} permisosORol
 * @param {string} permiso  «entidad:accion».
 */
export function puede(permisosORol, permiso) {
  if (!permisosORol) return false;
  if (typeof permisosORol === "string") {
    return MATRIZ_DE_PERMISOS[permiso]?.includes(permisosORol) ?? false;
  }
  return permisosORol.includes(permiso);
}

import { lazy } from "react";

import { RUTAS_AUTENTICACION } from "../features/autenticacion/index.js";
import {
  BitacoraOrdenes,
  BitacoraSeguridad,
  DashboardInicio,
  DashboardReportes,
  RUTAS_DASHBOARD,
} from "../features/dashboard/index.js";
import { MANIFIESTO_RUTAS_CRUD, PaginaCrud } from "../features/crud/index.js";
import { RUTAS_MIS_ORDENES } from "../features/mis-ordenes/rutas.js";
import { RUTAS_ORDENES } from "../features/ordenes/rutas.js";

const PANTALLAS_DASHBOARD = Object.freeze({
  DashboardInicio,
  DashboardReportes,
  BitacoraOrdenes,
  BitacoraSeguridad,
});

const ELEMENTOS_MENU = Object.freeze([
  { ruta: "/inicio", grupo: "General", etiqueta: "Inicio", icono: "dashboard", permiso: "dashboard:ver", roles: ["recepcionista", "administrador"], orden: 1 },
  { ruta: "/ordenes/nueva", grupo: "Operación", etiqueta: "Nueva orden", icono: "add_circle", permiso: "ordenes:crear", roles: ["recepcionista", "administrador"], orden: 1 },
  { ruta: "/ordenes", grupo: "Operación", etiqueta: "Órdenes", icono: "receipt_long", permiso: "ordenes:ver", roles: ["recepcionista", "administrador"], orden: 2 },
  { ruta: "/tecnico", grupo: "Operación", etiqueta: "Mi panel", icono: "engineering", permiso: "ordenes:diagnosticar", roles: ["tecnico"], orden: 3 },
  { ruta: "/clientes", grupo: "Clientes", etiqueta: "Clientes", icono: "groups", permiso: "clientes:ver", roles: ["recepcionista", "administrador"], orden: 1 },
  { ruta: "/equipos", grupo: "Clientes", etiqueta: "Equipos", icono: "devices", permiso: "equipos:ver", roles: ["recepcionista", "tecnico", "administrador"], orden: 2 },
  { ruta: "/mis-ordenes", grupo: "Mi cuenta", etiqueta: "Mis órdenes", icono: "inventory_2", permiso: "ordenes:aprobar", roles: ["cliente"], orden: 1 },
  { ruta: "/reportes", grupo: "Administración", etiqueta: "Reportes", icono: "bar_chart", permiso: "reportes:ver", roles: ["administrador"], orden: 1 },
  { ruta: "/catalogo", grupo: "Administración", etiqueta: "Catálogo", icono: "sell", permiso: "catalogo:editar", roles: ["administrador"], orden: 2 },
  { ruta: "/usuarios", grupo: "Administración", etiqueta: "Usuarios", icono: "manage_accounts", permiso: "usuarios:ver", roles: ["administrador"], orden: 3 },
  { ruta: "/bitacora", grupo: "Administración", etiqueta: "Bitácora de órdenes", icono: "history", permiso: "bitacora:ver", roles: ["administrador"], orden: 4 },
  { ruta: "/auditoria", grupo: "Administración", etiqueta: "Bitácora de seguridad", icono: "policy", permiso: "auditoria:ver", roles: ["administrador"], orden: 5 },
]);

function entradaDesdeModulo(entrada, fuente) {
  const ruta = entrada.ruta ?? entrada.path;
  const componenteDashboard = entrada.componente ? PANTALLAS_DASHBOARD[entrada.componente] : null;
  const Componente = componenteDashboard ?? (entrada.cargar ? lazy(entrada.cargar) : entrada.componente === "PaginaCrud" ? PaginaCrud : entrada.componente);
  return {
    ...entrada,
    ruta,
    fuente,
    Componente,
  };
}

/**
 * Ruta del personal. Algunos permisos (ordenes:ver) también los tiene el cliente
 * para su portal; por eso, además del permiso, se exige que el rol no sea cliente.
 */
function entradaDelPersonal(entrada) {
  return { ...entradaDesdeModulo(entrada, "app"), soloPersonal: true };
}

/** ¿El rol puede abrir la ruta? El permiso lo revisa aparte GuardPermiso. */
export function rolPuedeAbrir(entrada, rol) {
  if (entrada.soloPersonal && rol === "cliente") return false;
  return !entrada.roles || entrada.roles.includes(rol);
}

export const RUTAS_PUBLICAS = Object.freeze(RUTAS_AUTENTICACION.map((entrada) => entradaDesdeModulo(entrada, "publico")));
export const RUTAS_DASHBOARD_APP = Object.freeze(RUTAS_DASHBOARD.map(entradaDelPersonal));
export const RUTAS_ORDENES_APP = Object.freeze(RUTAS_ORDENES.map(entradaDelPersonal));
export const RUTAS_PORTAL_APP = Object.freeze(RUTAS_MIS_ORDENES.map((entrada) => entradaDesdeModulo(entrada, "app")));
export const RUTAS_CRUD_APP = Object.freeze(MANIFIESTO_RUTAS_CRUD.map(entradaDelPersonal));
export const RUTAS_APP = Object.freeze([
  ...RUTAS_DASHBOARD_APP,
  ...RUTAS_ORDENES_APP,
  ...RUTAS_PORTAL_APP,
  ...RUTAS_CRUD_APP,
]);

const rutasPorPath = new Map(RUTAS_APP.map((entrada) => [entrada.ruta, entrada]));

/** Devuelve solo los elementos cuyo rol y permiso coinciden con la sesión. */
export function menuPorSesion(sesion) {
  const rol = sesion?.usuario?.rol;
  if (!rol) return [];
  const ordenGrupo = new Map(GRUPOS_MENU.map((grupo, indice) => [grupo, indice]));
  return ELEMENTOS_MENU
    .filter((item) => item.roles.includes(rol) && (sesion.permisos ?? []).includes(item.permiso))
    .map((item) => ({ ...item, entrada: rutasPorPath.get(item.ruta) }))
    .filter((item) => item.entrada)
    .sort((a, b) => ordenGrupo.get(a.grupo) - ordenGrupo.get(b.grupo) || a.orden - b.orden);
}

export function inicioPorRol(rol) {
  if (rol === "tecnico") return "/tecnico";
  if (rol === "cliente") return "/mis-ordenes";
  return "/inicio";
}

/** Resuelve los marcadores de props del manifiesto CRUD con los params del router. */
export function propiedadesDeRuta(entrada, parametros = {}) {
  const propiedades = { ...(entrada.props ?? {}) };
  if (entrada.parametroId) propiedades.id = parametros[entrada.parametroId];
  return propiedades;
}

export const GRUPOS_MENU = Object.freeze(["General", "Operación", "Clientes", "Mi cuenta", "Administración"]);

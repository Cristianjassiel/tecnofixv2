// Manifiesto de rutas del flujo de órdenes del personal (F1–F5).
// Dueño: front-flujo-ordenes. Lo registra front-navegacion.
//
// Cada ruta trae:
//   id        Pantalla del documento del frontend (4.3).
//   ruta      Ruta de React Router.
//   titulo    Título de la página (pestaña del navegador y migas).
//   permiso   Permiso de la matriz 7.2 que pide la ruta (guard de Autenticación).
//   layout    «app» (LayoutApp con menú). El ticket también usa «app»: al
//             imprimir, impresion.css oculta menú, barra y botones.
//   cargar    Importación diferida de la página (exportación por defecto), para
//             usarla con React.lazy.
//   menu      Solo en las que van en el menú lateral (3.2): grupo, etiqueta,
//             ícono, orden dentro del grupo y los roles de la tabla 3.2. Ojo: en
//             «Órdenes» el permiso ordenes:ver también lo tienen técnico y
//             cliente, pero 3.2 la muestra solo a recepción y administración;
//             por eso va «roles». Cómo lo resuelve el menú lo decide Navegación.
//
// Los modales M1–M9 no son rutas: se abren desde F3.
// Nada de esto cambia sin avisar al orquestador.

export const RUTAS_ORDENES = Object.freeze([
  {
    id: "F1",
    ruta: "/ordenes/nueva",
    titulo: "Nueva orden",
    permiso: "ordenes:crear",
    layout: "app",
    cargar: () => import("./nueva/PaginaNuevaOrden.jsx"),
    menu: { grupo: "Operación", etiqueta: "Nueva orden", icono: "add_circle", orden: 1, roles: ["recepcionista", "administrador"] },
  },
  {
    id: "F2",
    ruta: "/ordenes",
    titulo: "Órdenes",
    permiso: "ordenes:ver",
    layout: "app",
    cargar: () => import("./lista/PaginaOrdenes.jsx"),
    menu: { grupo: "Operación", etiqueta: "Órdenes", icono: "receipt_long", orden: 2, roles: ["recepcionista", "administrador"] },
  },
  {
    id: "F3",
    ruta: "/ordenes/:folio",
    titulo: "Detalle de la orden",
    permiso: "ordenes:ver",
    layout: "app",
    cargar: () => import("./detalle/PaginaDetalleOrden.jsx"),
  },
  {
    id: "F4",
    ruta: "/ordenes/:folio/ticket",
    titulo: "Ticket de la orden",
    permiso: "ordenes:ver",
    layout: "app",
    cargar: () => import("./ticket/PaginaTicket.jsx"),
  },
  {
    id: "F5",
    ruta: "/tecnico",
    titulo: "Mi panel",
    permiso: "ordenes:diagnosticar",
    layout: "app",
    cargar: () => import("./tecnico/PaginaPanelTecnico.jsx"),
    menu: { grupo: "Operación", etiqueta: "Mi panel", icono: "engineering", orden: 3, roles: ["tecnico"] },
  },
]);

// Destinos de las tarjetas del dashboard (8.1): ver destinosDeEnlace.js.
export { DESTINOS_DE_INDICADORES, destinoDeIndicador } from "./destinosDeEnlace.js";
// Para armar enlaces a la lista ya filtrada desde otros módulos.
export { rutaDeLista } from "./lista/filtros.js";

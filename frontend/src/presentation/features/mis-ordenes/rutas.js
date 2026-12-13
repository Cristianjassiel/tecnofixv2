// Manifiesto de rutas del portal del cliente (F6–F9).
// Dueño: front-flujo-ordenes. Lo registra front-navegacion.
//
// Misma forma que features/ordenes/rutas.js. El portal usa el mismo LayoutApp con
// el menú mínimo del cliente (sección 9, Navegación). Las cuatro pantallas están
// diseñadas primero para 360 px.
// Nada de esto cambia sin avisar al orquestador.

export const RUTAS_MIS_ORDENES = Object.freeze([
  {
    id: "F6",
    ruta: "/mis-ordenes",
    titulo: "Mis órdenes",
    permiso: "ordenes:ver",
    layout: "app",
    cargar: () => import("./PaginaMisOrdenes.jsx"),
    // 3.2: el elemento del menú usa ordenes:aprobar, que solo tiene el cliente.
    menu: { grupo: "Mi cuenta", etiqueta: "Mis órdenes", icono: "inventory_2", orden: 1, permiso: "ordenes:aprobar", roles: ["cliente"] },
  },
  {
    id: "F7",
    ruta: "/mis-ordenes/:folio",
    titulo: "Seguimiento de mi orden",
    permiso: "ordenes:ver",
    layout: "app",
    cargar: () => import("./PaginaSeguimiento.jsx"),
  },
  {
    id: "F8",
    ruta: "/mis-ordenes/:folio/cotizacion",
    titulo: "Revisar cotización",
    permiso: "ordenes:aprobar",
    layout: "app",
    cargar: () => import("./PaginaCotizacion.jsx"),
  },
  {
    id: "F9",
    ruta: "/mis-ordenes/:folio/calificar",
    titulo: "Calificar servicio",
    permiso: "ordenes:calificar",
    layout: "app",
    cargar: () => import("./PaginaCalificar.jsx"),
  },
]);

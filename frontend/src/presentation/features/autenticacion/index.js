// Módulo de autenticación: lo que publica para los demás. Dueño: front-autenticacion.
//
//   import { useSesion, GuardPermiso, RUTAS_AUTENTICACION } from "../autenticacion";
//
// Navegación:
//   - <ProveedorDeSesion> envuelve el router (dentro de <ProveedorDeCasosDeUso>).
//   - RUTAS_AUTENTICACION: P1 a P5 en LayoutPublico, sin guard.
//   - <GuardSesion> para todas las rutas privadas y <GuardPermiso permiso="..."
//     sinPermiso={<E1 />}> en cada ruta con permiso. Sin children dibujan <Outlet />.
//   - «/»: redirige según useSesion().rol (tabla 3.1). P1 navega a «/» cuando no
//     hay ruta de regreso.
//   - Cerrar sesión en el menú: useCerrarSesion().
//   - Ruta de regreso: /login?regreso=<ruta>. rutaDeLoginCon(ruta) la arma y
//     leerRutaDeRegreso(search) la lee validada (solo rutas internas).
//
// Flujo de órdenes, CRUD y Dashboard:
//   - useSesion(): usuario, rol, permisos, puede(permiso), cargando...
//     (forma completa en sesion/ProveedorDeSesion.jsx).
//   - Pruebas: <ProveedorDeSesionDePrueba rol="tecnico"> y sesionDePrueba(rol).

export {
  ProveedorDeSesion,
  ProveedorDeSesionDePrueba,
  crearAlmacenDeSesionDePrueba,
  sesionDePrueba,
  useCerrarSesion,
  useSesion,
} from "./sesion/ProveedorDeSesion.jsx";
export { ESTADOS_SESION, MOTIVOS_SIN_SESION, crearAlmacenDeSesion } from "./sesion/almacenDeSesion.js";
export {
  PARAMETRO_REGRESO,
  RUTA_INICIAR_SESION,
  RUTA_INICIO,
  destinoTrasIniciarSesion,
  esRutaDeRegresoSegura,
  leerRutaDeRegreso,
  rutaDeLoginCon,
} from "./sesion/rutaDeRegreso.js";
export { CargandoSesion, GuardPermiso, GuardSesion } from "./guards/Guards.jsx";
export { DECISIONES, decidirAcceso, destinoSinSesion } from "./guards/decidirAcceso.js";
export { RUTAS_AUTENTICACION } from "./rutas.js";

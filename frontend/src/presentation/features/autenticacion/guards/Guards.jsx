// Guards de sesión y de permisos. Dueño: front-autenticacion.
// Los aplica Navegación en el router (frontend 9). Funcionan igual si la ruta
// se abre escribiendo la dirección a mano: al cargar, el proveedor pregunta a
// la API por la sesión y el guard espera esa respuesta antes de decidir.
//
// Uso (dentro del router y de <ProveedorDeSesion>):
//
//   // Todas las rutas privadas, una sola vez (por ejemplo, en el elemento de LayoutApp):
//   <GuardSesion><LayoutApp /></GuardSesion>          // o como elemento con <Outlet />
//
//   // Cada ruta con permiso:
//   <GuardPermiso permiso="ordenes:crear" sinPermiso={<PantallaSinPermiso />}>
//     <PantallaNuevaOrden />
//   </GuardPermiso>
//
// - GuardSesion: sin sesión → <Navigate> a /login?regreso=<ruta pedida>
//   (sin «regreso» si la persona cerró sesión). Mientras la API no responde,
//   muestra «cargando». Si la consulta falló (sin conexión), muestra
//   «pantallaError» (Navegación puede pasar E4) con la opción de reintentar.
// - GuardPermiso: con sesión y sin el permiso → muestra «sinPermiso» (E1, de
//   Navegación) en la misma dirección. Sin sesión, se comporta como GuardSesion,
//   así que también protege si se usa solo.
// - Sin «children», ambos dibujan <Outlet /> (para usarlos como elemento de ruta).

import { Navigate, Outlet, useLocation } from "react-router";

import { Aviso, EstadoError, IndicadorCarga } from "../../../components/ui/index.js";
import { MENSAJES_ERROR } from "../../../../domain/entidades/errores.js";
import { useSesion } from "../sesion/ProveedorDeSesion.jsx";
import { DECISIONES, decidirAcceso, destinoSinSesion } from "./decidirAcceso.js";

/** Lo que se muestra mientras la API responde por la sesión. */
export function CargandoSesion() {
  return <IndicadorCarga texto="Revisando tu sesión…" className="min-h-40" />;
}

function ErrorDeSesion({ alReintentar }) {
  return (
    <EstadoError
      icono="cloud_off"
      titulo="No pudimos revisar tu sesión"
      mensaje={MENSAJES_ERROR.SIN_CONEXION}
      alReintentar={alReintentar}
    />
  );
}

function SinPermisoPorDefecto() {
  return <Aviso variante="peligro">{MENSAJES_ERROR.SIN_PERMISO}</Aviso>;
}

function Guard({ permiso, sinPermiso, pantallaError, children }) {
  const sesion = useSesion();
  const ubicacion = useLocation();
  const decision = decidirAcceso(sesion, permiso);

  switch (decision) {
    case DECISIONES.esperar:
      return <CargandoSesion />;
    case DECISIONES.error:
      return pantallaError ?? <ErrorDeSesion alReintentar={sesion.recargar} />;
    case DECISIONES.iniciarSesion:
      return <Navigate to={destinoSinSesion(ubicacion, sesion.motivo)} replace />;
    case DECISIONES.sinPermiso:
      return sinPermiso ?? <SinPermisoPorDefecto />;
    default:
      return children ?? <Outlet />;
  }
}

/**
 * Deja pasar solo con sesión válida.
 * @param {{pantallaError?: any, children?: any}} propiedades
 */
export function GuardSesion({ pantallaError, children }) {
  return <Guard pantallaError={pantallaError}>{children}</Guard>;
}

/**
 * Deja pasar solo con sesión y con el permiso (o todos los permisos de la lista).
 * @param {{permiso: string|string[], sinPermiso?: any, pantallaError?: any, children?: any}} propiedades
 */
export function GuardPermiso({ permiso, sinPermiso, pantallaError, children }) {
  if (!permiso || (Array.isArray(permiso) && permiso.length === 0)) {
    throw new Error("GuardPermiso necesita «permiso». Para pedir solo sesión, usa GuardSesion.");
  }
  return (
    <Guard permiso={permiso} sinPermiso={sinPermiso} pantallaError={pantallaError}>
      {children}
    </Guard>
  );
}

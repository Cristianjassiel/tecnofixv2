// Proveedor de la sesión y useSesion(). Dueño: front-autenticacion.
//
// Uso en una pantalla (flujo de órdenes, CRUD, dashboard, navegación):
//
//   import { useSesion } from "../autenticacion";
//   const { usuario, rol, puede, cargando } = useSesion();
//   {puede("ordenes:crear") && <Boton>Nueva orden</Boton>}
//
// useSesion() devuelve:
//   estado      "cargando" | "conSesion" | "sinSesion" | "error"
//   cargando    true mientras la API no responde GET /api/auth/me/
//   conSesion   true si hay sesión válida
//   motivo      sin sesión: "inicial" | "cierre" | "vencida" (null con sesión)
//   error       ErrorApi si la consulta de la sesión falló (estado "error")
//   sesion      la Sesion del contrato tal cual: { usuario, permisos, expiraEn }
//   usuario     { id, nombre, correo, rol } o null
//   rol         "cliente" | "recepcionista" | "tecnico" | "administrador" | null
//   permisos    lista «entidad:accion» que manda la API ([] sin sesión)
//   expiraEn    fecha ISO del vencimiento, o null
//   puede(p)    ¿la sesión trae el permiso p? (false sin sesión)
//   iniciarSesion(credenciales), cerrarSesion(), recargar()
//
// Los botones de una orden NO salen de puede(): salen de accionesPermitidas
// (AGENTS.md). puede() es para mostrar u ocultar secciones y botones generales.
// El guard y puede() son comodidad: la seguridad real es del backend.
//
// Montaje (lo hace Navegación en App.jsx), dentro de <ProveedorDeCasosDeUso>:
//   <ProveedorDeSesion> <RouterProvider .../> </ProveedorDeSesion>
// No necesita el router: los guards (dentro del router) hacen las redirecciones.
//
// En pruebas: <ProveedorDeSesionDePrueba rol="tecnico"> ... </ProveedorDeSesionDePrueba>
// no necesita casos de uso ni API.

import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { permisosDelRol } from "../../../../domain/auth/permisos.js";
import { CODIGOS_ERROR, crearErrorApi } from "../../../../domain/entidades/errores.js";
import { useCasosDeUso } from "../../../../composicion/ProveedorDeCasosDeUso.jsx";
import { ESTADOS_SESION, crearAlmacenDeSesion, vistaDeSesion } from "./almacenDeSesion.js";

const ContextoDeSesion = createContext(null);

/** Conecta un almacén ya creado con React. */
function ProveedorConAlmacen({ almacen, children }) {
  const estado = useSyncExternalStore(almacen.suscribir, almacen.obtener, almacen.obtener);
  const valor = useMemo(
    () => ({
      ...vistaDeSesion(estado),
      iniciarSesion: almacen.iniciarSesion,
      cerrarSesion: almacen.cerrarSesion,
      recargar: almacen.cargar,
    }),
    [estado, almacen],
  );
  return <ContextoDeSesion.Provider value={valor}>{children}</ContextoDeSesion.Provider>;
}

/**
 * Proveedor de la sesión de la aplicación.
 * Al montarse pregunta a la API por la sesión y se suscribe al aviso de sesión
 * vencida de los casos de uso.
 * @param {{almacen?: ReturnType<typeof crearAlmacenDeSesion>, children: any}} propiedades
 *   «almacen» solo para pruebas; si no se da, se arma con casosDeUso.sesion.
 */
export function ProveedorDeSesion({ almacen: almacenDado, children }) {
  const { sesion: casosDeSesion } = useCasosDeUso();
  const [almacen] = useState(() => almacenDado ?? crearAlmacenDeSesion(casosDeSesion));

  useEffect(() => {
    almacen.cargar();
  }, [almacen]);

  useEffect(() => casosDeSesion.alExpirarSesion(() => almacen.marcarVencida()), [casosDeSesion, almacen]);

  return <ProveedorConAlmacen almacen={almacen}>{children}</ProveedorConAlmacen>;
}

/** El estado de la sesión y sus acciones. Debe usarse dentro de <ProveedorDeSesion>. */
export function useSesion() {
  const valor = useContext(ContextoDeSesion);
  if (!valor) {
    throw new Error("useSesion debe usarse dentro de <ProveedorDeSesion> (o <ProveedorDeSesionDePrueba> en pruebas).");
  }
  return valor;
}

/**
 * Cierre de sesión para el botón que pone Navegación en el menú.
 *   const { cerrarSesion, cerrando, error } = useCerrarSesion();
 *   <ElementoMenu onClick={cerrarSesion} ...>Cerrar sesión</ElementoMenu>
 * Al terminar, el guard de sesión lleva a /login (sin ruta de regreso). Si el
 * backend no respondió, la sesión sigue y «error» trae el ErrorApi para avisar.
 */
export function useCerrarSesion() {
  const { cerrarSesion } = useSesion();
  const [cerrando, setCerrando] = useState(false);
  const [error, setError] = useState(null);
  async function cerrar() {
    if (cerrando) return;
    setCerrando(true);
    setError(null);
    try {
      await cerrarSesion();
    } catch (falla) {
      setError(falla);
    } finally {
      setCerrando(false);
    }
  }
  return { cerrarSesion: cerrar, cerrando, error };
}

// ---------------------------------------------------------------- Para pruebas

const USUARIOS_DE_PRUEBA = Object.freeze({
  administrador: { id: 1, nombre: "Roberto Hernández Ruiz", correo: "roberto@tecnofix.mx", rol: "administrador" },
  recepcionista: { id: 2, nombre: "Ana Ramírez Soto", correo: "ana@tecnofix.mx", rol: "recepcionista" },
  tecnico: { id: 3, nombre: "Luis Pérez Gómez", correo: "luis@tecnofix.mx", rol: "tecnico" },
  cliente: { id: 5, nombre: "María López Hernández", correo: "maria@example.com", rol: "cliente" },
});

/**
 * Sesión con la forma del contrato para un rol, con los permisos de la matriz.
 * Solo para pruebas.
 */
export function sesionDePrueba(rol, { usuario, permisos, expiraEn = "2026-12-09T20:00:00-06:00" } = {}) {
  return {
    usuario: { ...(USUARIOS_DE_PRUEBA[rol] ?? { id: 99, nombre: "Usuario de prueba", correo: "prueba@tecnofix.mx", rol }), ...usuario },
    permisos: permisos ?? permisosDelRol(rol),
    expiraEn,
  };
}

/**
 * Almacén fijo para pruebas: sin API. Con «rol» queda con sesión; sin rol,
 * sin sesión. «estado» permite probar "cargando" o "error".
 */
export function crearAlmacenDeSesionDePrueba({ rol = null, sesion, estado, motivo = null, ...opciones } = {}) {
  const sesionInicial = sesion ?? (rol ? sesionDePrueba(rol, opciones) : null);
  const estadoInicial = {
    estado: estado ?? (sesionInicial ? ESTADOS_SESION.conSesion : ESTADOS_SESION.sinSesion),
    sesion: sesionInicial,
    motivo: sesionInicial ? null : motivo ?? "inicial",
    error: null,
  };
  const almacen = crearAlmacenDeSesion(
    {
      obtenerSesion: async () => {
        if (sesionInicial) return sesionInicial;
        throw crearErrorApi(CODIGOS_ERROR.SESION_EXPIRADA);
      },
      iniciarSesion: async () => sesionInicial ?? sesionDePrueba("recepcionista"),
      cerrarSesion: async () => null,
    },
    { estadoInicial },
  );
  return almacen;
}

/**
 * Proveedor de sesión para pruebas de cualquier módulo. No pregunta a la API.
 *   <ProveedorDeSesionDePrueba rol="cliente">...</ProveedorDeSesionDePrueba>
 *   <ProveedorDeSesionDePrueba permisos={["ordenes:ver"]} rol="tecnico">...
 *   <ProveedorDeSesionDePrueba estado="cargando">...
 */
export function ProveedorDeSesionDePrueba({ almacen, children, ...opciones }) {
  const [elegido] = useState(() => almacen ?? crearAlmacenDeSesionDePrueba(opciones));
  return <ProveedorConAlmacen almacen={elegido}>{children}</ProveedorConAlmacen>;
}

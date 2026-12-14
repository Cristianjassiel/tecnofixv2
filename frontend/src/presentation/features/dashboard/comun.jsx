import { useCallback, useEffect, useRef, useState } from "react";
import { puede } from "../../../domain/auth/permisos.js";
import { hoyEnMexico } from "../../../domain/rules/fechas.js";
import {
  formatearFechaCorta,
  formatearFechaHora,
  formatearRelativo,
} from "../../../utils/formatos.js";

export const RUTAS_DASHBOARD = Object.freeze([
  { id: "inicio", path: "/inicio", permiso: "dashboard:ver", roles: ["administrador", "recepcionista"], componente: "DashboardInicio" },
  { id: "reportes", path: "/reportes", permiso: "reportes:ver", roles: ["administrador"], componente: "DashboardReportes" },
  { id: "bitacora-ordenes", path: "/bitacora", permiso: "bitacora:ver", roles: ["administrador"], componente: "BitacoraOrdenes" },
  { id: "bitacora-seguridad", path: "/auditoria", permiso: "auditoria:ver", roles: ["administrador"], componente: "BitacoraSeguridad" },
]);

export function rolDeSesion(sesion) {
  return sesion?.usuario?.rol ?? null;
}

export function AccesoDashboard({ sesion, permiso, roles, children }) {
  const rol = rolDeSesion(sesion);
  if (!rol || (roles && !roles.includes(rol)) || !puede(sesion?.permisos, permiso)) {
    return <section className="mx-auto w-full max-w-6xl p-4" aria-labelledby="acceso-denegado-titulo">
      <h1 id="acceso-denegado-titulo" className="text-2xl font-bold text-texto">Acceso no disponible</h1>
      <p role="alert" className="mt-3 rounded-md border border-advertencia bg-advertencia-suave p-4 text-advertencia-fuerte">Tu sesión no tiene permiso para consultar esta pantalla.</p>
    </section>;
  }
  return children;
}

const ETIQUETAS_CAMPO = {
  folio: "Folio", usuario: "ID de usuario", estado: "Estado nuevo", accion: "Acción",
  desde: "Desde", hasta: "Hasta", q: "Búsqueda", periodo: "Periodo", formato: "Formato",
};

/** 400: la API explica qué corregir; ese texto se muestra tal cual. */
export function esErrorDeValidacion(error) {
  return error?.estadoHttp === 400 || error?.codigo === "VALIDACION";
}

/** Mensaje del error y, si los hay, los errores por campo que mandó la API. */
export function DetalleError({ mensaje, errores }) {
  const porCampo = Object.entries(errores ?? {});
  return <>
    <p>{mensaje}</p>
    {porCampo.length > 0 && <ul className="mt-1 list-disc pl-5">{porCampo.map(([campo, texto]) => <li key={campo}>{campo === "general" ? texto : `${ETIQUETAS_CAMPO[campo] ?? campo}: ${texto}`}</li>)}</ul>}
  </>;
}

export function EstadoOperacion({ estado, error, reintentar, vacio }) {
  if (estado === "cargando") return <p className="rounded-md border border-borde bg-superficie p-4 text-texto-secundario" role="status" aria-live="polite">Cargando información…</p>;
  if (estado === "error") {
    const mensaje = error?.estadoHttp === 401 || error?.codigo === "SESION_EXPIRADA"
      ? "Tu sesión terminó. Inicia sesión de nuevo."
      : error?.estadoHttp === 403 || error?.codigo === "SIN_PERMISO"
        ? "No tienes permiso para consultar esta información."
        : (esErrorDeValidacion(error) && error.mensaje) || "No se pudo cargar la información. Inténtalo de nuevo.";
    return <div className="space-y-2 rounded-md border border-peligro bg-peligro-suave p-4 text-peligro-fuerte" role="alert"><div><DetalleError mensaje={mensaje} errores={esErrorDeValidacion(error) ? error.errores : undefined} /></div>{reintentar && <button type="button" onClick={reintentar} className="rounded-md border border-peligro px-3 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco">Reintentar</button>}</div>;
  }
  if (estado === "vacio") return <p className="rounded-md border border-dashed border-borde-fuerte bg-superficie p-6 text-center text-texto-secundario">{vacio ?? "No hay información para mostrar."}</p>;
  return null;
}

export function BotonActualizar({ alActualizar, cargando }) {
  return <button
    type="button"
    onClick={alActualizar}
    disabled={cargando}
    aria-label="Actualizar bitácora"
    className="min-h-11 rounded-md border border-borde-fuerte bg-superficie px-4 py-2 font-semibold text-texto hover:border-primario focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco disabled:cursor-not-allowed disabled:opacity-60"
  >
    {cargando ? "Actualizando…" : "Actualizar"}
  </button>;
}

export function useActualizarAlVolver(cargar) {
  useEffect(() => {
    const actualizarSiVisible = () => {
      if (document.visibilityState === "visible") void cargar();
    };
    window.addEventListener("focus", actualizarSiVisible);
    document.addEventListener("visibilitychange", actualizarSiVisible);
    return () => {
      window.removeEventListener("focus", actualizarSiVisible);
      document.removeEventListener("visibilitychange", actualizarSiVisible);
    };
  }, [cargar]);
}

export function useCarga(operacion, dependencias = []) {
  const [estado, setEstado] = useState("cargando");
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const solicitudActiva = useRef(0);
  const cargar = useCallback(async () => {
    const solicitud = ++solicitudActiva.current;
    setEstado("cargando");
    setError(null);
    try {
      const resultado = await operacion();
      if (solicitud === solicitudActiva.current) {
        setDatos(resultado);
        setEstado("listo");
      }
    } catch (fallo) {
      if (solicitud === solicitudActiva.current) {
        setError(fallo);
        setEstado("error");
      }
    }
  // La operación se recrea al cambiar los parámetros capturados.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencias);
  useEffect(() => {
    void cargar();
    return () => { solicitudActiva.current += 1; };
  }, [cargar]);
  return { estado, datos, error, cargar };
}

export function RangoFechas({ desde, hasta, alCambiar, errores = {}, deshabilitado = false }) {
  return <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
    {["desde", "hasta"].map((campo) => <label key={campo} className="grid gap-1 text-sm font-medium text-texto">{campo === "desde" ? "Desde" : "Hasta"}<input className="min-h-11 rounded-md border border-borde-fuerte bg-superficie px-3 text-base font-normal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco" type="date" value={campo === "desde" ? desde : hasta} max={hoyEnMexico()} disabled={deshabilitado} aria-invalid={Boolean(errores[campo])} aria-describedby={errores[campo] ? `${campo}-error` : undefined} onChange={(e) => alCambiar(campo, e.target.value)} />{errores[campo] && <span id={`${campo}-error`} className="font-normal text-peligro-fuerte">{errores[campo]}</span>}</label>)}
  </div>;
}

export const fechaHora = formatearFechaHora;
export const fecha = formatearFechaCorta;
export const relativa = formatearRelativo;
export function valorFecha(valor) { return valor; }

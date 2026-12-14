import { useState } from "react";
import { Link } from "react-router";
import { Paginacion, Tabla } from "../../components/ui/index.js";
import BadgeEstado from "../../components/ui/taller/BadgeEstado.jsx";
import { ETIQUETAS_ESTADO_ORDEN, formatearFechaHora } from "../../../utils/formatos.js";
import { AccesoDashboard, BotonActualizar, EstadoOperacion, useActualizarAlVolver, useCarga } from "./comun.jsx";

// Las claves son los parámetros de GET /api/bitacora/ (docs/api/openapi.yaml).
const INICIALES = { folio: "", usuario: "", estado: "", desde: "", hasta: "" };

export function prepararFiltrosBitacoraOrdenes(valores) {
  return Object.fromEntries(Object.entries(valores).filter(([, valor]) => valor !== ""));
}

export function BitacoraOrdenes({ casosDeUso, sesion }) {
  const [valores, setValores] = useState(INICIALES);
  const [filtros, setFiltros] = useState({});
  const [pagina, setPagina] = useState(1);
  const carga = useCarga(() => casosDeUso.bitacoras.listarBitacora({ ...prepararFiltrosBitacoraOrdenes(filtros), pagina, porPagina: 20 }), [casosDeUso, filtros, pagina]);
  useActualizarAlVolver(carga.cargar);
  const cambiar = (campo, valor) => setValores((anterior) => ({ ...anterior, [campo]: valor }));
  const aplicar = (evento) => {
    evento.preventDefault();
    setFiltros(prepararFiltrosBitacoraOrdenes(valores));
    setPagina(1);
  };
  const limpiar = () => { setValores(INICIALES); setFiltros({}); setPagina(1); };
  const datos = carga.datos ?? { items: [], total: 0, pagina, porPagina: 20 };
  const columnas = [
    { clave: "fecha", titulo: "Fecha y hora", movil: true, celda: (fila) => <time dateTime={fila.fecha}>{formatearFechaHora(fila.fecha)}</time> },
    { clave: "folio", titulo: "Folio", movil: true, celda: (fila) => <Link className="font-semibold text-primario underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco" to={`/ordenes/${fila.folio}`}>#{fila.folio}</Link> },
    { clave: "estado", titulo: "Cambio de estado", celda: (fila) => <span className="flex flex-wrap items-center gap-1"><BadgeEstado estado={fila.estadoAnterior} etiqueta={fila.estadoAnterior == null ? "Inicio" : undefined} /><span aria-hidden="true">→</span><span className="sr-only">cambió a</span><BadgeEstado estado={fila.estadoNuevo} /></span> },
    { clave: "usuario", titulo: "Usuario", celda: (fila) => fila.usuario?.nombre ?? "—" },
    { clave: "comentario", titulo: "Comentario", celda: (fila) => fila.comentario || "—" },
  ];

  return <AccesoDashboard sesion={sesion} permiso="bitacora:ver" roles={["administrador"]}>
    <section className="mx-auto w-full max-w-7xl space-y-5 p-4 md:p-6" aria-labelledby="bitacora-ordenes-titulo">
      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between"><div><p className="text-sm font-semibold uppercase tracking-wide text-primario">Consulta de actividad</p><h1 id="bitacora-ordenes-titulo" className="text-3xl font-bold text-texto">Bitácora de órdenes</h1><p className="mt-1 text-texto-secundario">Solo lectura. Los movimientos más recientes aparecen primero.</p></div><BotonActualizar alActualizar={carga.cargar} cargando={carga.estado === "cargando"} /></header>
      <form onSubmit={aplicar} className="grid grid-cols-1 gap-3 rounded-lg border border-borde bg-superficie p-4 md:grid-cols-2 lg:grid-cols-3" aria-label="Filtrar bitácora de órdenes">
        <label className="grid min-w-0 gap-1 text-sm font-medium">Folio<input inputMode="numeric" className="min-h-11 w-full min-w-0 rounded-md border border-borde-fuerte px-3 font-normal" value={valores.folio} onChange={(e) => cambiar("folio", e.target.value)} /></label>
        <label className="grid min-w-0 gap-1 text-sm font-medium">ID de usuario<input inputMode="numeric" className="min-h-11 w-full min-w-0 rounded-md border border-borde-fuerte px-3 font-normal" value={valores.usuario} onChange={(e) => cambiar("usuario", e.target.value)} /></label>
        <label className="grid min-w-0 gap-1 text-sm font-medium">Estado nuevo<select className="min-h-11 w-full min-w-0 rounded-md border border-borde-fuerte bg-superficie px-3 font-normal" value={valores.estado} onChange={(e) => cambiar("estado", e.target.value)}><option value="">Todos</option>{Object.entries(ETIQUETAS_ESTADO_ORDEN).map(([estado, etiqueta]) => <option key={estado} value={estado}>{etiqueta}</option>)}</select></label>
        {["desde", "hasta"].map((campo) => <label key={campo} className="grid min-w-0 gap-1 text-sm font-medium">{campo === "desde" ? "Desde" : "Hasta"}<input type="date" className="min-h-11 w-full min-w-0 rounded-md border border-borde-fuerte px-3 font-normal" value={valores[campo]} onChange={(e) => cambiar(campo, e.target.value)} /></label>)}
        <div className="flex flex-col gap-2 md:col-span-2 lg:col-span-3 md:flex-row"><button type="submit" className="min-h-11 rounded-md bg-primario px-4 py-2 font-semibold text-superficie">Aplicar filtros</button><button type="button" onClick={limpiar} className="min-h-11 rounded-md border border-borde-fuerte bg-superficie px-4 py-2 font-semibold">Limpiar</button></div>
      </form>
      <EstadoOperacion estado={carga.estado} error={carga.error} reintentar={carga.cargar} vacio="No hay movimientos que coincidan con esos filtros." />
      {carga.estado === "listo" && <><Tabla titulo="Movimientos de órdenes" columnas={columnas} filas={datos.items ?? []} claveFila={(fila) => fila.id} vacio="No hay movimientos que coincidan con esos filtros." /><Paginacion total={datos.total} pagina={datos.pagina} porPagina={datos.porPagina} alCambiar={setPagina} /></>}
    </section>
  </AccesoDashboard>;
}

export default BitacoraOrdenes;

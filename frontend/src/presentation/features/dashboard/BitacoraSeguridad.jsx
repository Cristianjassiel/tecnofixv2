import { useState } from "react";
import { Modal, Paginacion, Tabla } from "../../components/ui/index.js";
import Icono from "../../components/ui/Icono.jsx";
import { ICONOS_ACCION_AUDITORIA } from "../../components/ui/iconos.js";
import { ETIQUETAS_ACCION_AUDITORIA, etiquetaAccionAuditoria, formatearFechaHora } from "../../../utils/formatos.js";
import { AccesoDashboard, BotonActualizar, EstadoOperacion, useActualizarAlVolver, useCarga } from "./comun.jsx";

const INICIALES = { accion: "", usuario: "", desde: "", hasta: "", q: "" };

export function prepararFiltrosBitacoraSeguridad(valores) {
  return Object.fromEntries(Object.entries(valores).filter(([, valor]) => valor !== ""));
}

export function BitacoraSeguridad({ casosDeUso, sesion }) {
  const [valores, setValores] = useState(INICIALES);
  const [filtros, setFiltros] = useState({});
  const [pagina, setPagina] = useState(1);
  const [seleccionado, setSeleccionado] = useState(null);
  const carga = useCarga(() => casosDeUso.bitacoras.listarAuditoria({ ...prepararFiltrosBitacoraSeguridad(filtros), pagina, porPagina: 20 }), [casosDeUso, filtros, pagina]);
  useActualizarAlVolver(carga.cargar);
  const cambiar = (campo, valor) => setValores((anterior) => ({ ...anterior, [campo]: valor }));
  const aplicar = (evento) => { evento.preventDefault(); setFiltros(prepararFiltrosBitacoraSeguridad(valores)); setPagina(1); };
  const limpiar = () => { setValores(INICIALES); setFiltros({}); setPagina(1); };
  const datos = carga.datos ?? { items: [], total: 0, pagina, porPagina: 20 };
  const columnas = [
    { clave: "fecha", titulo: "Fecha y hora", movil: true, celda: (fila) => <time dateTime={fila.fecha}>{formatearFechaHora(fila.fecha)}</time> },
    { clave: "accion", titulo: "Acción", movil: true, celda: (fila) => <span className="inline-flex items-center gap-2"><Icono nombre={ICONOS_ACCION_AUDITORIA[fila.accion] ?? "shield"} aria-hidden="true" />{etiquetaAccionAuditoria(fila.accion)}</span> },
    { clave: "usuario", titulo: "Usuario", celda: (fila) => fila.usuario?.nombre ?? fila.usuarioTexto ?? "—" },
    { clave: "objeto", titulo: "Objeto", celda: (fila) => [fila.objetoTipo, fila.objetoId].filter(Boolean).join(" # ") || "—" },
    { clave: "ip", titulo: "IP", celda: (fila) => fila.ip ?? "—" },
  ];
  return <AccesoDashboard sesion={sesion} permiso="auditoria:ver" roles={["administrador"]}>
    <section className="mx-auto w-full max-w-7xl space-y-5 p-4 md:p-6" aria-labelledby="auditoria-titulo">
      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between"><div><p className="text-sm font-semibold uppercase tracking-wide text-primario">Consulta de seguridad</p><h1 id="auditoria-titulo" className="text-3xl font-bold text-texto">Bitácora de seguridad</h1><p className="mt-1 text-texto-secundario">Solo lectura. El detalle muestra los datos anteriores y posteriores al cambio cuando existen.</p></div><BotonActualizar alActualizar={carga.cargar} cargando={carga.estado === "cargando"} /></header>
      <form onSubmit={aplicar} className="grid grid-cols-1 gap-3 rounded-lg border border-borde bg-superficie p-4 md:grid-cols-2 lg:grid-cols-3" aria-label="Filtrar bitácora de seguridad">
        <label className="grid min-w-0 gap-1 text-sm font-medium">Acción<select className="min-h-11 w-full min-w-0 rounded-md border border-borde-fuerte bg-superficie px-3 font-normal" value={valores.accion} onChange={(e) => cambiar("accion", e.target.value)}><option value="">Todas</option>{Object.entries(ETIQUETAS_ACCION_AUDITORIA).map(([accion, etiqueta]) => <option key={accion} value={accion}>{etiqueta}</option>)}</select></label>
        <label className="grid min-w-0 gap-1 text-sm font-medium">ID de usuario<input inputMode="numeric" className="min-h-11 w-full min-w-0 rounded-md border border-borde-fuerte px-3 font-normal" value={valores.usuario} onChange={(e) => cambiar("usuario", e.target.value)} /></label>
        {["desde", "hasta"].map((campo) => <label key={campo} className="grid min-w-0 gap-1 text-sm font-medium">{campo === "desde" ? "Desde" : "Hasta"}<input type="date" className="min-h-11 w-full min-w-0 rounded-md border border-borde-fuerte px-3 font-normal" value={valores[campo]} onChange={(e) => cambiar(campo, e.target.value)} /></label>)}
        <label className="grid min-w-0 gap-1 text-sm font-medium">Búsqueda<input maxLength={100} className="min-h-11 w-full min-w-0 rounded-md border border-borde-fuerte px-3 font-normal" value={valores.q} onChange={(e) => cambiar("q", e.target.value)} /></label>
        <div className="flex flex-col gap-2 md:col-span-2 lg:col-span-3 md:flex-row"><button type="submit" className="min-h-11 rounded-md bg-primario px-4 py-2 font-semibold text-superficie">Aplicar filtros</button><button type="button" onClick={limpiar} className="min-h-11 rounded-md border border-borde-fuerte bg-superficie px-4 py-2 font-semibold">Limpiar</button></div>
      </form>
      <EstadoOperacion estado={carga.estado} error={carga.error} reintentar={carga.cargar} vacio="No hay eventos que coincidan con esos filtros." />
      {carga.estado === "listo" && <><Tabla titulo="Eventos de seguridad" columnas={columnas} filas={datos.items ?? []} claveFila={(fila) => fila.id} acciones={(fila) => <button type="button" className="font-semibold text-primario underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco" onClick={() => setSeleccionado(fila)}>Ver detalle</button>} vacio="No hay eventos que coincidan con esos filtros." /><Paginacion total={datos.total} pagina={datos.pagina} porPagina={datos.porPagina} alCambiar={setPagina} /></>}
      <Modal abierto={Boolean(seleccionado)} alCerrar={() => setSeleccionado(null)} titulo="Detalle del evento de seguridad" descripcion={seleccionado ? `${etiquetaAccionAuditoria(seleccionado.accion)} · ${formatearFechaHora(seleccionado.fecha)}` : undefined} tamano="lg">
        {seleccionado && <div className="space-y-4"><dl className="grid grid-cols-1 gap-3 md:grid-cols-2"><div><dt className="font-semibold">Usuario</dt><dd>{seleccionado.usuario?.nombre ?? seleccionado.usuarioTexto ?? "—"}</dd></div><div><dt className="font-semibold">Objeto</dt><dd>{[seleccionado.objetoTipo, seleccionado.objetoId].filter(Boolean).join(" # ") || "—"}</dd></div><div><dt className="font-semibold">Dirección IP</dt><dd>{seleccionado.ip ?? "—"}</dd></div></dl><section aria-label="Cambios registrados" className="grid grid-cols-1 gap-3 md:grid-cols-2">{["antes", "despues"].map((parte) => <div key={parte} className="min-w-0 rounded-md border border-borde p-3"><h3 className="font-semibold">{parte === "antes" ? "Antes" : "Después"}</h3><pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words text-sm">{seleccionado.detalle?.[parte] == null ? "—" : JSON.stringify(seleccionado.detalle[parte], null, 2)}</pre></div>)}</section></div>}
      </Modal>
    </section>
  </AccesoDashboard>;
}

export default BitacoraSeguridad;

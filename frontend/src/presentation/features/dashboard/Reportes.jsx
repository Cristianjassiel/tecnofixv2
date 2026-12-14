import { useState } from 'react';
import { Tarjeta } from '../../components/ui/index.js';
import {
  ETIQUETAS_TIPO_EQUIPO, etiquetaCategoriaFalla, etiquetaMetodoPago, etiquetaTipoEquipo,
  formatearDias, formatearDinero, fechaIsoEnMexico,
} from '../../../utils/formatos.js';
import { FORMULARIO_PERIODO_REPORTES } from '../../../domain/rules/formularios.js';
import { validarFormulario, valoresIniciales } from '../../../domain/rules/validar.js';
import { AccesoDashboard, DetalleError, EstadoOperacion, esErrorDeValidacion, RangoFechas, fecha, useCarga } from './comun.jsx';
import { GraficaAccesible, COLORES } from './Graficas.jsx';

const REPORTES = [
  { id: 'ordenes-por-tecnico', api: 'ordenesPorTecnico', etiqueta: 'Órdenes por técnico' },
  { id: 'tiempo-promedio', api: 'tiempoPromedio', etiqueta: 'Tiempo promedio' },
  { id: 'ingresos', api: 'ingresos', etiqueta: 'Ingresos' },
  { id: 'fallas-frecuentes', api: 'fallasFrecuentes', etiqueta: 'Fallas frecuentes' },
];

export function validarPeriodoReporte(periodo) {
  return validarFormulario(FORMULARIO_PERIODO_REPORTES, periodo);
}

export function solicitarArchivoReporte(casosDeUso, nombreReporte, periodo, formato) {
  return casosDeUso.reportes.descargarReporte(nombreReporte, { ...periodo, formato });
}

function TablaDatos({ titulo, columnas, filas }) {
  return <div className="max-w-full overflow-x-auto rounded-lg border border-borde bg-superficie">
    <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
      <caption className="sr-only">{titulo}</caption>
      <thead className="bg-neutral-suave"><tr>{columnas.map(c => <th key={c.id} scope="col" className="border-b border-borde px-3 py-2 font-semibold">{c.etiqueta}</th>)}</tr></thead>
      <tbody>{filas.length ? filas.map((fila, i) => <tr key={fila.id ?? i} className="border-b border-borde last:border-0">{columnas.map(c => <td key={c.id} className="px-3 py-2">{c.render ? c.render(fila) : (fila[c.id] ?? '—')}</td>)}</tr>) : <tr><td colSpan={columnas.length} className="px-3 py-5 text-center text-texto-secundario">Sin resultados para este periodo.</td></tr>}</tbody>
    </table>
  </div>;
}

function GraficaPanel({ titulo, resumen, etiquetas, conjuntos, formato, horizontal = false, apilada = false }) {
  if (!etiquetas.length) return <p className="rounded-md border border-dashed border-borde-fuerte p-4 text-texto-secundario">No hay datos para graficar en este periodo.</p>;
  return <GraficaAccesible titulo={titulo} resumen={resumen} etiquetas={etiquetas} conjuntos={conjuntos} formato={formato} horizontal={horizontal} apilada={apilada} />;
}

/**
 * Una barra por categoría y un segmento por tipo de equipo, con los totales que
 * manda la API (8.2). La suma solo ordena las barras; nunca se muestra. La API
 * omite las combinaciones sin órdenes: ahí el conteo es 0.
 */
export function prepararGraficaFallas(filas) {
  const largo = new Map();
  for (const f of filas) largo.set(f.categoriaFalla, (largo.get(f.categoriaFalla) ?? 0) + f.total);
  const categorias = [...largo.keys()].sort((a, b) => largo.get(b) - largo.get(a));
  const colores = { celular: COLORES.azul, laptop: COLORES.verde, tablet: COLORES.violeta };
  return {
    etiquetas: categorias.map(etiquetaCategoriaFalla),
    conjuntos: Object.keys(ETIQUETAS_TIPO_EQUIPO).filter(tipo => filas.some(f => f.tipoEquipo === tipo)).map(tipo => ({
      etiqueta: etiquetaTipoEquipo(tipo),
      valores: categorias.map(c => filas.find(f => f.categoriaFalla === c && f.tipoEquipo === tipo)?.total ?? 0),
      color: colores[tipo],
    })),
  };
}

function ContenidoReporte({ id, datos }) {
  if (id === 'ordenes-por-tecnico') {
    const filas = datos?.filas ?? [];
    return <div className="space-y-5">
      <GraficaPanel titulo="Órdenes por técnico" resumen="Órdenes recibidas, terminadas y entregadas para cada técnico." etiquetas={filas.map(f=>f.tecnico?.nombre ?? 'Técnico')} conjuntos={[{etiqueta:'Recibidas',valores:filas.map(f=>f.recibidas),color:COLORES.azul},{etiqueta:'Terminadas',valores:filas.map(f=>f.terminadas),color:COLORES.verde},{etiqueta:'Entregadas',valores:filas.map(f=>f.entregadas),color:COLORES.violeta}]} />
      <TablaDatos titulo="Órdenes por técnico" filas={filas} columnas={[{id:'tecnico',etiqueta:'Técnico',render:f=>f.tecnico?.nombre ?? '—'},{id:'recibidas',etiqueta:'Recibidas'},{id:'terminadas',etiqueta:'Terminadas'},{id:'entregadas',etiqueta:'Entregadas'},{id:'abiertas',etiqueta:'Abiertas'}]} />
    </div>;
  }
  if (id === 'tiempo-promedio') {
    const tipos = datos?.porTipoEquipo ?? [];
    const tecnicos = datos?.porTecnico ?? [];
    const filas = [...tipos.map(f=>({...f,nombre:`Equipo: ${etiquetaTipoEquipo(f.tipoEquipo)}`})),...tecnicos.map(f=>({...f,nombre:`Técnico: ${f.tecnico?.nombre ?? '—'}`}))];
    return <div className="space-y-5">
      <GraficaPanel titulo="Tiempo promedio por tipo de equipo" resumen="Días promedio hasta entregar una orden, agrupados por tipo de equipo." etiquetas={tipos.map(f=>etiquetaTipoEquipo(f.tipoEquipo))} conjuntos={[{etiqueta:'Días promedio',valores:tipos.map(f=>f.diasPromedio),color:COLORES.celeste}]} formato={formatearDias} horizontal />
      <GraficaPanel titulo="Tiempo promedio por técnico" resumen="Días promedio hasta entregar una orden, agrupados por técnico." etiquetas={tecnicos.map(f=>f.tecnico?.nombre ?? 'Técnico')} conjuntos={[{etiqueta:'Días promedio',valores:tecnicos.map(f=>f.diasPromedio),color:COLORES.violeta}]} formato={formatearDias} horizontal />
      <TablaDatos titulo="Tiempo promedio por equipo y técnico" filas={filas} columnas={[{id:'nombre',etiqueta:'Tipo o técnico'},{id:'diasPromedio',etiqueta:'Días promedio',render:f=>formatearDias(f.diasPromedio)},{id:'ordenes',etiqueta:'Órdenes contadas'}]} />
    </div>;
  }
  if (id === 'ingresos') {
    const dias = datos?.porDia ?? [];
    const metodos = datos?.porMetodoPago ?? [];
    return <div className="space-y-5">
      <div className="grid gap-3 md:grid-cols-3"><ResumenImporte titulo="Total" valor={datos?.total} /><ResumenImporte titulo="Reparaciones" valor={datos?.reparaciones} /><ResumenImporte titulo="Diagnósticos" valor={datos?.diagnosticos} /></div>
      <GraficaPanel titulo="Ingresos por día" resumen="Importes diarios de reparaciones y diagnósticos en pesos mexicanos." etiquetas={dias.map(f=>fecha(f.fecha))} conjuntos={[{etiqueta:'Reparaciones',valores:dias.map(f=>f.reparaciones),color:COLORES.verde},{etiqueta:'Diagnósticos',valores:dias.map(f=>f.diagnosticos),color:COLORES.ambar}]} formato={formatearDinero} apilada />
      <TablaDatos titulo="Ingresos por día" filas={dias} columnas={[{id:'fecha',etiqueta:'Día',render:f=>fecha(f.fecha)},{id:'reparaciones',etiqueta:'Reparaciones',render:f=>formatearDinero(f.reparaciones)},{id:'diagnosticos',etiqueta:'Diagnósticos',render:f=>formatearDinero(f.diagnosticos)},{id:'total',etiqueta:'Total',render:f=>formatearDinero(f.total)}]} />
      <TablaDatos titulo="Ingresos por método de pago" filas={metodos} columnas={[{id:'metodoPago',etiqueta:'Método de pago',render:f=>etiquetaMetodoPago(f.metodoPago)},{id:'valor',etiqueta:'Importe',render:f=>formatearDinero(f.valor)}]} />
    </div>;
  }
  const filas = datos?.filas ?? [];
  return <div className="space-y-5">
    <GraficaPanel titulo="Fallas frecuentes" resumen="Número de órdenes por categoría de falla, separadas por tipo de equipo." {...prepararGraficaFallas(filas)} horizontal apilada />
    <TablaDatos titulo="Fallas frecuentes por categoría y tipo de equipo" filas={filas} columnas={[{id:'categoriaFalla',etiqueta:'Categoría',render:f=>etiquetaCategoriaFalla(f.categoriaFalla)},{id:'tipoEquipo',etiqueta:'Tipo de equipo',render:f=>etiquetaTipoEquipo(f.tipoEquipo)},{id:'total',etiqueta:'Número de órdenes'}]} />
  </div>;
}

function ResumenImporte({ titulo, valor }) {
  return <div className="rounded-lg border border-borde bg-superficie p-4"><h3 className="text-sm text-texto-secundario">{titulo}</h3><p className="text-2xl font-bold text-texto">{valor == null ? '—' : formatearDinero(valor)}</p></div>;
}

export function DashboardReportes({ casosDeUso, sesion }) {
  const [reporteId, setReporteId] = useState(() => {
    const solicitado = new URLSearchParams(window.location.search).get('reporte');
    return REPORTES.some(r => r.id === solicitado) ? solicitado : REPORTES[0].id;
  });
  const [periodo, setPeriodo] = useState(() => valoresIniciales(FORMULARIO_PERIODO_REPORTES));
  const [errores, setErrores] = useState({});
  const [aplicar, setAplicar] = useState({ ...periodo });
  const [descarga, setDescarga] = useState({ estado: 'listo', mensaje: '' });
  const [validacion, setValidacion] = useState(0);
  const reporte = REPORTES.find(r => r.id === reporteId) ?? REPORTES[0];
  const carga = useCarga(() => casosDeUso.reportes.obtenerReporte(reporte.api, aplicar), [casosDeUso, reporteId, aplicar.desde, aplicar.hasta]);

  function cambiarCampo(campo, valor) {
    const nuevos = { ...periodo, [campo]: valor };
    setPeriodo(nuevos);
    const { errores: nuevosErrores } = validarPeriodoReporte(nuevos);
    setErrores(nuevosErrores);
  }

  function aplicarPeriodo(evento) {
    evento.preventDefault();
    const { valido, errores: nuevosErrores } = validarPeriodoReporte(periodo);
    setErrores(nuevosErrores);
    if (!valido) return;
    setAplicar({ ...periodo });
    setValidacion(v => v + 1);
  }

  async function descargar(formato) {
    setDescarga({ estado: 'cargando', mensaje: '' });
    try {
      const archivo = await solicitarArchivoReporte(casosDeUso, reporte.api, aplicar, formato);
      const url = URL.createObjectURL(archivo.blob);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = archivo.nombreArchivo;
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      URL.revokeObjectURL(url);
      setDescarga({ estado: 'listo', mensaje: `Se inició la descarga del archivo ${formato.toUpperCase()}.` });
    } catch (error) {
      const deValidacion = esErrorDeValidacion(error);
      const mensaje = error?.estadoHttp === 403
        ? 'No tienes permiso para exportar reportes.'
        : (deValidacion && error.mensaje) || 'No se pudo descargar el reporte. Inténtalo de nuevo.';
      setDescarga({ estado: 'error', mensaje, errores: deValidacion ? error.errores : undefined });
    }
  }

  return <AccesoDashboard sesion={sesion} permiso="reportes:ver" roles={['administrador']}>
    <section className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6" aria-labelledby="reportes-titulo">
      <header><p className="text-sm font-semibold uppercase tracking-wide text-primario">Consulta y exportación</p><h1 id="reportes-titulo" className="text-3xl font-bold text-texto">Reportes</h1></header>
      <Tarjeta como="section" className="space-y-4" aria-labelledby="periodo-titulo">
        <h2 id="periodo-titulo" className="text-lg font-semibold text-texto">Periodo del reporte</h2>
        <form onSubmit={aplicarPeriodo} className="space-y-4" noValidate>
          <RangoFechas desde={periodo.desde} hasta={periodo.hasta} alCambiar={cambiarCampo} errores={errores} />
          <button type="submit" className="min-h-11 w-full rounded-md bg-primario px-4 py-2 font-semibold text-superficie hover:bg-primario-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco md:w-auto">Aplicar periodo</button>
        </form>
      </Tarjeta>
      <div role="tablist" aria-label="Tipo de reporte" className="flex max-w-full gap-2 overflow-x-auto pb-2">
        {REPORTES.map(r => <button key={r.id} id={`tab-${r.id}`} type="button" role="tab" aria-selected={reporteId === r.id} aria-controls="panel-reporte" onClick={() => { setReporteId(r.id); setDescarga({ estado:'listo',mensaje:'' }); }} className={`min-h-11 shrink-0 rounded-md border px-3 py-2 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco ${reporteId===r.id ? 'border-primario bg-primario text-superficie' : 'border-borde-fuerte bg-superficie text-texto'}`}>{r.etiqueta}</button>)}
      </div>
      <section id="panel-reporte" role="tabpanel" aria-labelledby={`tab-${reporte.id}`} className="space-y-5">
        <header className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between"><div><h2 className="text-2xl font-bold text-texto">{reporte.etiqueta}</h2><p className="text-sm text-texto-secundario">Del {fecha(aplicar.desde)} al {fecha(aplicar.hasta)}</p></div><div className="flex flex-col gap-2 md:flex-row"><button type="button" disabled={descarga.estado === 'cargando'} onClick={() => void descargar('xlsx')} className="min-h-11 rounded-md border border-borde-fuerte bg-superficie px-4 py-2 font-semibold text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco disabled:opacity-60">Descargar Excel</button><button type="button" disabled={descarga.estado === 'cargando'} onClick={() => void descargar('pdf')} className="min-h-11 rounded-md border border-borde-fuerte bg-superficie px-4 py-2 font-semibold text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco disabled:opacity-60">Descargar PDF</button></div></header>
        {descarga.mensaje && <div role={descarga.estado === 'error' ? 'alert' : 'status'} className={`rounded-md border p-3 ${descarga.estado === 'error' ? 'border-peligro bg-peligro-suave text-peligro-fuerte' : 'border-exito bg-exito-suave text-exito-fuerte'}`}><DetalleError mensaje={descarga.mensaje} errores={descarga.errores} /></div>}
        {descarga.estado === 'cargando' && <p role="status" className="text-sm text-texto-secundario">Preparando archivo…</p>}
        <EstadoOperacion estado={carga.estado} error={carga.error} reintentar={carga.cargar} vacio="No hay información para el periodo seleccionado." />
        {carga.estado === 'listo' && carga.datos && <ContenidoReporte id={reporte.id} datos={carga.datos} key={`${reporte.id}-${validacion}`} />}
      </section>
    </section>
  </AccesoDashboard>;
}

export default DashboardReportes;

import { useState } from 'react';
import { Link } from 'react-router';
import { Tarjeta, TarjetaIndicador } from '../../components/ui/index.js';
import BadgeEstado from '../../components/ui/taller/BadgeEstado.jsx';
import { etiquetaEstadoOrden, formatearDias, formatearDinero, formatearVariacion, formatearFechaHora, formatearCalificacion, fechaIsoEnMexico } from '../../../utils/formatos.js';
import { AccesoDashboard, EstadoOperacion, fecha, relativa, rolDeSesion, useCarga, valorFecha } from './comun.jsx';
import { GraficaAccesible, COLORES } from './Graficas.jsx';

export const INDICADORES_POR_ROL = {
  administrador: [
    ['ordenesAbiertas','Órdenes abiertas','ordenes'],['ingresos','Ingresos','mxn'],['tiempoPromedio','Tiempo promedio de reparación','dias'],['calificacionPromedio','Calificación promedio','estrellas'],['cotizacionesPendientes','Cotizaciones sin respuesta','ordenes'],
  ],
  recepcionista: [
    ['listasParaEntregar','Listas para entregar','ordenes'],['cotizacionesPendientes','Cotizaciones sin respuesta','ordenes'],['fechaVencida','Entrega estimada vencida','ordenes'],['recibidasHoy','Recibidas hoy','ordenes'],['cobradoHoy','Cobrado hoy','mxn'],
  ],
};
export const INDICADORES_SIN_VARIACION = Object.freeze([
  'ordenesAbiertas', 'cotizacionesPendientes', 'listasParaEntregar', 'fechaVencida',
  'misAbiertas', 'misUrgentes', 'porDiagnosticar', 'enReparacion',
]);
const ICONOS = {
  ordenesAbiertas: ['receipt_long', 'info'], ingresos: ['payments', 'exito'], tiempoPromedio: ['schedule', 'info'],
  calificacionPromedio: ['star', 'exito'], cotizacionesPendientes: ['request_quote', 'advertencia'],
  listasParaEntregar: ['task_alt', 'exito'], fechaVencida: ['event_busy', 'peligro'], recibidasHoy: ['move_to_inbox', 'info'],
  cobradoHoy: ['payments', 'exito'], misAbiertas: ['receipt_long', 'info'], misUrgentes: ['priority_high', 'peligro'],
  porDiagnosticar: ['troubleshoot', 'advertencia'], enReparacion: ['build', 'primario'], terminadasEnPeriodo: ['task_alt', 'exito'],
};
const SUBIR_ES_BUENO = { ingresos: true, cobradoHoy: true, tiempoPromedio: false, calificacionPromedio: true, cotizacionesPendientes: false, fechaVencida: false };

export function destinoIndicador(indicador) {
  switch (indicador.id) {
    case 'ordenesAbiertas': return '/ordenes';
    case 'ingresos': return '/reportes?reporte=ingresos';
    case 'cobradoHoy': return null;
    case 'tiempoPromedio': return '/reportes?reporte=tiempo-promedio';
    case 'cotizacionesPendientes': return '/ordenes?estado=revision';
    case 'listasParaEntregar': return '/ordenes?estado=terminado&estado=rechazado';
    case 'fechaVencida': return '/ordenes?vencidas=1';
    case 'recibidasHoy': { const dia = fechaIsoEnMexico(); return `/ordenes?desde=${dia}&hasta=${dia}`; }
    case 'misAbiertas': case 'misUrgentes': case 'porDiagnosticar': case 'enReparacion': case 'terminadasEnPeriodo': return '/tecnico';
    default: return null;
  }
}

export function valorIndicador(indicador) {
  if (indicador.valor == null) return 'Sin datos';
  if (indicador.unidad === 'mxn') return formatearDinero(indicador.valor);
  if (indicador.unidad === 'dias') return formatearDias(indicador.valor);
  if (indicador.unidad === 'estrellas') return `${Number(indicador.valor).toFixed(1)} / 5`;
  return String(indicador.valor);
}

export function variacionIndicador(indicador) {
  if (indicador.variacion == null || INDICADORES_SIN_VARIACION.includes(indicador.id)) return undefined;
  return formatearVariacion(indicador.variacion * 100);
}

export function indicadoresDe(resumen, rol) {
  const recibidos = new Map((Array.isArray(resumen.indicadores) ? resumen.indicadores : []).map(i=>[i.id,i]));
  return (INDICADORES_POR_ROL[rol] ?? []).map(([id,etiqueta,unidad])=>recibidos.get(id) ?? {id,etiqueta,unidad,valor:null,variacion:null});
}

export function DashboardInicio({ casosDeUso, sesion }) {
  const [periodo, setPeriodo] = useState('mes');
  const rol = rolDeSesion(sesion);
  const carga = useCarga(() => casosDeUso.dashboard.obtenerResumen({ periodo }), [casosDeUso, periodo]);
  return <AccesoDashboard sesion={sesion} permiso="dashboard:ver" roles={['administrador', 'recepcionista']}>
    <section className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6" aria-labelledby="inicio-titulo">
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div><p className="text-sm font-semibold uppercase tracking-wide text-primario">Resumen de operación</p><h1 id="inicio-titulo" className="text-3xl font-bold text-texto">Inicio</h1></div>
        <label className="grid gap-1 text-sm font-medium text-texto">Periodo de consulta
          <select className="min-h-11 rounded-md border border-borde-fuerte bg-superficie px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco" value={periodo} onChange={e => setPeriodo(e.target.value)}>
            <option value="7d">Últimos 7 días</option><option value="30d">Últimos 30 días</option><option value="mes">Este mes</option><option value="anio">Este año</option>
          </select>
        </label>
      </header>
      <EstadoOperacion estado={carga.estado} error={carga.error} reintentar={carga.cargar} />
      {carga.estado === 'listo' && carga.datos && <>
        {(!Array.isArray(carga.datos.indicadores) || carga.datos.indicadores.length !== INDICADORES_POR_ROL[rol]?.length || !Array.isArray(carga.datos.actividadReciente) || !carga.datos.series || (rol === 'administrador' && (!carga.datos.series.ordenesPorDia || !carga.datos.series.ingresosPorDia || !carga.datos.series.ordenesPorEstado)) || (rol !== 'administrador' && !carga.datos.series.ordenesPorEstado)) && <p role="status" className="rounded-md border border-advertencia bg-advertencia-suave p-3 text-advertencia-fuerte">La respuesta del backend está incompleta. Se muestran los valores disponibles y los datos faltantes aparecen como «Sin datos».</p>}
        <section aria-label="Indicadores" className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {indicadoresDe(carga.datos, rol).map((indicador) => {
            const [icono, tono] = ICONOS[indicador.id] ?? ['bar_chart', 'primario'];
            const href = destinoIndicador(indicador);
            const variacion = variacionIndicador(indicador);
            const tarjeta = <TarjetaIndicador className="h-full" etiqueta={indicador.etiqueta} valor={valorIndicador(indicador)} icono={icono} tono={tono} variacion={variacion} tendencia={SUBIR_ES_BUENO[indicador.id] === undefined ? 'neutral' : (indicador.variacion > 0) === SUBIR_ES_BUENO[indicador.id] ? 'buena' : indicador.variacion < 0 ? 'mala' : 'neutral'} descripcionVariacion={indicador.variacion == null ? (indicador.valor == null ? 'Sin datos disponibles' : '') : 'respecto al periodo anterior'} />;
            return href ? <Link key={indicador.id} to={href} className="block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco">{tarjeta}</Link> : <div key={indicador.id}>{tarjeta}</div>;
          })}
        </section>
        {rol === 'administrador' && carga.datos.series && (carga.datos.series.ordenesPorDia || carga.datos.series.ingresosPorDia || carga.datos.series.ordenesPorEstado) && <section className="grid grid-cols-1 gap-5 lg:grid-cols-2" aria-label="Gráficas de operación">
          {carga.datos.series.ordenesPorDia && <GraficaAccesible nivelTitulo={2} titulo="Órdenes recibidas por día" resumen="Cantidad de órdenes recibidas cada día del periodo." tipo="linea" etiquetas={carga.datos.series.ordenesPorDia.map(x=>fecha(x.fecha))} conjuntos={[{etiqueta:'Órdenes',valores:carga.datos.series.ordenesPorDia.map(x=>x.valor),color:COLORES.azul}]} />}
          {carga.datos.series.ingresosPorDia && <GraficaAccesible nivelTitulo={2} titulo="Ingresos por día" resumen="Importe de ingresos diarios en pesos mexicanos." etiquetas={carga.datos.series.ingresosPorDia.map(x=>fecha(x.fecha))} conjuntos={[{etiqueta:'Ingresos',valores:carga.datos.series.ingresosPorDia.map(x=>x.valor),color:COLORES.verde}]} formato={formatearDinero} />}
          {carga.datos.series.ordenesPorEstado && <GraficaAccesible nivelTitulo={2} titulo="Órdenes por estado" resumen="Cantidad de órdenes agrupadas por estado actual, ordenadas de mayor a menor." horizontal etiquetas={[...carga.datos.series.ordenesPorEstado].sort((a,b)=>b.valor-a.valor).map(x=>etiquetaEstadoOrden(x.estado))} conjuntos={[{etiqueta:'Órdenes',valores:[...carga.datos.series.ordenesPorEstado].sort((a,b)=>b.valor-a.valor).map(x=>x.valor),colores:[...carga.datos.series.ordenesPorEstado].sort((a,b)=>b.valor-a.valor).map(x=>COLORES[x.estado]??COLORES.gris)}]} />}
        </section>}
        {carga.datos.actividadReciente && <Tarjeta como="section" aria-labelledby="actividad-titulo" className="space-y-3">
          <h2 id="actividad-titulo" className="text-xl font-bold text-texto">Actividad reciente</h2>
          {!carga.datos.actividadReciente.length ? <p className="text-texto-secundario">Todavía no hay actividad registrada.</p> : <ol className="divide-y divide-borde">
            {carga.datos.actividadReciente.map((evento, i) => <li key={`${evento.folio}-${evento.fecha}-${i}`} className="flex flex-col gap-2 py-3 md:flex-row md:items-center md:justify-between"><div className="flex min-w-0 flex-wrap items-center gap-2"><Link className="font-semibold text-primario underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco" to={`/ordenes/${evento.folio}`}>Orden #{evento.folio}</Link><BadgeEstado estado={evento.estadoNuevo} /><span className="text-sm text-texto-secundario">por {evento.usuario ?? '—'}</span></div><time className="shrink-0 text-sm text-texto-secundario" dateTime={typeof evento.fecha === 'string' && evento.fecha.includes('T') ? evento.fecha : undefined} title={formatearFechaHora(valorFecha(evento.fecha))}>{relativa(evento.fecha)}</time></li>)}
          </ol>}
        </Tarjeta>}
        <p className="text-right text-sm text-texto-secundario">Actualizado: {formatearFechaHora(carga.datos.actualizadoEn)}</p>
      </>}
    </section>
  </AccesoDashboard>;
}

export default DashboardInicio;

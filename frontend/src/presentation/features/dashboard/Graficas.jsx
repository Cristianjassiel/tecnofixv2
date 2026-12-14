import { useEffect, useMemo, useState } from 'react';
import { Bar, Line } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, Tooltip, Legend,
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend);

const COLORES = {
  azul: '#1d4ed8', celeste: '#0369a1', verde: '#047857', ambar: '#b45309', violeta: '#5b21b6',
  gris: '#64748b', entregado: '#1e293b', recibido: '#075985', diagnostico: '#92400e',
  revision: '#5b21b6', arreglando: '#3730a3', terminado: '#065f46', rechazado: '#991b1b', devuelto: '#9a3412',
};

function useMovimientoReducido() {
  const [reducido, setReducido] = useState(false);
  useEffect(() => {
    const consulta = window.matchMedia('(prefers-reduced-motion: reduce)');
    const actualizar = () => setReducido(consulta.matches);
    actualizar();
    consulta.addEventListener?.('change', actualizar);
    return () => consulta.removeEventListener?.('change', actualizar);
  }, []);
  return reducido;
}

export function GraficaAccesible({ tipo = 'barras', titulo, resumen, etiquetas, conjuntos, formato, tabla, horizontal = false, apilada = false, nivelTitulo = 3 }) {
  const reducido = useMovimientoReducido();
  const [punto, setPunto] = useState(null);
  const datos = useMemo(() => ({
    labels: etiquetas,
    datasets: conjuntos.map((serie, indice) => ({
      label: serie.etiqueta,
      data: serie.valores,
      borderColor: serie.color ?? Object.values(COLORES)[indice % Object.values(COLORES).length],
      backgroundColor: serie.colores ?? serie.color ?? Object.values(COLORES)[indice % Object.values(COLORES).length],
      borderWidth: 2,
      tension: 0.25,
      fill: false,
    })),
  }), [etiquetas, conjuntos]);
  const opciones = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: horizontal ? 'y' : 'x',
    animation: reducido ? false : { duration: 200 },
    // En barras horizontales las categorías van en el eje Y: el puntero se busca ahí.
    interaction: { mode: 'index', intersect: false, axis: horizontal ? 'y' : 'x' },
    plugins: {
      legend: { display: conjuntos.length > 1, position: 'bottom' },
      tooltip: { enabled: true, callbacks: { label: contexto => `${contexto.dataset.label}: ${textoValor(contexto.parsed[horizontal ? 'x' : 'y'], formato)}` } },
    },
    scales: tipo === 'linea' ? {
      y: { beginAtZero: true }, x: { ticks: { maxRotation: 0, autoSkip: true } },
    } : {
      // El eje de valores empieza en cero; el otro es el de categorías.
      [horizontal ? 'x' : 'y']: { stacked: apilada, beginAtZero: true },
      [horizontal ? 'y' : 'x']: { stacked: apilada },
    },
    onHover: (_evento, elementos) => {
      if (elementos?.length) {
        const elemento = elementos[0];
        setPunto({ indice: elemento.index, serie: elemento.datasetIndex });
      }
    },
  }), [apilada, conjuntos.length, formato, horizontal, reducido, tipo]);
  const Titulo = `h${nivelTitulo}`;
  const Grafica = tipo === 'linea' ? Line : Bar;
  const textoPunto = punto
    ? `${etiquetas[punto.indice]}: ${conjuntos[punto.serie]?.etiqueta ?? ''} ${formato ? formato(conjuntos[punto.serie]?.valores[punto.indice]) : conjuntos[punto.serie]?.valores[punto.indice]}`
    : 'Enfoca una fila de la tabla para consultar su valor; también puedes explorar la gráfica con el puntero.';

  return <section className="space-y-3" aria-labelledby={`grafica-${slug(titulo)}`}>
    <Titulo id={`grafica-${slug(titulo)}`} className="text-lg font-semibold text-texto">{titulo}</Titulo>
    <div role="img" aria-label={`${titulo}. ${resumen}`} className="h-64 rounded-lg border border-borde bg-superficie p-3 md:h-80">
      {/* El nombre lo da el contenedor: react-chartjs-2 pone role="img" al canvas sin nombre. */}
      <Grafica data={datos} options={opciones} aria-hidden="true" />
    </div>
    <p className="sr-only" aria-live="polite">{textoPunto}</p>
    <details className="rounded-lg border border-borde bg-superficie p-3">
      <summary className="cursor-pointer font-semibold text-primario focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco">Ver como tabla</summary>
      <div className="mt-3 max-w-full overflow-x-auto">
        <table className="w-full min-w-[24rem] border-collapse text-left text-sm">
          <caption className="sr-only">{titulo}: {resumen}</caption>
          <thead><tr><th scope="col" className="border-b border-borde px-2 py-2">Categoría</th>{conjuntos.map(s => <th key={s.etiqueta} scope="col" className="border-b border-borde px-2 py-2">{s.etiqueta}</th>)}</tr></thead>
          <tbody>{etiquetas.map((etiqueta, indice) => <tr key={`${etiqueta}-${indice}`} className="border-b border-borde last:border-0"><th scope="row" className="px-2 py-2 font-medium">{etiqueta}</th>{conjuntos.map((s, serie) => <td key={s.etiqueta} className="px-2 py-2"><button type="button" className="rounded px-1 text-texto underline decoration-dotted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco" aria-label={`${etiqueta}, ${s.etiqueta}: ${formato ? formato(s.valores[indice]) : s.valores[indice]}`} onFocus={() => setPunto({ indice, serie })}>{formato ? formato(s.valores[indice]) : s.valores[indice]}</button></td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  </section>;
}

/** Valor del tooltip: 0 es un dato; null es ausencia de dato. */
function textoValor(valor, formato) {
  if (valor == null) return 'Sin datos';
  return formato ? formato(valor) : String(valor);
}

function slug(texto) { return String(texto).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }

export { COLORES };

// Colores de las gráficas leídos de los tokens. Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/graficas.md
//
// Chart.js necesita los colores como texto, no como clases. Para que la única
// fuente siga siendo src/styles/tokens.css, se leen de las variables CSS en el
// momento de dibujar. Nada de colores escritos a mano en el dashboard.

export const ESTADOS_ORDEN = Object.freeze([
  "recibido",
  "diagnostico",
  "revision",
  "arreglando",
  "terminado",
  "entregado",
  "rechazado",
  "devuelto",
]);

function leerVariable(estilos, nombre) {
  return estilos.getPropertyValue(nombre).trim();
}

/**
 * Devuelve:
 * - series: colores para series sin estado (recibidas, terminadas, entregadas;
 *   reparaciones y diagnósticos), en ese orden.
 * - estados: color de barra por estado de la orden (tono 600, ≥ 3:1 sobre blanco).
 * - texto, textoSecundario, rejilla, superficie y fuente para ejes y leyendas.
 */
export function leerColoresDeGraficas(elemento) {
  const raiz = elemento ?? document.documentElement;
  const estilos = getComputedStyle(raiz);
  return {
    series: [1, 2, 3, 4].map((numero) => leerVariable(estilos, `--color-grafica-${numero}`)),
    estados: Object.fromEntries(
      ESTADOS_ORDEN.map((estado) => [estado, leerVariable(estilos, `--color-estado-${estado}-grafica`)]),
    ),
    texto: leerVariable(estilos, "--color-texto"),
    textoSecundario: leerVariable(estilos, "--color-texto-secundario"),
    rejilla: leerVariable(estilos, "--color-grafica-rejilla"),
    superficie: leerVariable(estilos, "--color-superficie"),
    fuente: leerVariable(estilos, "--font-sans"),
  };
}

/** true si la persona pidió reducir movimiento: las gráficas van sin animación. */
export function prefiereMovimientoReducido() {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

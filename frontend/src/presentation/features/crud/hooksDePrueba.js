// Hooks de React para el montaje mínimo de las pruebas de CRUD (montaje.jsx).
// Dueño: front-crud. No importa React: lo recibe, porque lo usa su propio reemplazo.

export const montaje = { activo: null };

export function conMontaje(react) {
  const cambio = (antes, ahora) => !antes || !ahora || ahora.some((valor, i) => !Object.is(valor, antes[i]));
  const celda = (crear) => {
    const { celdas } = montaje.activo;
    const i = montaje.activo.indice++;
    if (!(i in celdas)) celdas[i] = crear();
    return celdas[i];
  };
  const memo = (crear, deps) => {
    const c = celda(() => ({}));
    if (cambio(c.deps, deps)) Object.assign(c, { valor: crear(), deps });
    return c.valor;
  };
  const propios = {
    useState(inicial) {
      const c = celda(() => ({ valor: typeof inicial === "function" ? inicial() : inicial }));
      c.asignar ??= (nuevo) => { c.valor = typeof nuevo === "function" ? nuevo(c.valor) : nuevo; };
      return [c.valor, c.asignar];
    },
    useRef: (inicial) => celda(() => ({ current: inicial })),
    useMemo: memo,
    useCallback: (funcion, deps) => memo(() => funcion, deps),
    useEffect(efecto, deps) {
      const c = celda(() => ({}));
      if (cambio(c.deps, deps)) { c.deps = deps; montaje.activo.efectos.push(efecto); }
    },
    useContext: () => montaje.activo.casos,
  };
  const mezclados = Object.fromEntries(
    Object.entries(propios).map(([nombre, propio]) => [nombre, (...args) => (montaje.activo ? propio : react[nombre])(...args)]),
  );
  return { ...react, ...mezclados };
}

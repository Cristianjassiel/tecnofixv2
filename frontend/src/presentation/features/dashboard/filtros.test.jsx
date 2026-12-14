// Maneja las pantallas reales con los datos simulados: se escriben los filtros en
// sus controles, se aplican y se revisa lo que se pide, lo que llega y lo que se ve.
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearComposicion } from "../../../composicion/index.js";
import { ErrorApi } from "../../../domain/entidades/errores.js";
import { BitacoraOrdenes } from "./BitacoraOrdenes.jsx";
import { BitacoraSeguridad } from "./BitacoraSeguridad.jsx";
import { DashboardInicio } from "./DashboardInicio.jsx";
import { DashboardReportes, prepararGraficaFallas } from "./Reportes.jsx";
import { ICONOS_ACCION_AUDITORIA } from "../../components/ui/iconos.js";
import { ETIQUETAS_ACCION_AUDITORIA } from "../../../utils/formatos.js";
import { EstadoOperacion } from "./comun.jsx";
import { COLORES, GraficaAccesible } from "./Graficas.jsx";

const ganchos = vi.hoisted(() => ({ estados: [], indice: 0, operacion: null, carga: null, opciones: null }));

// Solo se guardan los estados de la pantalla, que se llama como función.
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal()),
  useState: (inicial) => {
    const i = ganchos.indice++;
    if (!(i in ganchos.estados)) ganchos.estados[i] = typeof inicial === "function" ? inicial() : inicial;
    return [ganchos.estados[i], (valor) => {
      ganchos.estados[i] = typeof valor === "function" ? valor(ganchos.estados[i]) : valor;
    }];
  },
}));
vi.mock("./comun.jsx", async (importOriginal) => ({
  ...(await importOriginal()),
  useCarga: (operacion) => { ganchos.operacion = operacion; return ganchos.carga; },
  useActualizarAlVolver: () => {},
}));

vi.mock("react-chartjs-2", () => ({
  // Como el componente real: role="img" y el resto de las propiedades al canvas.
  Bar: ({ options, data: _datos, ...resto }) => { ganchos.opciones = options; return <canvas role="img" {...resto} />; },
  Line: ({ options, data: _datos, ...resto }) => { ganchos.opciones = options; return <canvas role="img" {...resto} />; },
}));

function textoDe(nodo) {
  if (Array.isArray(nodo)) return nodo.map(textoDe).join("");
  if (typeof nodo === "string" || typeof nodo === "number") return String(nodo);
  return nodo?.props ? textoDe(nodo.props.children) : "";
}

function buscar(nodo, cumple) {
  if (Array.isArray(nodo)) return nodo.flatMap((hijo) => buscar(hijo, cumple));
  if (!nodo?.props) return [];
  return [...(cumple(nodo) ? [nodo] : []), ...buscar(nodo.props.children, cumple)];
}

function abrir(Pantalla, propiedades) {
  ganchos.estados = [];
  ganchos.carga = { estado: "cargando", datos: null, error: null, cargar: vi.fn() };
  const pintar = () => { ganchos.indice = 0; return Pantalla(propiedades); };
  pintar();
  return {
    pintar,
    html: (clase) => buscar(pintar(), clase).map((n) => renderToStaticMarkup(<MemoryRouter>{n}</MemoryRouter>)).join(""),
    escribir(etiqueta, valor) {
      const [rotulo] = buscar(pintar(), (n) => n.type === "label" && textoDe(n).startsWith(etiqueta));
      const [control] = buscar(rotulo, (n) => n.type === "input" || n.type === "select");
      control.props.onChange({ target: { value: valor } });
    },
    async aplicar() {
      buscar(pintar(), (n) => n.type === "form")[0].props.onSubmit({ preventDefault() {} });
      pintar();
      return ganchos.operacion();
    },
    pulsar(texto) {
      buscar(pintar(), (n) => n.type === "button" && textoDe(n) === texto)[0].props.onClick();
    },
  };
}

/** Nombres de los parámetros de consulta de un GET del contrato. */
function parametrosDelContrato(ruta) {
  const yaml = readFileSync(new URL("../../../../../docs/api/openapi.yaml", import.meta.url), "utf8");
  const bloque = yaml.split(`\n  ${ruta}:\n`)[1].split(/\n  \/api\//)[0];
  const get = bloque.split("    get:\n")[1].split("      responses:")[0];
  return [...get.matchAll(/^ {6}(?:- | {2})name: (\w+)$/gm)].map((m) => m[1]);
}

let casosDeUso;
let sesion;

beforeEach(async () => {
  vi.stubGlobal("window", { location: { search: "" } });
  ({ casosDeUso } = await crearComposicion({ modo: "simulados", opcionesSimulados: { latenciaMs: 0, almacen: null } }));
  await casosDeUso.sesion.iniciarSesion({ usuario: "roberto", contrasena: "demo1234" });
  sesion = await casosDeUso.sesion.obtenerSesion();
});
afterEach(() => vi.unstubAllGlobals());

describe("filtros de las pantallas contra el contrato y los datos simulados", () => {
  it("D3: el filtro de estado sí filtra los movimientos", async () => {
    const pantalla = abrir(BitacoraOrdenes, { casosDeUso, sesion });
    const todos = await ganchos.operacion();
    pantalla.escribir("Estado nuevo", "diagnostico");
    const filtrados = await pantalla.aplicar();

    expect(filtrados.total).toBeGreaterThan(0);
    expect(filtrados.total).toBeLessThan(todos.total);
    expect(new Set(filtrados.items.map((e) => e.estadoNuevo))).toEqual(new Set(["diagnostico"]));
  });

  it.each([
    ["D3", BitacoraOrdenes, "listarBitacora", "/api/bitacora/",
      { Folio: "1001", "ID de usuario": "2", "Estado nuevo": "diagnostico", Desde: "2026-12-01", Hasta: "2026-12-12" }],
    ["D4", BitacoraSeguridad, "listarAuditoria", "/api/auditoria/",
      { "Acción": "login_fallido", "ID de usuario": "2", Desde: "2026-12-01", Hasta: "2026-12-12", "Búsqueda": "ana" }],
  ])("%s: manda todos los filtros con los nombres exactos del contrato", async (_id, Pantalla, caso, ruta, valores) => {
    const listar = vi.fn().mockResolvedValue({ items: [], total: 0 });
    const pantalla = abrir(Pantalla, { casosDeUso: { bitacoras: { [caso]: listar } }, sesion });
    for (const [etiqueta, valor] of Object.entries(valores)) pantalla.escribir(etiqueta, valor);
    await pantalla.aplicar();

    expect(Object.keys(listar.mock.calls[0][0]).sort()).toEqual(parametrosDelContrato(ruta).sort());
  });

  it("D1 y D2: mandan solo parámetros del contrato", async () => {
    const obtenerResumen = vi.fn();
    abrir(DashboardInicio, { casosDeUso: { dashboard: { obtenerResumen } }, sesion });
    await ganchos.operacion();
    expect(Object.keys(obtenerResumen.mock.calls[0][0])).toEqual(parametrosDelContrato("/api/dashboard/resumen/"));

    const obtenerReporte = vi.fn();
    const descargarReporte = vi.fn().mockRejectedValue(new Error("sin archivo"));
    const pantalla = abrir(DashboardReportes, { casosDeUso: { reportes: { obtenerReporte, descargarReporte } }, sesion });
    await ganchos.operacion();
    pantalla.pulsar("Descargar Excel");
    for (const ruta of ["ordenes-por-tecnico", "tiempo-promedio", "ingresos", "fallas-frecuentes"]) {
      const contrato = parametrosDelContrato(`/api/reportes/${ruta}/`).sort();
      expect(contrato).toEqual(["desde", "formato", "hasta"]);
      expect(Object.keys(descargarReporte.mock.calls[0][1]).sort()).toEqual(contrato);
      expect(contrato).toEqual(expect.arrayContaining(Object.keys(obtenerReporte.mock.calls[0][1])));
    }
  });
});

describe("errores 400 de la API", () => {
  it.each([["D3", BitacoraOrdenes], ["D4", BitacoraSeguridad]])("%s: «ana» en ID de usuario muestra el mensaje y el error del campo", async (_id, Pantalla) => {
    const pantalla = abrir(Pantalla, { casosDeUso, sesion });
    pantalla.escribir("ID de usuario", "ana");
    const error = await pantalla.aplicar().catch((fallo) => fallo);
    ganchos.carga = { estado: "error", datos: null, error, cargar: vi.fn() };
    const html = pantalla.html((n) => n.type === EstadoOperacion);

    expect(html).toContain("Revisa los campos marcados.");
    expect(html).toContain("ID de usuario: Escribe un número entero.");
    expect(html).not.toContain("No se pudo cargar");
  });

  it("muestra el error general sin etiqueta y conserva el texto genérico en un 500", () => {
    const general = new ErrorApi({ codigo: "VALIDACION", mensaje: "Petición no válida.", errores: { general: "Revisa la consulta." } });
    expect(renderToStaticMarkup(<EstadoOperacion estado="error" error={general} />)).toContain("<li>Revisa la consulta.</li>");
    const interno = new ErrorApi({ codigo: "DESCONOCIDO", mensaje: "Detalle interno" });
    const html = renderToStaticMarkup(<EstadoOperacion estado="error" error={interno} />);
    expect(html).toContain("No se pudo cargar la información.");
    expect(html).not.toContain("Detalle interno");
  });

  it("D2: la descarga rechazada muestra el mensaje y los errores por campo", async () => {
    const descargarReporte = vi.fn().mockRejectedValue(new ErrorApi({
      codigo: "VALIDACION", mensaje: "Revisa los campos marcados.", errores: { hasta: "El periodo no puede pasar de 366 días." },
    }));
    const pantalla = abrir(DashboardReportes, { casosDeUso: { reportes: { obtenerReporte: vi.fn(), descargarReporte } }, sesion });
    pantalla.pulsar("Descargar PDF");
    await vi.waitFor(() => {
      const html = pantalla.html((n) => n.props.role === "alert");
      expect(html).toContain("Revisa los campos marcados.");
      expect(html).toContain("Hasta: El periodo no puede pasar de 366 días.");
    });
  });
});

describe("gráfica de fallas frecuentes (8.2)", () => {
  it("pinta una barra por categoría, ordenadas, con los totales de la API por tipo de equipo", () => {
    const grafica = prepararGraficaFallas([
      { categoriaFalla: "bateria", tipoEquipo: "celular", total: 4 },
      { categoriaFalla: "pantalla", tipoEquipo: "celular", total: 3 },
      { categoriaFalla: "pantalla", tipoEquipo: "laptop", total: 2 },
    ]);
    expect(grafica.etiquetas).toEqual(["Pantalla", "Batería"]);
    expect(grafica.conjuntos.map(({ etiqueta, valores }) => [etiqueta, valores])).toEqual([["Celular", [3, 4]], ["Laptop", [2, 0]]]);
    expect(prepararGraficaFallas([])).toEqual({ etiquetas: [], conjuntos: [] });
  });

  it("no repite categorías en la pantalla con los datos simulados", async () => {
    vi.stubGlobal("window", { location: { search: "?reporte=fallas-frecuentes" } });
    const pantalla = abrir(DashboardReportes, { casosDeUso, sesion });
    const datos = await casosDeUso.reportes.obtenerReporte("fallasFrecuentes", { desde: "2026-01-01", hasta: "2026-12-31" });
    ganchos.carga = { estado: "listo", datos, error: null, cargar: vi.fn() };
    const [contenido] = buscar(pantalla.pintar(), (n) => n.props.datos === datos);
    const [grafica] = buscar(contenido.type(contenido.props), (n) => n.props.titulo === "Fallas frecuentes");
    const { etiquetas } = grafica.props;

    expect(datos.filas.length).toBeGreaterThan(etiquetas.length);
    expect(new Set(etiquetas).size).toBe(etiquetas.length);
  });
});

describe("tooltip de las gráficas", () => {
  // Chart.js pone en «parsed» la posición de la categoría y el valor, cada uno en su eje.
  it.each([
    ["horizontal", { horizontal: true }, (valor) => ({ x: valor, y: 2 }), "y"],
    ["vertical", {}, (valor) => ({ x: 2, y: valor }), "x"],
    ["línea", { tipo: "linea" }, (valor) => ({ x: 2, y: valor }), "x"],
  ])("%s: lee el valor y no la posición, también con 0 y null", (_nombre, propiedades, parsed, eje) => {
    const texto = (valor, formato) => {
      ganchos.estados = [];
      ganchos.indice = 0;
      renderToStaticMarkup(<GraficaAccesible titulo="Prueba" resumen="Prueba." etiquetas={["a", "b", "c"]} conjuntos={[{ etiqueta: "Total", valores: [7, 0, null] }]} formato={formato} {...propiedades} />);
      return ganchos.opciones.plugins.tooltip.callbacks.label({ dataset: { label: "Total" }, parsed: parsed(valor) });
    };
    expect(texto(7)).toBe("Total: 7");
    expect(texto(0)).toBe("Total: 0");
    expect(texto(null)).toBe("Total: Sin datos");
    expect(texto(0, (v) => `${v} días`)).toBe("Total: 0 días");
    expect(texto(null, (v) => `${v} días`)).toBe("Total: Sin datos");
    expect(ganchos.opciones.interaction.axis).toBe(eje);
  });
});

describe("colores y etiquetas", () => {
  async function contenidoDe(reporte, nombre) {
    vi.stubGlobal("window", { location: { search: `?reporte=${reporte}` } });
    const pantalla = abrir(DashboardReportes, { casosDeUso, sesion });
    const datos = await casosDeUso.reportes.obtenerReporte(nombre, { desde: "2026-01-01", hasta: "2026-12-31" });
    ganchos.carga = { estado: "listo", datos, error: null, cargar: vi.fn() };
    const [contenido] = buscar(pantalla.pintar(), (n) => n.props.datos === datos);
    return contenido.type(contenido.props);
  }

  it.each([
    ["ordenes-por-tecnico", "ordenesPorTecnico"], ["tiempo-promedio", "tiempoPromedio"],
    ["ingresos", "ingresos"], ["fallas-frecuentes", "fallasFrecuentes"],
  ])("%s: cada serie usa un color definido y distinto", async (reporte, nombre) => {
    const graficas = buscar(await contenidoDe(reporte, nombre), (n) => Array.isArray(n.props.conjuntos));
    expect(graficas.length).toBeGreaterThan(0);
    for (const { props } of graficas) {
      const colores = props.conjuntos.map((c) => c.color);
      for (const color of colores) expect(Object.values(COLORES)).toContain(color);
      expect(new Set(colores).size).toBe(colores.length);
    }
  });

  it("las tablas de D2 muestran las etiquetas publicadas y no los valores de la API", async () => {
    const tablas = async (reporte, nombre) => buscar(await contenidoDe(reporte, nombre), (n) => Array.isArray(n.props.columnas))
      .map((n) => renderToStaticMarkup(n)).join("");
    const ingresos = await tablas("ingresos", "ingresos");
    for (const etiqueta of ["Efectivo", "Tarjeta", "Transferencia"]) expect(ingresos).toContain(`>${etiqueta}</td>`);
    const tiempo = await tablas("tiempo-promedio", "tiempoPromedio");
    expect(tiempo).toContain("Equipo: Celular");
    const fallas = await tablas("fallas-frecuentes", "fallasFrecuentes");
    expect(fallas).toContain(">Celular</td>");
    expect(fallas).not.toMatch(/>(celular|laptop|tablet)<\/td>/);
  });

  it("D3: las opciones de estado muestran la etiqueta y conservan el valor de la API", () => {
    const html = abrir(BitacoraOrdenes, { casosDeUso, sesion }).html((n) => n.type === "select");
    expect(html).toContain('<option value="diagnostico">En diagnóstico</option>');
    expect(html).toContain('<option value="devuelto">Devuelto sin reparar</option>');
    expect(html.match(/<option/g)).toHaveLength(9);
  });

  it("D4: el filtro, la tabla y el detalle usan las etiquetas e íconos publicados", () => {
    const pantalla = abrir(BitacoraSeguridad, { casosDeUso, sesion });
    const acciones = Object.keys(ETIQUETAS_ACCION_AUDITORIA);
    const items = acciones.map((accion, id) => ({ id, accion, fecha: "2026-12-12T18:00:00Z" }));
    ganchos.carga = { estado: "listo", datos: { items, total: items.length, pagina: 1, porPagina: 20 }, error: null, cargar: vi.fn() };
    const filtro = pantalla.html((n) => n.type === "select");
    const [tabla] = buscar(pantalla.pintar(), (n) => Array.isArray(n.props.columnas));
    const { celda } = tabla.props.columnas.find((c) => c.clave === "accion");

    expect(acciones).toHaveLength(14);
    for (const fila of items) {
      const etiqueta = ETIQUETAS_ACCION_AUDITORIA[fila.accion];
      expect(filtro).toContain(`<option value="${fila.accion}">${etiqueta}</option>`);
      const html = renderToStaticMarkup(celda(fila));
      expect(html).toContain(`>${ICONOS_ACCION_AUDITORIA[fila.accion]}</span>${etiqueta}`);
      tabla.props.acciones(fila).props.onClick();
      const [detalle] = buscar(pantalla.pintar(), (n) => n.props.titulo === "Detalle del evento de seguridad");
      expect(detalle.props.descripcion).toContain(`${etiqueta} · `);
    }
  });
});

describe("fechas y accesibilidad de las pantallas", () => {
  const pintarPantalla = (elemento) => {
    ganchos.estados = [];
    ganchos.indice = 0;
    return renderToStaticMarkup(<MemoryRouter>{elemento}</MemoryRouter>);
  };
  async function htmlDeInicio() {
    const datos = await casosDeUso.dashboard.obtenerResumen({ periodo: "mes" });
    datos.series.ordenesPorDia = [{ fecha: "2026-12-14", valor: 3 }];
    datos.series.ingresosPorDia = [{ fecha: "2026-12-01", valor: 0 }];
    ganchos.carga = { estado: "listo", datos, error: null, cargar: vi.fn() };
    return pintarPantalla(<DashboardInicio casosDeUso={casosDeUso} sesion={sesion} />);
  }

  it("D1: las series por día usan dd/MM/yyyy sin correr el día, en la gráfica y en la tabla", async () => {
    const datos = await casosDeUso.dashboard.obtenerResumen({ periodo: "mes" });
    datos.series.ordenesPorDia = [{ fecha: "2026-12-14", valor: 3 }];
    datos.series.ingresosPorDia = [{ fecha: "2026-12-01", valor: 0 }];
    const pantalla = abrir(DashboardInicio, { casosDeUso, sesion });
    ganchos.carga = { estado: "listo", datos, error: null, cargar: vi.fn() };
    const graficas = buscar(pantalla.pintar(), (n) => n.type === GraficaAccesible);
    expect(graficas.slice(0, 2).map((n) => n.props.etiquetas)).toEqual([["14/12/2026"], ["01/12/2026"]]);

    const html = await htmlDeInicio();
    expect(html).toMatch(/<th scope="row"[^>]*>14\/12\/2026<\/th>/);
    expect(html).toMatch(/<th scope="row"[^>]*>01\/12\/2026<\/th>/);
    expect(html).not.toMatch(/>\d{4}-\d{2}-\d{2}</);
  });

  it.each([
    ["D1", DashboardInicio], ["D2", DashboardReportes], ["D3", BitacoraOrdenes], ["D4", BitacoraSeguridad],
  ])("%s: no anida otro main y conserva el nombre de la región, con y sin permiso", (_id, Pantalla) => {
    ganchos.carga = { estado: "cargando", datos: null, error: null, cargar: vi.fn() };
    for (const actual of [sesion, { ...sesion, permisos: [] }]) {
      const html = pintarPantalla(<Pantalla casosDeUso={casosDeUso} sesion={actual} />);
      expect(html).not.toContain("<main");
      const [, id] = /^<section[^>]*aria-labelledby="([^"]+)"/.exec(html);
      expect(html).toContain(`<h1 id="${id}"`);
    }
  });

  it("D1: los encabezados no saltan de nivel", async () => {
    const niveles = [...(await htmlDeInicio()).matchAll(/<h([1-6])/g)].map((m) => Number(m[1]));
    expect(niveles).toEqual([1, 2, 2, 2, 2]);
  });

  it("D1: el nombre de cada tarjeta enlazada es su texto visible, con la variación", async () => {
    const html = await htmlDeInicio();
    const tarjetas = html.match(/<a [^>]*class="block[^>]*>/g);
    expect(tarjetas.length).toBeGreaterThan(0);
    for (const tarjeta of tarjetas) expect(tarjeta).not.toContain("aria-label");
  });

  it("el canvas queda oculto para no anunciar una imagen sin nombre dentro de otra", async () => {
    const lienzos = (await htmlDeInicio()).match(/<canvas[^>]*>/g);
    expect(lienzos).toHaveLength(3);
    for (const lienzo of lienzos) expect(lienzo).toContain('aria-hidden="true"');
  });
});

// Pantallas F1–F9: manifiestos, estados de carga y lo que dibuja cada vista.
// Dueño: front-flujo-ordenes.

import { describe, expect, it } from "vitest";

import { RUTAS_MIS_ORDENES } from "../../mis-ordenes/rutas.js";
import PaginaMisOrdenes, { ListaMisOrdenes, TarjetaMiOrden } from "../../mis-ordenes/PaginaMisOrdenes.jsx";
import PaginaSeguimiento from "../../mis-ordenes/PaginaSeguimiento.jsx";
import PaginaCotizacion, { VistaCotizacion } from "../../mis-ordenes/PaginaCotizacion.jsx";
import PaginaCalificar, { CalificacionEnviada, FormularioCalificar, modoDeCalificacion } from "../../mis-ordenes/PaginaCalificar.jsx";
import { fraseDelHistorial, tieneCotizacionPorRevisar } from "../../mis-ordenes/textosCliente.js";
import { entregaVencida, folioDeRuta } from "../compartido/presentacion.js";
import PaginaDetalleOrden from "../detalle/PaginaDetalleOrden.jsx";
import { FILTROS_VACIOS } from "../lista/filtros.js";
import PaginaOrdenes from "../lista/PaginaOrdenes.jsx";
import PanelFiltros from "../lista/PanelFiltros.jsx";
import { ModalEditarOrden } from "../modales/ModalesDeOrden.jsx";
import TablaOrdenes from "../lista/TablaOrdenes.jsx";
import { ALTA_DE_CLIENTE_DISPONIBLE, ALTA_DE_EQUIPO_DISPONIBLE } from "../nueva/altasDesdeNuevaOrden.jsx";
import PaginaNuevaOrden from "../nueva/PaginaNuevaOrden.jsx";
import { RUTAS_ORDENES } from "../rutas.js";
import { agruparParaElTecnico } from "../tecnico/agrupar.js";
import PaginaPanelTecnico, { IndicadorDelTecnico, VistaPanelTecnico } from "../tecnico/PaginaPanelTecnico.jsx";
import PaginaTicket from "../ticket/PaginaTicket.jsx";
import { llevaSeccionEntrega, textoDeAccesorios } from "../ticket/VistaTicket.jsx";
import { HOY_DE_PRUEBA, renderizar, textoDe } from "./ayudas.jsx";

const corta = (cambios = {}) => ({
  folio: 1010,
  estado: "recibido",
  estadoEtiqueta: "Recibido",
  prioridad: "normal",
  cliente: { id: 1, nombreCompleto: "María López Hernández" },
  equipo: { id: 1, tipo: "celular", marca: "Samsung", modelo: "Galaxy A54" },
  tecnico: { id: 3, nombre: "Luis Pérez Gómez" },
  fechaRecepcion: "2026-12-01T10:15:00-06:00",
  fechaEntregaEstimada: "2026-12-05",
  ...cambios,
});

/** Casos de uso que nunca responden: la pantalla se queda «cargando». */
const pendiente = () => new Promise(() => {});
const casosQueCargan = new Proxy(
  {},
  { get: () => new Proxy({}, { get: () => pendiente }) },
);

describe("manifiestos de rutas (4.3, 4.4 y 3.2)", () => {
  it("F1–F5 con su ruta, permiso y layout", () => {
    expect(RUTAS_ORDENES.map(({ id, ruta, permiso }) => [id, ruta, permiso])).toEqual([
      ["F1", "/ordenes/nueva", "ordenes:crear"],
      ["F2", "/ordenes", "ordenes:ver"],
      ["F3", "/ordenes/:folio", "ordenes:ver"],
      ["F4", "/ordenes/:folio/ticket", "ordenes:ver"],
      ["F5", "/tecnico", "ordenes:diagnosticar"],
    ]);
  });

  it("F6–F9 con su ruta y permiso", () => {
    expect(RUTAS_MIS_ORDENES.map(({ id, ruta, permiso }) => [id, ruta, permiso])).toEqual([
      ["F6", "/mis-ordenes", "ordenes:ver"],
      ["F7", "/mis-ordenes/:folio", "ordenes:ver"],
      ["F8", "/mis-ordenes/:folio/cotizacion", "ordenes:aprobar"],
      ["F9", "/mis-ordenes/:folio/calificar", "ordenes:calificar"],
    ]);
  });

  it("los elementos del menú son los de la tabla 3.2", () => {
    const menu = [...RUTAS_ORDENES, ...RUTAS_MIS_ORDENES]
      .filter((ruta) => ruta.menu)
      .map(({ ruta, menu: { grupo, etiqueta, icono } }) => [grupo, etiqueta, ruta, icono]);
    expect(menu).toEqual([
      ["Operación", "Nueva orden", "/ordenes/nueva", "add_circle"],
      ["Operación", "Órdenes", "/ordenes", "receipt_long"],
      ["Operación", "Mi panel", "/tecnico", "engineering"],
      ["Mi cuenta", "Mis órdenes", "/mis-ordenes", "inventory_2"],
    ]);
  });

  it("cada ruta carga una página (exportación por defecto) con layout «app»", async () => {
    for (const ruta of [...RUTAS_ORDENES, ...RUTAS_MIS_ORDENES]) {
      const modulo = await ruta.cargar();
      expect(typeof modulo.default, ruta.id).toBe("function");
      expect(ruta.layout).toBe("app");
      expect(ruta.titulo).toBeTruthy();
    }
  });
});

describe("estado de carga de cada pantalla", () => {
  const casos = [
    [PaginaNuevaOrden, "/ordenes/nueva", undefined, "Nueva orden"],
    [PaginaOrdenes, "/ordenes", undefined, "Buscando órdenes…"],
    [PaginaDetalleOrden, "/ordenes/1004", "/ordenes/:folio", "Cargando la orden…"],
    [PaginaTicket, "/ordenes/1004/ticket", "/ordenes/:folio/ticket", "Preparando el ticket…"],
    [PaginaPanelTecnico, "/tecnico", undefined, "Cargando tus órdenes…"],
    [PaginaMisOrdenes, "/mis-ordenes", undefined, "Cargando tus órdenes…"],
    [PaginaSeguimiento, "/mis-ordenes/1001", "/mis-ordenes/:folio", "Cargando tu orden…"],
    [PaginaCotizacion, "/mis-ordenes/1001/cotizacion", "/mis-ordenes/:folio/cotizacion", "Cargando tu cotización…"],
    [PaginaCalificar, "/mis-ordenes/1006/calificar", "/mis-ordenes/:folio/calificar", "Cargando tu orden…"],
  ];
  for (const [Pagina, ruta, patron, texto] of casos) {
    it(`${ruta} se dibuja mientras carga`, () => {
      const html = renderizar(<Pagina />, { casosDeUso: casosQueCargan, ruta, patron });
      expect(textoDe(html)).toContain(texto);
    });
  }
});

describe("F1 — nueva orden", () => {
  it("muestra los campos de 6.8 y aún no ofrece altas de cliente ni equipo (formularios de CRUD pendientes)", () => {
    const texto = textoDe(renderizar(<PaginaNuevaOrden />, { casosDeUso: casosQueCargan, ruta: "/ordenes/nueva" }));
    for (const etiqueta of ["Cliente", "Equipo", "Falla que reporta el cliente", "Categoría de la falla", "Accesorios recibidos", "Otros accesorios", "Prioridad", "Fecha estimada de entrega", "Técnico asignado", "Registrar orden"]) {
      expect(texto).toContain(etiqueta);
    }
    expect(texto).toContain("Primero elige al cliente.");
    expect(ALTA_DE_CLIENTE_DISPONIBLE).toBe(false);
    expect(ALTA_DE_EQUIPO_DISPONIBLE).toBe(false);
    expect(texto).not.toContain("Nuevo cliente");
  });
});

describe("F2 — lista de órdenes", () => {
  it("los filtros de la dirección prenden su atajo (enlace del dashboard)", () => {
    const html = renderizar(<PaginaOrdenes />, { casosDeUso: casosQueCargan, ruta: "/ordenes?estado=revision" });
    expect(html).toMatch(/aria-pressed="true"[^>]*>.*?Esperando aprobación/);
    expect(html).toMatch(/aria-pressed="false"[^>]*>.*?Urgentes/);
  });

  it("columnas de 7.5 y fecha vencida en peligro, con ícono y texto, solo si la orden sigue abierta", () => {
    const html = renderizar(
      <TablaOrdenes
        hoy={HOY_DE_PRUEBA}
        ordenes={[
          corta({ folio: 1, prioridad: "urgente" }),
          corta({ folio: 2, estado: "entregado" }),
          corta({ folio: 3, fechaEntregaEstimada: "2026-12-20", tecnico: null }),
        ]}
      />,
    );
    const texto = textoDe(html);
    for (const columna of ["Folio", "Estado", "Cliente", "Equipo", "Técnico", "Prioridad", "Recibida", "Entrega estimada"]) {
      expect(texto).toContain(columna);
    }
    expect(texto).toContain("Sin asignar");
    expect(texto).toContain("Urgente");
    // Una vencida (la 1); la entregada y la de fecha futura no. Se cuenta en la tabla (la vista de escritorio).
    const tabla = html.slice(html.indexOf("<table"), html.indexOf("</table>"));
    expect(tabla.match(/\(fecha vencida\)/g)).toHaveLength(1);
    expect(entregaVencida(corta(), HOY_DE_PRUEBA)).toBe(true);
    expect(entregaVencida(corta({ estado: "devuelto" }), HOY_DE_PRUEBA)).toBe(false);
    expect(entregaVencida(corta({ fechaEntregaEstimada: HOY_DE_PRUEBA }), HOY_DE_PRUEBA)).toBe(false);
  });

  it("sin órdenes muestra el estado vacío que le pasan", () => {
    const html = renderizar(<TablaOrdenes ordenes={[]} vacio={<p>No hay órdenes con estos filtros</p>} />);
    expect(textoDe(html)).toContain("No hay órdenes con estos filtros");
  });
});

describe("F4 — ticket", () => {
  it("la sección «Entrega» solo va en órdenes entregadas o devueltas", () => {
    expect(llevaSeccionEntrega({ estado: "entregado" })).toBe(true);
    expect(llevaSeccionEntrega({ estado: "devuelto" })).toBe(true);
    for (const estado of ["recibido", "diagnostico", "revision", "arreglando", "terminado", "rechazado"]) {
      expect(llevaSeccionEntrega({ estado })).toBe(false);
    }
  });

  it("accesorios recibidos con los otros accesorios, o «Ninguno»", () => {
    expect(textoDeAccesorios({ accesorios: [{ id: 1, nombre: "Cargador" }], otrosAccesorios: "Funda morada" })).toBe("Cargador, Funda morada");
    expect(textoDeAccesorios({ accesorios: [], otrosAccesorios: "" })).toBe("Ninguno");
  });
});

describe("F5 — panel del técnico", () => {
  it("cuatro columnas de 4.7, urgentes arriba, y las cerradas fuera", () => {
    const columnas = agruparParaElTecnico([
      corta({ folio: 1, estado: "recibido", fechaEntregaEstimada: "2026-12-01" }),
      corta({ folio: 2, estado: "diagnostico", prioridad: "urgente", fechaEntregaEstimada: "2026-12-30" }),
      corta({ folio: 3, estado: "revision" }),
      corta({ folio: 4, estado: "arreglando" }),
      corta({ folio: 5, estado: "terminado" }),
      corta({ folio: 6, estado: "entregado" }),
    ]);
    expect(columnas.map((columna) => columna.titulo)).toEqual([
      "Por diagnosticar",
      "Esperando al cliente",
      "En reparación",
      "Terminadas",
    ]);
    expect(columnas.map((columna) => columna.elementos.map((orden) => orden.folio))).toEqual([[2, 1], [3], [4], [5]]);
  });

  it("«Terminadas» muestra todas las que están en terminado, sin filtrar por fecha", () => {
    const columnas = agruparParaElTecnico([
      corta({ folio: 7, estado: "terminado", fechaRecepcion: "2025-01-10", fechaEntregaEstimada: "2025-01-15" }),
      corta({ folio: 8, estado: "terminado", fechaEntregaEstimada: "2026-12-20" }),
      corta({ folio: 9, estado: "devuelto" }),
    ]);
    const terminadas = columnas.find((columna) => columna.clave === "terminadas");
    expect(terminadas.titulo).toBe("Terminadas");
    expect(terminadas.elementos.map((orden) => orden.folio)).toEqual([7, 8]);
    expect(agruparParaElTecnico([]).find((columna) => columna.clave === "terminadas").vacio).toBe("No tienes equipos reparados esperando la entrega.");
  });

  it("en pantallas pequeñas las columnas son pestañas; las urgentes van marcadas", () => {
    const html = renderizar(<VistaPanelTecnico hoy={HOY_DE_PRUEBA} ordenes={[corta({ prioridad: "urgente" })]} />);
    expect(html).toContain('role="tablist"');
    expect(textoDe(html)).toContain("Urgente");
  });

  it("indicadores: «Sin datos» si el valor es null; sin variación si viene null", () => {
    const sinDatos = textoDe(renderizar(<IndicadorDelTecnico indicador={{ id: "terminadasEnPeriodo", etiqueta: "Terminadas", valor: null, unidad: "ordenes", variacion: 0.5 }} />));
    expect(sinDatos).toContain("Sin datos");
    expect(sinDatos).not.toContain("%");
    const conVariacion = textoDe(renderizar(<IndicadorDelTecnico indicador={{ id: "terminadasEnPeriodo", etiqueta: "Terminadas", valor: 8, unidad: "ordenes", variacion: 0.12 }} />));
    expect(conVariacion).toContain("▲ +12 %");
    const existencias = textoDe(renderizar(<IndicadorDelTecnico indicador={{ id: "misAbiertas", etiqueta: "Abiertas", valor: 3, unidad: "ordenes", variacion: null }} />));
    expect(existencias).not.toContain("%");
  });
});

describe("portal del cliente (F6–F9)", () => {
  it("F6: tarjetas (no tabla) y aviso solo con cotización por revisar", () => {
    const html = renderizar(<ListaMisOrdenes ordenes={[corta({ folio: 1, estado: "revision" }), corta({ folio: 2, estado: "arreglando" })]} />);
    expect(html).not.toContain("<table");
    expect(textoDe(html).match(/Tienes una cotización por revisar/g)).toHaveLength(1);
    expect(html).toContain('href="/mis-ordenes/1/cotizacion"');
    expect(tieneCotizacionPorRevisar(corta({ estado: "terminado" }))).toBe(false);
    expect(textoDe(renderizar(<TarjetaMiOrden orden={corta()} />))).toContain("Ver seguimiento");
    expect(textoDe(renderizar(<ListaMisOrdenes ordenes={[]} />))).toContain("Aún no tienes órdenes");
  });

  it("F7: frases sencillas en el historial", () => {
    expect(fraseDelHistorial({ estadoNuevo: "arreglando" })).toBe("Tu equipo está en reparación");
    expect(fraseDelHistorial({ estadoNuevo: "otro" })).toBe("Tu orden cambió");
  });

  it("F8: sin aprobar ni rechazar en accionesPermitidas, no hay botones", () => {
    const orden = {
      folio: 1001,
      equipo: { tipo: "celular", marca: "Samsung", modelo: "Galaxy A54" },
      diagnosticoTecnico: "Display dañado.",
      cotizacion: { servicio: null, costoRefaccion: 850, costoManoObra: 400, cargoDiagnostico: 150, total: 1400, aprobada: true },
      accionesPermitidas: [],
    };
    const texto = textoDe(renderizar(<VistaCotizacion orden={orden} />));
    expect(texto).not.toContain("Aprobar reparación");
    expect(texto).toContain("No hay nada por responder");
    expect(texto).toContain("$1,400.00");
    const soloRechazar = textoDe(renderizar(<VistaCotizacion orden={{ ...orden, accionesPermitidas: ["rechazar"] }} />));
    expect(soloRechazar).toContain("Rechazar");
    expect(soloRechazar).not.toContain("Aprobar reparación");
  });

  it("F9: solo lectura si ya calificó; formulario si «calificar» viene permitido; si no, un aviso", () => {
    const calificacion = { puntuacion: 4, comentario: "Bien", fecha: "2026-11-01T10:00:00-06:00" };
    expect(modoDeCalificacion({ calificacion, accionesPermitidas: ["calificar"] })).toBe("leer");
    expect(modoDeCalificacion({ calificacion: null, accionesPermitidas: ["calificar"] })).toBe("calificar");
    expect(modoDeCalificacion({ calificacion: null, accionesPermitidas: [] })).toBe("noDisponible");
    expect(renderizar(<CalificacionEnviada calificacion={calificacion} />)).toContain('aria-label="Calificación: 4 de 5 estrellas"');
    const formulario = renderizar(<FormularioCalificar orden={{ folio: 1006 }} />, { casosDeUso: casosQueCargan });
    expect(formulario.match(/type="radio"/g)).toHaveLength(5);
    expect(formulario).toContain("size-11"); // 44 px de área táctil
    expect(textoDe(formulario)).toContain("Enviar calificación");
  });

  it("las cuatro pantallas usan la densidad cómoda (44 px) del portal", () => {
    for (const [Pagina, ruta, patron] of [
      [PaginaMisOrdenes, "/mis-ordenes"],
      [PaginaSeguimiento, "/mis-ordenes/1", "/mis-ordenes/:folio"],
      [PaginaCotizacion, "/mis-ordenes/1/cotizacion", "/mis-ordenes/:folio/cotizacion"],
      [PaginaCalificar, "/mis-ordenes/1/calificar", "/mis-ordenes/:folio/calificar"],
    ]) {
      expect(renderizar(<Pagina />, { casosDeUso: casosQueCargan, ruta, patron })).toContain("densidad-comoda");
    }
  });
});

describe("folio de la ruta", () => {
  it("solo números positivos", () => {
    expect(folioDeRuta("1004")).toBe(1004);
    expect(folioDeRuta("abc")).toBeNull();
    expect(folioDeRuta("0")).toBeNull();
    expect(folioDeRuta(undefined)).toBeNull();
  });
});

describe("técnico asignado según useSesion().puede(\"tecnicos:ver\") (10.2)", () => {
  const nada = () => {};
  const ordenRecibida = { folio: 1002, tecnico: { id: 3 }, prioridad: "normal", fechaEntregaEstimada: "2026-12-12" };

  it("recepcionista: ve el filtro de técnico en F2, el selector en F1 y en M1", () => {
    const panel = textoDe(renderizar(<PanelFiltros filtros={FILTROS_VACIOS} verTecnicos tecnicos={[]} alAplicar={nada} alLimpiar={nada} />));
    expect(panel).toContain("Técnico");
    const nueva = textoDe(renderizar(<PaginaNuevaOrden />, { casosDeUso: casosQueCargan, ruta: "/ordenes/nueva", rol: "recepcionista" }));
    expect(nueva).toContain("Técnico asignado");
    const editar = textoDe(renderizar(<ModalEditarOrden orden={ordenRecibida} alCerrar={nada} alTerminar={nada} alCambiarLaOrden={nada} />, { casosDeUso: casosQueCargan, rol: "recepcionista" }));
    expect(editar).toContain("Técnico asignado");
  });

  it("técnico: no ve el filtro de técnico en F2 ni el selector en F1", () => {
    renderizar(<PaginaOrdenes />, { casosDeUso: casosQueCargan, ruta: "/ordenes", rol: "tecnico" });
    const panel = textoDe(renderizar(<PanelFiltros filtros={FILTROS_VACIOS} verTecnicos={false} tecnicos={[]} alAplicar={nada} alLimpiar={nada} />, { rol: "tecnico" }));
    expect(panel).not.toContain("Técnico");
    expect(panel).toContain("Prioridad");
    const nueva = textoDe(renderizar(<PaginaNuevaOrden />, { casosDeUso: casosQueCargan, ruta: "/ordenes/nueva", rol: "tecnico" }));
    expect(nueva).not.toContain("Técnico asignado");
  });

  it("con permiso, si la lista falla se avisa en el campo (no se oculta)", () => {
    const panel = textoDe(renderizar(<PanelFiltros filtros={FILTROS_VACIOS} verTecnicos tecnicos={[]} errorTecnicos alAplicar={nada} alLimpiar={nada} />));
    expect(panel).toContain("Técnico");
    expect(panel).toContain("No se pudo cargar la lista de técnicos.");
  });
});

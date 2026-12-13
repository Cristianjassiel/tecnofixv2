// Dashboard, reportes y salud simulados (técnico 11.1 y 11.2, contratos.md 5.5
// y 5.6). Dueño: front-arquitecto.
//
// Los indicadores los calcula el backend; aquí se reproducen con las reglas de
// 11.1 y 11.2 y de backend/apps/reportes/services.py y selectors.py, para que
// las pantallas vean los mismos números, nulos y órdenes que con la API.

import { CODIGOS_ERROR, crearErrorApi, errorDeValidacion } from "../../../domain/entidades/errores.js";
import {
  ESTADOS_ORDEN,
  FORMATOS_DESCARGA,
  METODOS_PAGO,
  PERIODOS_DASHBOARD,
  PERIODO_DASHBOARD_POR_DEFECTO,
  TIPOS_EQUIPO,
  valoresDe,
} from "../../../domain/entidades/opciones.js";
import { RANGO_MAXIMO_DIAS_REPORTES } from "../../../domain/rules/formularios.js";
import {
  diasEntre,
  esFechaValida,
  fechaEnMexico,
  primerDiaDelAnio,
  primerDiaDelMes,
  sumarDias,
} from "../../../domain/rules/fechas.js";
import { estaCerrada, ordenesVisibles } from "../flujo.js";
import { aPersona } from "../serializar.js";
import { nombreCompletoDe, redondear } from "../utilidades.js";

const fechaDe = (iso) => fechaEnMexico(new Date(iso));
const dentro = (fecha, desde, hasta) => fecha >= desde && fecha <= hasta;
const promedio = (valores) =>
  valores.length === 0 ? null : valores.reduce((suma, valor) => suma + valor, 0) / valores.length;

/** variacion de services.py: (actual − anterior) ÷ anterior con 4 decimales; null si no aplica. */
export const variacion = (actual, anterior) =>
  actual === null || anterior === null || anterior === 0
    ? null
    : Math.round(((actual - anterior) / anterior) * 10_000) / 10_000;

/** ETIQUETAS de services.py. */
export const ETIQUETAS_INDICADORES = Object.freeze({
  ordenesAbiertas: "Órdenes abiertas",
  ingresos: "Ingresos",
  tiempoPromedio: "Tiempo promedio de reparación",
  calificacionPromedio: "Calificación promedio",
  cotizacionesPendientes: "Cotizaciones sin respuesta",
  listasParaEntregar: "Listas para entregar",
  fechaVencida: "Con fecha de entrega vencida",
  recibidasHoy: "Recibidas hoy",
  cobradoHoy: "Cobrado hoy",
  misAbiertas: "Mis órdenes abiertas",
  misUrgentes: "Mis órdenes urgentes",
  porDiagnosticar: "Por diagnosticar",
  enReparacion: "En reparación",
  terminadasEnPeriodo: "Terminadas en el periodo",
});

/**
 * Los ocho indicadores que cuentan existencias del momento: su variacion es
 * siempre null (documento del frontend 8.1, técnico 11.1, contratos.md 5.5).
 */
export const INDICADORES_SIN_VARIACION = Object.freeze([
  "ordenesAbiertas",
  "cotizacionesPendientes",
  "listasParaEntregar",
  "fechaVencida",
  "misAbiertas",
  "misUrgentes",
  "porDiagnosticar",
  "enReparacion",
]);

/** Último día que acepta un reporte (FECHA_MAXIMA de services.py). */
const FECHA_MAXIMA = "9999-12-30";

/** Rango «desde»–«hasta» del periodo del dashboard, y el anterior de igual duración. */
export function rangoDelPeriodo(periodo, hoy) {
  let desde;
  if (periodo === "7d") desde = sumarDias(hoy, -6);
  else if (periodo === "30d") desde = sumarDias(hoy, -29);
  else if (periodo === "mes") desde = primerDiaDelMes(hoy);
  else desde = primerDiaDelAnio(hoy);
  return { desde, hasta: hoy, anterior: rangoAnterior(desde, hoy) };
}

function rangoAnterior(desde, hasta) {
  const duracion = diasEntre(desde, hasta) + 1;
  const hastaAnterior = sumarDias(desde, -1);
  return { desde: sumarDias(hastaAnterior, -(duracion - 1)), hasta: hastaAnterior };
}

/** Cada día del rango, en orden. */
function fechasDelRango(desde, hasta) {
  const fechas = [];
  for (let fecha = desde; fecha <= hasta; fecha = sumarDias(fecha, 1)) fechas.push(fecha);
  return fechas;
}

/** @param {ReturnType<import("./contexto.js").crearContexto>} ctx */
export function crearReportesSimulados(ctx) {
  const datos = () => ctx.datos;
  const equipoDe = (orden) => datos().equipos.find((e) => e.id === orden.equipoId);

  /** Fechas (día en México) en que la orden pasó a «estado», según el historial. */
  const fechasDelEstado = (orden, estado) =>
    datos()
      .historial.filter((e) => e.folio === orden.folio && e.estadoNuevo === estado)
      .map((e) => fechaDe(e.fecha));
  const llegoEnRango = (orden, estado, desde, hasta) =>
    fechasDelEstado(orden, estado).some((fecha) => dentro(fecha, desde, hasta));

  const recibidaEn = (orden, desde, hasta) => dentro(fechaDe(orden.fechaRecepcion), desde, hasta);
  /** Cobradas (entregadas o devueltas) con fecha de entrega en el rango. */
  const cobradasEn = (ordenes, desde, hasta) =>
    ordenes.filter((o) => estaCerrada(o) && o.fechaEntrega && dentro(fechaDe(o.fechaEntrega), desde, hasta));
  const entregadasEn = (ordenes, desde, hasta) =>
    cobradasEn(ordenes, desde, hasta).filter((o) => o.estado === "entregado");
  const sumaCobrada = (ordenes) => redondear(ordenes.reduce((suma, o) => suma + (o.costoFinal ?? 0), 0));
  const diasDeReparacion = (orden) =>
    (Date.parse(orden.fechaEntrega) - Date.parse(orden.fechaRecepcion)) / 86_400_000;
  /** Días promedio de recepción a entrega, con 1 decimal; null sin datos (_dias). */
  const diasPromedio = (ordenes) => {
    const valor = promedio(ordenes.map(diasDeReparacion));
    return valor === null ? null : Math.round(valor * 10) / 10;
  };
  const calificacionPromedio = (ordenes, desde, hasta) => {
    const valor = promedio(
      ordenes
        .filter((o) => o.calificacion && dentro(fechaDe(o.calificacion.fecha), desde, hasta))
        .map((o) => o.calificacion.puntuacion),
    );
    return valor === null ? null : Math.round(valor * 10) / 10;
  };

  /** _indicador: sin «anterior», la variacion es null (existencias del momento). */
  function indicador(id, valor, unidad, anterior) {
    return {
      id,
      etiqueta: ETIQUETAS_INDICADORES[id],
      valor,
      unidad,
      variacion: anterior === undefined ? null : variacion(valor, anterior),
    };
  }

  /** Las 8 opciones de estado de las órdenes recibidas en el rango, de mayor a menor. */
  function ordenesPorEstado(ordenes, desde, hasta) {
    const recibidas = ordenes.filter((o) => recibidaEn(o, desde, hasta));
    return ESTADOS_ORDEN.map(({ valor, etiqueta }) => ({
      estado: valor,
      etiqueta,
      valor: recibidas.filter((o) => o.estado === valor).length,
    })).sort((a, b) => b.valor - a.valor); // estable: empates en el orden del flujo
  }

  function actividadReciente(folios) {
    return datos()
      .historial.filter((e) => folios.has(e.folio))
      .sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha) || b.id - a.id)
      .slice(0, 10)
      .map((e) => {
        const usuario = datos().usuarios.find((u) => u.id === e.usuarioId);
        return {
          folio: e.folio,
          estadoNuevo: e.estadoNuevo,
          usuario: usuario ? nombreCompletoDe(usuario) || usuario.usuario : "",
          fecha: e.fecha,
        };
      });
  }

  /** Lee y revisa «desde» y «hasta» de un reporte (ParametrosReporteSerializer). */
  function leerRango(parametros = {}) {
    const errores = {};
    for (const campo of ["desde", "hasta"]) {
      const valor = parametros[campo];
      if (!valor) continue;
      if (!esFechaValida(valor)) errores[campo] = "Escribe una fecha válida.";
      else if (valor > FECHA_MAXIMA) errores[campo] = "Escribe una fecha anterior al 31/12/9999.";
    }
    if (Object.keys(errores).length > 0) throw errorDeValidacion(errores);
    // Sin «hasta», hoy; sin «desde», el primer día del mes de «hasta» (rango_de_reporte).
    const hasta = parametros.hasta || ctx.hoy();
    const desde = parametros.desde || primerDiaDelMes(hasta);
    if (hasta < desde) {
      throw errorDeValidacion({ hasta: "La fecha final no puede ser anterior a la inicial." });
    }
    if (diasEntre(desde, hasta) + 1 > RANGO_MAXIMO_DIAS_REPORTES) {
      throw errorDeValidacion({ hasta: `El periodo no puede pasar de ${RANGO_MAXIMO_DIAS_REPORTES} días.` });
    }
    return { desde, hasta };
  }

  /** Persona con desempate por nombre (sin distinguir mayúsculas) e id. */
  const porNombreDeTecnico = (filas) =>
    filas.sort(
      (a, b) =>
        a.tecnico.nombre.toLowerCase().localeCompare(b.tecnico.nombre.toLowerCase(), "es") ||
        a.tecnico.id - b.tecnico.id,
    );

  const REPORTES = {
    "ordenes-por-tecnico": ({ desde, hasta }) => {
      // Técnicos con algún número distinto de cero, más los activos sin
      // movimiento en ceros (selectors.ordenes_por_tecnico y tecnicos_activos).
      const filas = [];
      for (const tecnico of datos().usuarios) {
        const suyas = datos().ordenes.filter((o) => o.tecnicoId === tecnico.id);
        const fila = {
          tecnico: aPersona(datos(), tecnico.id),
          recibidas: suyas.filter((o) => recibidaEn(o, desde, hasta)).length,
          terminadas: suyas.filter((o) => llegoEnRango(o, "terminado", desde, hasta)).length,
          entregadas: entregadasEn(suyas, desde, hasta).length,
          abiertas: suyas.filter((o) => recibidaEn(o, desde, hasta) && !estaCerrada(o)).length,
        };
        const conMovimiento = fila.recibidas || fila.terminadas || fila.entregadas || fila.abiertas;
        if (conMovimiento || (tecnico.rol === "tecnico" && tecnico.activo)) filas.push(fila);
      }
      return { desde, hasta, filas: porNombreDeTecnico(filas) };
    },

    "tiempo-promedio": ({ desde, hasta }) => {
      const entregadas = entregadasEn(datos().ordenes, desde, hasta);
      const porTipoEquipo = valoresDe(TIPOS_EQUIPO)
        .map((tipoEquipo) => {
          const delTipo = entregadas.filter((o) => equipoDe(o).tipo === tipoEquipo);
          return { tipoEquipo, diasPromedio: diasPromedio(delTipo), ordenes: delTipo.length };
        })
        .filter((fila) => fila.ordenes > 0);
      const tecnicos = [...new Set(entregadas.map((o) => o.tecnicoId).filter((id) => id !== null))];
      const porTecnico = porNombreDeTecnico(
        tecnicos.map((tecnicoId) => {
          const suyas = entregadas.filter((o) => o.tecnicoId === tecnicoId);
          return { tecnico: aPersona(datos(), tecnicoId), diasPromedio: diasPromedio(suyas), ordenes: suyas.length };
        }),
      );
      return { desde, hasta, porTipoEquipo, porTecnico };
    },

    ingresos: ({ desde, hasta }) => {
      const cobradas = cobradasEn(datos().ordenes, desde, hasta);
      const delDia = (fecha, estado) =>
        sumaCobrada(cobradas.filter((o) => o.estado === estado && fechaDe(o.fechaEntrega) === fecha));
      const reparaciones = sumaCobrada(cobradas.filter((o) => o.estado === "entregado"));
      const diagnosticos = sumaCobrada(cobradas.filter((o) => o.estado === "devuelto"));
      return {
        desde,
        hasta,
        total: redondear(reparaciones + diagnosticos),
        reparaciones,
        diagnosticos,
        // Cada día del rango, también los que no tuvieron cobros.
        porDia: fechasDelRango(desde, hasta).map((fecha) => {
          const deReparaciones = delDia(fecha, "entregado");
          const deDiagnosticos = delDia(fecha, "devuelto");
          return {
            fecha,
            reparaciones: deReparaciones,
            diagnosticos: deDiagnosticos,
            total: redondear(deReparaciones + deDiagnosticos),
          };
        }),
        // Los tres métodos de pago, en el orden de MetodoPago.
        porMetodoPago: valoresDe(METODOS_PAGO).map((metodoPago) => ({
          metodoPago,
          valor: sumaCobrada(cobradas.filter((o) => o.metodoPago === metodoPago)),
        })),
      };
    },

    "fallas-frecuentes": ({ desde, hasta }) => {
      const conteo = new Map();
      for (const orden of datos().ordenes) {
        if (!recibidaEn(orden, desde, hasta)) continue;
        const clave = `${orden.categoriaFalla}|${equipoDe(orden).tipo}`;
        conteo.set(clave, (conteo.get(clave) ?? 0) + 1);
      }
      return {
        desde,
        hasta,
        // -total, categoriaFalla, tipoEquipo.
        filas: [...conteo.entries()]
          .map(([clave, total]) => {
            const [categoriaFalla, tipoEquipo] = clave.split("|");
            return { categoriaFalla, tipoEquipo, total };
          })
          .sort(
            (a, b) =>
              b.total - a.total ||
              (a.categoriaFalla < b.categoriaFalla ? -1 : a.categoriaFalla > b.categoriaFalla ? 1 : 0) ||
              (a.tipoEquipo < b.tipoEquipo ? -1 : a.tipoEquipo > b.tipoEquipo ? 1 : 0),
          ),
      };
    },
  };

  function reporte(ruta) {
    const construir = REPORTES[ruta];
    if (!construir) throw crearErrorApi(CODIGOS_ERROR.NO_ENCONTRADO);
    return construir;
  }

  /** nombre_de_archivo de services.py. */
  function nombreDeArchivo(ruta, { desde, hasta }, formato) {
    const ultimoDia = sumarDias(primerDiaDelMes(sumarDias(primerDiaDelMes(desde), 31)), -1);
    const mismoMes = desde.slice(0, 7) === hasta.slice(0, 7);
    const mes = desde.endsWith("-01") && mismoMes && (hasta === ultimoDia || hasta === ctx.hoy());
    const periodo = mes ? desde.slice(0, 7) : `${desde}_${hasta}`;
    return `tecnofix-${ruta}-${periodo}.${formato}`;
  }

  return {
    dashboard: {
      obtenerResumen({ periodo } = {}) {
        const usuario = ctx.exigir("dashboard:ver");
        const elegido = periodo || PERIODO_DASHBOARD_POR_DEFECTO;
        if (!PERIODOS_DASHBOARD.includes(elegido)) {
          throw errorDeValidacion({ periodo: "Elige 7d, 30d, mes o anio." });
        }
        const hoy = ctx.hoy();
        const { desde, hasta, anterior } = rangoDelPeriodo(elegido, hoy);
        const visibles = ordenesVisibles(datos(), usuario);
        const abiertas = visibles.filter((o) => !estaCerrada(o));
        const folios = new Set(visibles.map((o) => o.folio));
        const cotizacionesPendientes = visibles.filter(
          (o) => o.estado === "revision" && o.cotizacion?.aprobada === null,
        ).length;
        const series = {};
        let indicadores = [];

        if (usuario.rol === "administrador") {
          const entregadas = entregadasEn(visibles, desde, hasta);
          indicadores = [
            indicador("ordenesAbiertas", abiertas.length, "ordenes"),
            indicador(
              "ingresos",
              sumaCobrada(cobradasEn(visibles, desde, hasta)),
              "mxn",
              sumaCobrada(cobradasEn(visibles, anterior.desde, anterior.hasta)),
            ),
            indicador(
              "tiempoPromedio",
              diasPromedio(entregadas),
              "dias",
              diasPromedio(entregadasEn(visibles, anterior.desde, anterior.hasta)),
            ),
            indicador(
              "calificacionPromedio",
              calificacionPromedio(visibles, desde, hasta),
              "estrellas",
              calificacionPromedio(visibles, anterior.desde, anterior.hasta),
            ),
            indicador("cotizacionesPendientes", cotizacionesPendientes, "ordenes"),
          ];
          // Cada día del periodo, también los días sin movimiento.
          const dias = fechasDelRango(desde, hasta);
          series.ordenesPorDia = dias.map((fecha) => ({
            fecha,
            valor: visibles.filter((o) => fechaDe(o.fechaRecepcion) === fecha).length,
          }));
          series.ingresosPorDia = dias.map((fecha) => ({
            fecha,
            valor: sumaCobrada(cobradasEn(visibles, fecha, fecha)),
          }));
        } else if (usuario.rol === "recepcionista") {
          // Los de «hoy» comparan hoy contra ayer, sin importar el periodo.
          const ayer = sumarDias(hoy, -1);
          const recibidasEl = (fecha) => visibles.filter((o) => fechaDe(o.fechaRecepcion) === fecha).length;
          indicadores = [
            indicador(
              "listasParaEntregar",
              visibles.filter((o) => o.estado === "terminado" || o.estado === "rechazado").length,
              "ordenes",
            ),
            indicador("cotizacionesPendientes", cotizacionesPendientes, "ordenes"),
            indicador("fechaVencida", abiertas.filter((o) => o.fechaEntregaEstimada < hoy).length, "ordenes"),
            indicador("recibidasHoy", recibidasEl(hoy), "ordenes", recibidasEl(ayer)),
            indicador(
              "cobradoHoy",
              sumaCobrada(cobradasEn(visibles, hoy, hoy)),
              "mxn",
              sumaCobrada(cobradasEn(visibles, ayer, ayer)),
            ),
          ];
        } else if (usuario.rol === "tecnico") {
          const terminadasEn = (rango) =>
            visibles.filter((o) => llegoEnRango(o, "terminado", rango.desde, rango.hasta)).length;
          indicadores = [
            indicador("misAbiertas", abiertas.length, "ordenes"),
            indicador("misUrgentes", abiertas.filter((o) => o.prioridad === "urgente").length, "ordenes"),
            indicador(
              "porDiagnosticar",
              visibles.filter((o) => o.estado === "recibido" || o.estado === "diagnostico").length,
              "ordenes",
            ),
            indicador("enReparacion", visibles.filter((o) => o.estado === "arreglando").length, "ordenes"),
            indicador("terminadasEnPeriodo", terminadasEn({ desde, hasta }), "ordenes", terminadasEn(anterior)),
          ];
        }
        series.ordenesPorEstado = ordenesPorEstado(visibles, desde, hasta);

        return {
          indicadores,
          series,
          actividadReciente: actividadReciente(folios),
          actualizadoEn: ctx.ahoraIso(),
        };
      },
    },

    reportes: {
      obtener(ruta, periodo = {}) {
        ctx.exigir("reportes:ver");
        const construir = reporte(ruta);
        return construir(leerRango(periodo));
      },
      descargar(ruta, { desde, hasta, formato } = {}) {
        const usuario = ctx.exigir("reportes:ver");
        const construir = reporte(ruta);
        if (!FORMATOS_DESCARGA.includes(formato)) {
          throw errorDeValidacion({ formato: "Elige json, xlsx o pdf." });
        }
        const rango = leerRango({ desde, hasta });
        const contenido = construir(rango);
        // Archivo simulado: el contenido es el JSON del reporte, no un Excel ni un PDF reales.
        const tipo =
          formato === "pdf"
            ? "application/pdf"
            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        const blob = new Blob([JSON.stringify(contenido, null, 2)], { type: tipo });
        ctx.auditar("reporte_exportado", usuario, null, {
          reporte: ruta,
          formato,
          desde: rango.desde,
          hasta: rango.hasta,
        });
        ctx.guardar();
        return { blob, nombreArchivo: nombreDeArchivo(ruta, rango, formato) };
      },
    },

    salud: {
      consultar() {
        return { estado: "ok", baseDatos: "ok" };
      },
    },
  };
}

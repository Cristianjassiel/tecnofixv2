// Dashboard, reportes y salud simulados (técnico 11.1 y 11.2, contratos.md 5.5
// y 5.6). Dueño: front-arquitecto.
//
// Los indicadores los calcula el backend; aquí se reproducen con las reglas de
// 11.1 para que las pantallas tengan números verosímiles. El backend de
// reportes todavía es un marcador (fase B3), así que los detalles que 11.1 no
// fija (etiquetas fuera del ejemplo, días sin movimiento en las series) son
// los de esta copia y quedan como duda abierta en el reporte del arquitecto.

import { CODIGOS_ERROR, crearErrorApi, errorDeValidacion } from "../../../domain/entidades/errores.js";
import {
  ESTADOS_ORDEN,
  FORMATOS_DESCARGA,
  PERIODOS_DASHBOARD,
  PERIODO_DASHBOARD_POR_DEFECTO,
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
const variacion = (actual, anterior) =>
  actual === null || anterior === null || anterior === 0
    ? null
    : redondear((actual - anterior) / anterior);

/** Rango «desde»–«hasta» del periodo del dashboard, y el anterior de igual duración. */
export function rangoDelPeriodo(periodo, hoy) {
  let desde;
  if (periodo === "7d") desde = sumarDias(hoy, -6);
  else if (periodo === "30d") desde = sumarDias(hoy, -29);
  else if (periodo === "mes") desde = primerDiaDelMes(hoy);
  else desde = primerDiaDelAnio(hoy);
  const duracion = diasEntre(desde, hoy) + 1;
  const hastaAnterior = sumarDias(desde, -1);
  return {
    desde,
    hasta: hoy,
    anterior: { desde: sumarDias(hastaAnterior, -(duracion - 1)), hasta: hastaAnterior },
  };
}

/** @param {ReturnType<import("./contexto.js").crearContexto>} ctx */
export function crearReportesSimulados(ctx) {
  const datos = () => ctx.datos;
  const equipoDe = (orden) => datos().equipos.find((e) => e.id === orden.equipoId);

  /** Fecha en que la orden llegó a un estado (último registro del historial). */
  function fechaDelEstado(orden, estado) {
    const eventos = datos().historial.filter((e) => e.folio === orden.folio && e.estadoNuevo === estado);
    return eventos.length === 0 ? null : fechaDe(eventos[eventos.length - 1].fecha);
  }

  const cerradasEn = (ordenes, desde, hasta) =>
    ordenes.filter((o) => estaCerrada(o) && o.fechaEntrega && dentro(fechaDe(o.fechaEntrega), desde, hasta));
  const sumaCobrada = (ordenes) => redondear(ordenes.reduce((suma, o) => suma + (o.costoFinal ?? 0), 0));
  const diasDeReparacion = (orden) =>
    (Date.parse(orden.fechaEntrega) - Date.parse(orden.fechaRecepcion)) / 86_400_000;
  const tiempoPromedio = (ordenes) => {
    const valor = promedio(ordenes.filter((o) => o.estado === "entregado").map(diasDeReparacion));
    return valor === null ? null : redondear(Math.round(valor * 10) / 10);
  };
  const calificacionPromedio = (ordenes, desde, hasta) => {
    const valor = promedio(
      ordenes
        .filter((o) => o.calificacion && dentro(fechaDe(o.calificacion.fecha), desde, hasta))
        .map((o) => o.calificacion.puntuacion),
    );
    return valor === null ? null : Math.round(valor * 10) / 10;
  };

  function indicador(id, etiqueta, valor, unidad, variacionValor = null) {
    return { id, etiqueta, valor: valor ?? 0, unidad, variacion: variacionValor };
  }

  function porDia(ordenes, fechaDeOrden, valorDeOrden) {
    const totales = new Map();
    for (const orden of ordenes) {
      const fecha = fechaDeOrden(orden);
      totales.set(fecha, (totales.get(fecha) ?? 0) + valorDeOrden(orden));
    }
    return [...totales.entries()]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([fecha, valor]) => ({ fecha, valor: redondear(valor) }));
  }

  function ordenesPorEstado(ordenes) {
    return ESTADOS_ORDEN.map(({ valor, etiqueta }) => ({
      estado: valor,
      etiqueta,
      valor: ordenes.filter((o) => o.estado === valor).length,
    }));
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
          usuario: usuario ? nombreCompletoDe(usuario) : "",
          fecha: e.fecha,
        };
      });
  }

  /** Lee y revisa «desde» y «hasta» de un reporte (11.2). */
  function leerRango(parametros = {}) {
    const hoy = ctx.hoy();
    const errores = {};
    const desde = parametros.desde || primerDiaDelMes(hoy);
    const hasta = parametros.hasta || hoy;
    if (!esFechaValida(desde)) errores.desde = "Escribe una fecha válida.";
    if (!esFechaValida(hasta)) errores.hasta = "Escribe una fecha válida.";
    if (Object.keys(errores).length === 0) {
      if (hasta < desde) errores.hasta = "La fecha final no puede ser anterior a la inicial.";
      else if (diasEntre(desde, hasta) + 1 > RANGO_MAXIMO_DIAS_REPORTES) {
        errores.hasta = `El rango no puede ser mayor a ${RANGO_MAXIMO_DIAS_REPORTES} días.`;
      }
    }
    if (Object.keys(errores).length > 0) throw errorDeValidacion(errores);
    return { desde, hasta };
  }

  const tecnicos = () =>
    datos()
      .usuarios.filter((u) => u.rol === "tecnico")
      .sort((a, b) => nombreCompletoDe(a).localeCompare(nombreCompletoDe(b), "es"));

  const REPORTES = {
    "ordenes-por-tecnico": ({ desde, hasta }) => ({
      desde,
      hasta,
      filas: tecnicos().map((tecnico) => {
        const suyas = datos().ordenes.filter((o) => o.tecnicoId === tecnico.id);
        const llegoEnRango = (estado) =>
          suyas.filter((o) => {
            const fecha = fechaDelEstado(o, estado);
            return fecha !== null && dentro(fecha, desde, hasta);
          }).length;
        return {
          tecnico: aPersona(datos(), tecnico.id),
          recibidas: suyas.filter((o) => dentro(fechaDe(o.fechaRecepcion), desde, hasta)).length,
          terminadas: llegoEnRango("terminado"),
          entregadas: llegoEnRango("entregado"),
          abiertas: suyas.filter((o) => !estaCerrada(o)).length,
        };
      }),
    }),

    "tiempo-promedio": ({ desde, hasta }) => {
      const entregadas = cerradasEn(datos().ordenes, desde, hasta).filter((o) => o.estado === "entregado");
      const agrupar = (clave) => {
        const grupos = new Map();
        for (const orden of entregadas) {
          const valor = clave(orden);
          if (valor === null) continue;
          grupos.set(valor, [...(grupos.get(valor) ?? []), orden]);
        }
        return grupos;
      };
      const porTipoEquipo = [...agrupar((o) => equipoDe(o).tipo).entries()].map(([tipoEquipo, ordenes]) => ({
        tipoEquipo,
        diasPromedio: tiempoPromedio(ordenes),
        ordenes: ordenes.length,
      }));
      const porTecnico = [...agrupar((o) => o.tecnicoId).entries()].map(([tecnicoId, ordenes]) => ({
        tecnico: aPersona(datos(), tecnicoId),
        diasPromedio: tiempoPromedio(ordenes),
        ordenes: ordenes.length,
      }));
      return { desde, hasta, porTipoEquipo, porTecnico };
    },

    ingresos: ({ desde, hasta }) => {
      const cerradas = cerradasEn(datos().ordenes, desde, hasta);
      const reparaciones = cerradas.filter((o) => o.estado === "entregado");
      const diagnosticos = cerradas.filter((o) => o.estado === "devuelto");
      const dias = new Map();
      for (const orden of cerradas) {
        const fecha = fechaDe(orden.fechaEntrega);
        const dia = dias.get(fecha) ?? { fecha, reparaciones: 0, diagnosticos: 0, total: 0 };
        if (orden.estado === "entregado") dia.reparaciones += orden.costoFinal ?? 0;
        else dia.diagnosticos += orden.costoFinal ?? 0;
        dia.total += orden.costoFinal ?? 0;
        dias.set(fecha, dia);
      }
      const metodos = new Map();
      for (const orden of cerradas) {
        if (!orden.metodoPago) continue;
        metodos.set(orden.metodoPago, (metodos.get(orden.metodoPago) ?? 0) + (orden.costoFinal ?? 0));
      }
      return {
        desde,
        hasta,
        total: sumaCobrada(cerradas),
        reparaciones: sumaCobrada(reparaciones),
        diagnosticos: sumaCobrada(diagnosticos),
        porDia: [...dias.values()]
          .sort((a, b) => (a.fecha < b.fecha ? -1 : 1))
          .map((dia) => ({
            fecha: dia.fecha,
            reparaciones: redondear(dia.reparaciones),
            diagnosticos: redondear(dia.diagnosticos),
            total: redondear(dia.total),
          })),
        porMetodoPago: [...metodos.entries()].map(([metodoPago, valor]) => ({
          metodoPago,
          valor: redondear(valor),
        })),
      };
    },

    "fallas-frecuentes": ({ desde, hasta }) => {
      const conteo = new Map();
      for (const orden of datos().ordenes) {
        if (!dentro(fechaDe(orden.fechaRecepcion), desde, hasta)) continue;
        const clave = `${orden.categoriaFalla}|${equipoDe(orden).tipo}`;
        conteo.set(clave, (conteo.get(clave) ?? 0) + 1);
      }
      return {
        desde,
        hasta,
        filas: [...conteo.entries()]
          .map(([clave, total]) => {
            const [categoriaFalla, tipoEquipo] = clave.split("|");
            return { categoriaFalla, tipoEquipo, total };
          })
          .sort((a, b) => b.total - a.total),
      };
    },
  };

  function reporte(ruta) {
    const construir = REPORTES[ruta];
    if (!construir) throw crearErrorApi(CODIGOS_ERROR.NO_ENCONTRADO);
    return construir;
  }

  return {
    dashboard: {
      obtenerResumen({ periodo } = {}) {
        const usuario = ctx.exigir("dashboard:ver");
        const elegido = periodo || PERIODO_DASHBOARD_POR_DEFECTO;
        if (!PERIODOS_DASHBOARD.includes(elegido)) {
          throw errorDeValidacion({ periodo: "Elige un periodo válido." });
        }
        const hoy = ctx.hoy();
        const { desde, hasta, anterior } = rangoDelPeriodo(elegido, hoy);
        const visibles = ordenesVisibles(datos(), usuario);
        const abiertas = visibles.filter((o) => !estaCerrada(o));
        const folios = new Set(visibles.map((o) => o.folio));
        const series = { ordenesPorEstado: ordenesPorEstado(visibles) };
        let indicadores = [];

        if (usuario.rol === "administrador") {
          const cerradas = cerradasEn(visibles, desde, hasta);
          const cerradasAntes = cerradasEn(visibles, anterior.desde, anterior.hasta);
          const ingresos = sumaCobrada(cerradas);
          const ingresosAntes = cerradasAntes.length > 0 ? sumaCobrada(cerradasAntes) : null;
          const tiempo = tiempoPromedio(cerradas);
          const calificacion = calificacionPromedio(visibles, desde, hasta);
          indicadores = [
            indicador("ordenesAbiertas", "Órdenes abiertas", abiertas.length, "ordenes"),
            indicador("ingresos", "Ingresos", ingresos, "mxn", variacion(ingresos, ingresosAntes)),
            indicador(
              "tiempoPromedio",
              "Tiempo promedio de reparación",
              tiempo,
              "dias",
              variacion(tiempo, tiempoPromedio(cerradasAntes)),
            ),
            indicador(
              "calificacionPromedio",
              "Calificación promedio",
              calificacion,
              "estrellas",
              variacion(calificacion, calificacionPromedio(visibles, anterior.desde, anterior.hasta)),
            ),
            indicador(
              "cotizacionesPendientes",
              "Cotizaciones sin respuesta",
              visibles.filter((o) => o.estado === "revision").length,
              "ordenes",
            ),
          ];
          series.ordenesPorDia = porDia(
            visibles.filter((o) => dentro(fechaDe(o.fechaRecepcion), desde, hasta)),
            (o) => fechaDe(o.fechaRecepcion),
            () => 1,
          );
          series.ingresosPorDia = porDia(cerradas, (o) => fechaDe(o.fechaEntrega), (o) => o.costoFinal ?? 0);
        } else if (usuario.rol === "recepcionista") {
          indicadores = [
            indicador(
              "listasParaEntregar",
              "Listas para entregar",
              visibles.filter((o) => o.estado === "terminado" || o.estado === "rechazado").length,
              "ordenes",
            ),
            indicador(
              "cotizacionesPendientes",
              "Cotizaciones sin respuesta",
              visibles.filter((o) => o.estado === "revision").length,
              "ordenes",
            ),
            indicador(
              "fechaVencida",
              "Con fecha vencida",
              abiertas.filter((o) => o.fechaEntregaEstimada < hoy).length,
              "ordenes",
            ),
            indicador(
              "recibidasHoy",
              "Recibidas hoy",
              visibles.filter((o) => fechaDe(o.fechaRecepcion) === hoy).length,
              "ordenes",
            ),
            indicador("cobradoHoy", "Cobrado hoy", sumaCobrada(cerradasEn(visibles, hoy, hoy)), "mxn"),
          ];
        } else if (usuario.rol === "tecnico") {
          indicadores = [
            indicador("misAbiertas", "Mis órdenes abiertas", abiertas.length, "ordenes"),
            indicador(
              "misUrgentes",
              "Urgentes",
              abiertas.filter((o) => o.prioridad === "urgente").length,
              "ordenes",
            ),
            indicador(
              "porDiagnosticar",
              "Por diagnosticar",
              visibles.filter((o) => o.estado === "recibido" || o.estado === "diagnostico").length,
              "ordenes",
            ),
            indicador(
              "enReparacion",
              "En reparación",
              visibles.filter((o) => o.estado === "arreglando").length,
              "ordenes",
            ),
            indicador(
              "terminadasEnPeriodo",
              "Terminadas en el periodo",
              visibles.filter((o) => {
                const fecha = fechaDelEstado(o, "terminado");
                return fecha !== null && dentro(fecha, desde, hasta);
              }).length,
              "ordenes",
            ),
          ];
        }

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
          throw errorDeValidacion({ formato: "Elige un formato válido." });
        }
        const rango = leerRango({ desde, hasta });
        const contenido = construir(rango);
        // Archivo simulado: el contenido es el JSON del reporte, no un Excel ni un PDF reales.
        const tipo =
          formato === "pdf"
            ? "application/pdf"
            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        const blob = new Blob([JSON.stringify(contenido, null, 2)], { type: tipo });
        const mesCompleto =
          rango.desde === primerDiaDelMes(rango.desde) &&
          rango.hasta.slice(0, 7) === rango.desde.slice(0, 7);
        const periodoTexto = mesCompleto ? rango.desde.slice(0, 7) : `${rango.desde}_${rango.hasta}`;
        ctx.auditar("reporte_exportado", usuario, null, {
          reporte: ruta,
          formato,
          desde: rango.desde,
          hasta: rango.hasta,
        });
        ctx.guardar();
        return { blob, nombreArchivo: `tecnofix-${ruta}-${periodoTexto}.${formato}` };
      },
    },

    salud: {
      consultar() {
        return { estado: "ok", baseDatos: "ok" };
      },
    },
  };
}

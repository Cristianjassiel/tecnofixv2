// Órdenes simuladas: alta, edición, las acciones de la tabla 9.1, historial,
// evidencias y bitácora global (técnico 9, contratos.md 5.4). Dueño: front-arquitecto.
//
// Orden de las revisiones, igual que la API (views.py y services.py de órdenes):
//   1. permiso del rol (401 sin sesión, 403 sin permiso; TienePermiso);
//   2. el cuerpo cumple la regla de la sección 6 (400; el serializer corre en
//      la vista, antes del servicio);
//   3. la orden existe y el usuario la ve (404; ordenes_visibles);
//   4. en las transiciones, validar_accion: estado de origen (409) y condición
//      de propiedad (403 «Solo el técnico asignado puede hacer este paso.»);
//      en las demás acciones, sus condiciones de estado (409).
// Así, una acción aparece en accionesPermitidas si y solo si se puede ejecutar
// (pruebas/flujo.test.js lo comprueba orden por orden y usuario por usuario).

import { crearErrorApi, errorDeValidacion } from "../../../domain/entidades/errores.js";
import { ESTADOS_ORDEN, PRIORIDADES, valoresDe } from "../../../domain/entidades/opciones.js";
import {
  FORMULARIO_CALIFICAR,
  FORMULARIO_COBRO,
  FORMULARIO_COTIZAR,
  FORMULARIO_EDITAR_ORDEN,
  FORMULARIO_EVIDENCIA,
  FORMULARIO_GARANTIA,
  FORMULARIO_INICIAR_DIAGNOSTICO,
  FORMULARIO_NUEVA_ORDEN,
  FORMULARIO_RECHAZAR,
  FORMULARIO_SIN_REPARACION,
  FORMULARIO_TERMINAR,
} from "../../../domain/rules/formularios.js";
import { fechaEnMexico, sumarDias } from "../../../domain/rules/fechas.js";
import { IMAGEN_NO_DISPONIBLE } from "../estado.js";
import {
  MENSAJE_TRANSICION_INVALIDA,
  PERMISO_DE_ACCION,
  TRANSICIONES,
  clienteDeOrden,
  enGarantia,
  esDueno,
  esVisible,
  estaCerrada,
  ordenesVisibles,
  revisarTransicion,
} from "../flujo.js";
import {
  aEventoBitacora,
  aEventoHistorial,
  aEvidencia,
  aOrdenCorta,
  aOrdenDetalle,
} from "../serializar.js";
import {
  coincide,
  leerEntero,
  leerFecha,
  leerIdDeRuta,
  leerOpcion,
  leerOpciones,
  leerQ,
  ordenar,
  paginar,
} from "../utilidades.js";
import { conflicto, noEncontrado } from "./contexto.js";

const DIAS_ESTIMADOS_GARANTIA = 5;

/** Mensajes de backend/apps/ordenes/services.py. */
export const MENSAJES_ORDENES = Object.freeze({
  equipoInexistente: "Elige un equipo registrado.",
  tecnicoInvalido: "Elige un técnico activo de la lista.",
  accesoriosInvalidos: "Elige accesorios de la lista.",
  servicioInvalido: "Elige un servicio activo para este tipo de equipo.",
  ordenCerrada: "La orden ya está cerrada y no se puede editar.",
  calificarSinCerrar: "Solo puedes calificar una orden entregada o devuelta.",
  yaCalificada: "Esta orden ya tiene calificación.",
  garantiaSinEntregar: "Solo una orden entregada tiene garantía.",
  garantiaVencida: "La garantía de esta orden ya venció.",
  rangoInvalido: "La fecha final no puede ser anterior a la inicial.",
});

/** @param {ReturnType<import("./contexto.js").crearContexto>} ctx */
export function crearOrdenesSimuladas(ctx) {
  const datosDe = () => ctx.datos;

  function ordenVisible(folio, usuario) {
    const numero = leerIdDeRuta(folio);
    const orden = ctx.datos.ordenes.find((o) => o.folio === numero);
    if (!orden || !esVisible(ctx.datos, orden, usuario)) throw noEncontrado();
    return orden;
  }

  const detalle = (orden, usuario) => aOrdenDetalle(ctx.datos, orden, usuario, ctx.ahora());

  function agregarHistorial(orden, estadoAnterior, estadoNuevo, usuario, comentario = "") {
    ctx.datos.historial.push({
      id: ctx.siguienteId("historial"),
      folio: orden.folio,
      estadoAnterior,
      estadoNuevo,
      usuarioId: usuario.id,
      fecha: ctx.ahoraIso(),
      comentario,
    });
  }

  /** cambiar_estado: valida la transición, fija la entrega y escribe el historial. */
  function cambiarEstado(orden, nuevoEstado, usuario, comentario = "") {
    if (!TRANSICIONES[`${orden.estado}→${nuevoEstado}`]) throw conflicto(MENSAJE_TRANSICION_INVALIDA);
    const anterior = orden.estado;
    orden.estado = nuevoEstado;
    if ((nuevoEstado === "entregado" || nuevoEstado === "devuelto") && !orden.fechaEntrega) {
      orden.fechaEntrega = ctx.ahoraIso();
    }
    agregarHistorial(orden, anterior, nuevoEstado, usuario, comentario);
  }

  function revisarTecnico(tecnicoId) {
    if (tecnicoId === null || tecnicoId === undefined) return;
    const tecnico = ctx.datos.usuarios.find((u) => u.id === tecnicoId);
    if (!tecnico || tecnico.rol !== "tecnico" || !tecnico.activo) {
      throw errorDeValidacion({ tecnico: MENSAJES_ORDENES.tecnicoInvalido });
    }
  }

  /**
   * Ejecuta una acción con las revisiones de la API (ver el encabezado).
   * @param {string} accion
   * @param {number|string} folio
   * @param {Object} cuerpo
   * @param {Object|null} formulario  Regla de la sección 6 del cuerpo.
   * @param {(orden: Object, usuario: Object) => void} revisar  Revisión 4 (lanza el error).
   * @param {(orden: Object, datos: Object, usuario: Object) => Object|void} aplicar
   */
  function ejecutar(accion, folio, cuerpo, formulario, revisar, aplicar) {
    const usuario = ctx.exigir(PERMISO_DE_ACCION[accion]);
    const datos = formulario ? ctx.validar(formulario, cuerpo) : {};
    const orden = ordenVisible(folio, usuario);
    revisar(orden, usuario);
    const resultado = aplicar(orden, datos, usuario) ?? orden;
    ctx.guardar();
    return detalle(resultado, usuario);
  }

  /** Revisión de una transición: validar_accion de flujo.py. */
  const revisarLaTransicion = (accion) => (orden, usuario) => {
    const problema = revisarTransicion(ctx.datos, orden, accion, usuario);
    if (problema) throw crearErrorApi(problema.codigo, problema.mensaje);
  };

  /** Ejecuta una transición de la tabla 9.1. */
  const transicion = (accion, folio, cuerpo, formulario, aplicar) =>
    ejecutar(accion, folio, cuerpo, formulario, revisarLaTransicion(accion), aplicar);

  return {
    ordenes: {
      listar(filtros = {}) {
        const usuario = ctx.exigir("ordenes:ver");
        const q = leerQ(filtros);
        const folio = leerEntero(filtros, "folio");
        const clienteId = leerEntero(filtros, "cliente");
        const serie = typeof filtros.serie === "string" && filtros.serie.trim() ? filtros.serie.trim() : null;
        const estados = leerOpciones(filtros, "estado", valoresDe(ESTADOS_ORDEN));
        const tecnicoId = leerEntero(filtros, "tecnico");
        const prioridad = leerOpcion(filtros, "prioridad", valoresDe(PRIORIDADES));
        const desde = leerFecha(filtros, "desde");
        const hasta = leerFecha(filtros, "hasta");
        if (desde && hasta && hasta < desde) throw errorDeValidacion({ hasta: MENSAJES_ORDENES.rangoInvalido });
        const vencidas = leerOpcion(
          { vencidas: filtros.vencidas === undefined ? undefined : String(filtros.vencidas) },
          "vencidas",
          ["1"],
        );
        const hoy = ctx.hoy();
        const datos = datosDe();
        const filtradas = ordenesVisibles(datos, usuario).filter((orden) => {
          const equipo = datos.equipos.find((e) => e.id === orden.equipoId);
          const cliente = clienteDeOrden(datos, orden);
          const recibida = fechaEnMexico(new Date(orden.fechaRecepcion));
          if (q && !coincide(q, [String(orden.folio), cliente.nombreCompleto, equipo.numeroSerie])) return false;
          if (folio && orden.folio !== folio) return false;
          if (clienteId && cliente.id !== clienteId) return false;
          if (serie && !coincide(serie, [equipo.numeroSerie])) return false;
          if (estados.length > 0 && !estados.includes(orden.estado)) return false;
          if (tecnicoId && orden.tecnicoId !== tecnicoId) return false;
          if (prioridad && orden.prioridad !== prioridad) return false;
          if (desde && recibida < desde) return false;
          if (hasta && recibida > hasta) return false;
          if (vencidas && (estaCerrada(orden) || orden.fechaEntregaEstimada >= hoy)) return false;
          return true;
        });
        const ordenadas = ordenar(
          filtradas,
          filtros.orden,
          {
            fechaRecepcion: (o) => Date.parse(o.fechaRecepcion),
            folio: (o) => o.folio,
            prioridad: (o) => o.prioridad,
            fechaEntregaEstimada: (o) => o.fechaEntregaEstimada,
          },
          "-fechaRecepcion",
        );
        const pagina = paginar(ordenadas, filtros);
        return { ...pagina, items: pagina.items.map((o) => aOrdenCorta(datos, o)) };
      },

      obtener(folio) {
        const usuario = ctx.exigir("ordenes:ver");
        return detalle(ordenVisible(folio, usuario), usuario);
      },

      crear(cuerpo) {
        const usuario = ctx.exigir("ordenes:crear");
        const datos = ctx.validar(FORMULARIO_NUEVA_ORDEN, cuerpo);
        if (!ctx.datos.equipos.some((e) => e.id === datos.equipo)) {
          throw errorDeValidacion({ equipo: MENSAJES_ORDENES.equipoInexistente });
        }
        revisarTecnico(datos.tecnico);
        if (datos.accesorios.some((id) => !ctx.datos.accesorios.some((a) => a.id === id))) {
          throw errorDeValidacion({ accesorios: MENSAJES_ORDENES.accesoriosInvalidos });
        }
        const orden = {
          folio: ctx.siguienteId("folio"),
          equipoId: datos.equipo,
          tecnicoId: datos.tecnico,
          recibidaPorId: usuario.id,
          fallaReportada: datos.fallaReportada,
          categoriaFalla: datos.categoriaFalla,
          diagnosticoTecnico: "",
          notasReparacion: "",
          accesorios: datos.accesorios,
          otrosAccesorios: datos.otrosAccesorios,
          estado: "recibido",
          prioridad: datos.prioridad,
          fechaRecepcion: ctx.ahoraIso(),
          fechaEntregaEstimada: datos.fechaEntregaEstimada,
          fechaEntrega: null,
          costoFinal: null,
          metodoPago: null,
          garantiaDias: 30,
          ordenOriginal: null,
          cotizacion: null,
          calificacion: null,
        };
        ctx.datos.ordenes.push(orden);
        agregarHistorial(orden, null, "recibido", usuario);
        ctx.guardar();
        return detalle(orden, usuario);
      },

      editar(folio, cuerpo) {
        const usuario = ctx.exigir("ordenes:editar");
        // Como la API: el serializer (400), la orden visible (404), cerrada (409)
        // y después el técnico (400, tecnico_valido).
        const datos = ctx.validar(FORMULARIO_EDITAR_ORDEN, cuerpo, { modo: "editar", parcial: true });
        const orden = ordenVisible(folio, usuario);
        if (estaCerrada(orden)) throw conflicto(MENSAJES_ORDENES.ordenCerrada);
        if ("tecnico" in datos) revisarTecnico(datos.tecnico);
        if ("tecnico" in datos) orden.tecnicoId = datos.tecnico;
        if ("prioridad" in datos) orden.prioridad = datos.prioridad;
        if ("fechaEntregaEstimada" in datos) orden.fechaEntregaEstimada = datos.fechaEntregaEstimada;
        ctx.guardar();
        return detalle(orden, usuario);
      },

      iniciarDiagnostico: (folio, cuerpo = {}) =>
        transicion("iniciarDiagnostico", folio, cuerpo, FORMULARIO_INICIAR_DIAGNOSTICO, (orden, datos, usuario) =>
          cambiarEstado(orden, "diagnostico", usuario, datos.comentario),
        ),

      cotizar: (folio, cuerpo) =>
        transicion("cotizar", folio, cuerpo, FORMULARIO_COTIZAR, (orden, datos, usuario) => {
          const equipo = ctx.datos.equipos.find((e) => e.id === orden.equipoId);
          if (datos.servicio !== null) {
            const servicio = ctx.datos.servicios.find((s) => s.id === datos.servicio);
            if (!servicio || !servicio.activo || servicio.tipoEquipo !== equipo.tipo) {
              throw errorDeValidacion({ servicio: MENSAJES_ORDENES.servicioInvalido });
            }
          }
          orden.diagnosticoTecnico = datos.diagnosticoTecnico;
          orden.cotizacion = {
            servicioId: datos.servicio,
            costoRefaccion: datos.costoRefaccion,
            costoManoObra: datos.costoManoObra,
            // Una orden de garantía siempre lleva cargo de diagnóstico 0 (técnico 9.3).
            cargoDiagnostico: orden.ordenOriginal !== null ? 0 : datos.cargoDiagnostico,
            aprobada: null,
            fechaCreacion: ctx.ahoraIso(),
            fechaRespuesta: null,
          };
          cambiarEstado(orden, "revision", usuario);
        }),

      aprobar: (folio) =>
        transicion("aprobar", folio, {}, null, (orden, _datos, usuario) => {
          orden.cotizacion.aprobada = true;
          orden.cotizacion.fechaRespuesta = ctx.ahoraIso();
          cambiarEstado(orden, "arreglando", usuario);
        }),

      rechazar: (folio, cuerpo = {}) =>
        transicion("rechazar", folio, cuerpo, FORMULARIO_RECHAZAR, (orden, datos, usuario) => {
          orden.cotizacion.aprobada = false;
          orden.cotizacion.fechaRespuesta = ctx.ahoraIso();
          cambiarEstado(orden, "rechazado", usuario, datos.comentario);
        }),

      terminar: (folio, cuerpo) =>
        transicion("terminar", folio, cuerpo, FORMULARIO_TERMINAR, (orden, datos, usuario) => {
          orden.notasReparacion = datos.notasReparacion;
          orden.costoFinal = datos.costoFinal;
          cambiarEstado(orden, "terminado", usuario);
        }),

      entregar: (folio, cuerpo) =>
        transicion("entregar", folio, cuerpo, FORMULARIO_COBRO, (orden, datos, usuario) => {
          orden.metodoPago = datos.metodoPago;
          cambiarEstado(orden, "entregado", usuario);
        }),

      marcarSinReparacion: (folio, cuerpo) =>
        transicion("marcarSinReparacion", folio, cuerpo, FORMULARIO_SIN_REPARACION, (orden, datos, usuario) =>
          cambiarEstado(orden, "rechazado", usuario, datos.comentario),
        ),

      devolver: (folio, cuerpo) =>
        transicion("devolver", folio, cuerpo, FORMULARIO_COBRO, (orden, datos, usuario) => {
          orden.metodoPago = datos.metodoPago;
          // costoFinal = cargo de diagnóstico de la cotización, o 0 si no hubo (9.1).
          orden.costoFinal = orden.cotizacion ? orden.cotizacion.cargoDiagnostico : 0;
          cambiarEstado(orden, "devuelto", usuario);
        }),

      calificar: (folio, cuerpo) =>
        ejecutar(
          "calificar",
          folio,
          cuerpo,
          FORMULARIO_CALIFICAR,
          (orden, usuario) => {
            if (!esDueno(ctx.datos, orden, usuario)) throw noEncontrado();
            if (!estaCerrada(orden)) throw conflicto(MENSAJES_ORDENES.calificarSinCerrar);
            if (orden.calificacion) throw conflicto(MENSAJES_ORDENES.yaCalificada);
          },
          (orden, datos) => {
            orden.calificacion = {
              puntuacion: datos.puntuacion,
              comentario: datos.comentario,
              fecha: ctx.ahoraIso(),
            };
          },
        ),

      registrarGarantia: (folio, cuerpo) =>
        ejecutar(
          "registrarGarantia",
          folio,
          cuerpo,
          FORMULARIO_GARANTIA,
          (original) => {
            // Sin límite de garantías por orden original (técnico 9.3).
            if (original.estado !== "entregado") throw conflicto(MENSAJES_ORDENES.garantiaSinEntregar);
            if (!enGarantia(original, ctx.ahora())) throw conflicto(MENSAJES_ORDENES.garantiaVencida);
          },
          (original, datos, usuario) => {
            // Orden nueva ligada a la original: mismo equipo, prioridad normal, sin
            // técnico y fecha estimada de hoy + 5 días (técnico 9.3).
            const nueva = {
              folio: ctx.siguienteId("folio"),
              equipoId: original.equipoId,
              tecnicoId: null,
              recibidaPorId: usuario.id,
              fallaReportada: datos.fallaReportada,
              categoriaFalla: datos.categoriaFalla,
              diagnosticoTecnico: "",
              notasReparacion: "",
              accesorios: [],
              otrosAccesorios: "",
              estado: "recibido",
              prioridad: "normal",
              fechaRecepcion: ctx.ahoraIso(),
              fechaEntregaEstimada: sumarDias(ctx.hoy(), DIAS_ESTIMADOS_GARANTIA),
              fechaEntrega: null,
              costoFinal: null,
              metodoPago: null,
              garantiaDias: 30,
              ordenOriginal: original.folio,
              cotizacion: null,
              calificacion: null,
            };
            ctx.datos.ordenes.push(nueva);
            agregarHistorial(nueva, null, "recibido", usuario);
            return nueva;
          },
        ),

      listarHistorial(folio, paginacion = {}) {
        const usuario = ctx.exigir("ordenes:ver");
        const orden = ordenVisible(folio, usuario);
        const eventos = ctx.datos.historial
          .filter((e) => e.folio === orden.folio)
          // Del más reciente al más antiguo, como historial_de_orden (-fecha, -id).
          .sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha) || b.id - a.id);
        const pagina = paginar(eventos, paginacion);
        return { ...pagina, items: pagina.items.map((e) => aEventoHistorial(ctx.datos, e)) };
      },

      listarEvidencias(folio, paginacion = {}) {
        const usuario = ctx.exigir("ordenes:ver");
        const orden = ordenVisible(folio, usuario);
        const evidencias = ctx.datos.evidencias
          .filter((e) => e.folio === orden.folio)
          .sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha) || a.id - b.id);
        const pagina = paginar(evidencias, paginacion);
        return { ...pagina, items: pagina.items.map(aEvidencia) };
      },

      subirEvidencia(folio, cuerpo = {}) {
        const usuario = ctx.exigir("evidencias:subir");
        // Se permite en cualquier estado (subir_evidencia de services.py).
        const datos = ctx.validar(FORMULARIO_EVIDENCIA, cuerpo);
        const orden = ordenVisible(folio, usuario);
        let imagen = IMAGEN_NO_DISPONIBLE;
        try {
          imagen = URL.createObjectURL(datos.imagen);
        } catch {
          // Sin URL.createObjectURL (por ejemplo, en pruebas) se usa la imagen de reemplazo.
        }
        const evidencia = {
          id: ctx.siguienteId("evidencia"),
          folio: orden.folio,
          imagen,
          momento: datos.momento,
          fecha: ctx.ahoraIso(),
        };
        ctx.datos.evidencias.push(evidencia);
        ctx.guardar();
        return aEvidencia(evidencia);
      },
    },

    bitacora: {
      listar(filtros = {}) {
        ctx.exigir("bitacora:ver");
        const folio = leerEntero(filtros, "folio");
        const usuarioId = leerEntero(filtros, "usuario");
        const estado = leerOpcion(filtros, "estado", valoresDe(ESTADOS_ORDEN));
        const desde = leerFecha(filtros, "desde");
        const hasta = leerFecha(filtros, "hasta");
        if (desde && hasta && hasta < desde) throw errorDeValidacion({ hasta: MENSAJES_ORDENES.rangoInvalido });
        const eventos = ctx.datos.historial
          .filter((e) => (folio ? e.folio === folio : true))
          .filter((e) => (usuarioId ? e.usuarioId === usuarioId : true))
          .filter((e) => (estado ? e.estadoNuevo === estado : true))
          .filter((e) => (desde ? fechaEnMexico(new Date(e.fecha)) >= desde : true))
          .filter((e) => (hasta ? fechaEnMexico(new Date(e.fecha)) <= hasta : true))
          .sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha) || b.id - a.id);
        const pagina = paginar(eventos, filtros);
        return { ...pagina, items: pagina.items.map((e) => aEventoBitacora(ctx.datos, e)) };
      },
    },
  };
}

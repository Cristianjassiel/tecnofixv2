// Órdenes simuladas: alta, edición, las acciones de la tabla 9.1, historial,
// evidencias y bitácora global (técnico 9, contratos.md 5.4). Dueño: front-arquitecto.
//
// Orden de las revisiones, igual en todas las acciones:
//   1. permiso del rol (401 sin sesión, 403 sin permiso);
//   2. la orden existe y el usuario la ve; es el dueño o el técnico asignado
//      (o el administrador) cuando la acción lo pide (404 si no);
//   3. el cuerpo cumple la regla de la sección 6 (400);
//   4. la transición y las condiciones de estado (409).
// Así, una acción aparece en accionesPermitidas si y solo si se puede ejecutar
// (pruebas/flujo.test.js lo comprueba orden por orden y usuario por usuario).

import { errorDeValidacion } from "../../../domain/entidades/errores.js";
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
  PERMISO_DE_ACCION,
  TRANSICIONES,
  clienteDeOrden,
  cumplePropiedad,
  esVisible,
  estaCerrada,
  motivoDeConflicto,
  ordenesVisibles,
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
    if (!TRANSICIONES[`${orden.estado}→${nuevoEstado}`]) {
      throw conflicto("La orden no puede pasar a ese estado desde su estado actual.");
    }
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
      throw errorDeValidacion({ tecnico: "Elige un técnico activo." });
    }
  }

  /**
   * Ejecuta una acción de la tabla 9.2 con las cuatro revisiones.
   * @param {string} accion
   * @param {number|string} folio
   * @param {Object} cuerpo
   * @param {Object|null} formulario  Regla de la sección 6 del cuerpo.
   * @param {(orden: Object, datos: Object, usuario: Object) => Object|void} aplicar
   */
  function ejecutar(accion, folio, cuerpo, formulario, aplicar) {
    const usuario = ctx.exigir(PERMISO_DE_ACCION[accion]);
    const orden = ordenVisible(folio, usuario);
    if (!cumplePropiedad(ctx.datos, orden, usuario, accion)) throw noEncontrado();
    const datos = formulario ? ctx.validar(formulario, cuerpo) : {};
    const motivo = motivoDeConflicto(ctx.datos, orden, accion, ctx.ahora());
    if (motivo) throw conflicto(motivo);
    const resultado = aplicar(orden, datos, usuario) ?? orden;
    ctx.guardar();
    return detalle(resultado, usuario);
  }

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
          throw errorDeValidacion({ equipo: "Elige un equipo que exista." });
        }
        revisarTecnico(datos.tecnico);
        if (datos.accesorios.some((id) => !ctx.datos.accesorios.some((a) => a.id === id))) {
          throw errorDeValidacion({ accesorios: "Elige accesorios de la lista." });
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
        const orden = ordenVisible(folio, usuario);
        const datos = ctx.validar(FORMULARIO_EDITAR_ORDEN, cuerpo, { modo: "editar", parcial: true });
        revisarTecnico(datos.tecnico);
        const motivo = motivoDeConflicto(ctx.datos, orden, "editar", ctx.ahora());
        if (motivo) throw conflicto(motivo);
        if ("tecnico" in datos) orden.tecnicoId = datos.tecnico;
        if ("prioridad" in datos) orden.prioridad = datos.prioridad;
        if ("fechaEntregaEstimada" in datos) orden.fechaEntregaEstimada = datos.fechaEntregaEstimada;
        ctx.guardar();
        return detalle(orden, usuario);
      },

      iniciarDiagnostico: (folio, cuerpo = {}) =>
        ejecutar("iniciarDiagnostico", folio, cuerpo, FORMULARIO_INICIAR_DIAGNOSTICO, (orden, datos, usuario) =>
          cambiarEstado(orden, "diagnostico", usuario, datos.comentario),
        ),

      cotizar: (folio, cuerpo) =>
        ejecutar("cotizar", folio, cuerpo, FORMULARIO_COTIZAR, (orden, datos, usuario) => {
          const equipo = ctx.datos.equipos.find((e) => e.id === orden.equipoId);
          if (datos.servicio !== null) {
            const servicio = ctx.datos.servicios.find((s) => s.id === datos.servicio);
            if (!servicio || !servicio.activo || servicio.tipoEquipo !== equipo.tipo) {
              throw errorDeValidacion({
                servicio: "Elige un servicio activo del tipo de equipo de la orden.",
              });
            }
          }
          orden.diagnosticoTecnico = datos.diagnosticoTecnico;
          orden.cotizacion = {
            servicioId: datos.servicio,
            costoRefaccion: datos.costoRefaccion,
            costoManoObra: datos.costoManoObra,
            // Regla (e): una orden de garantía siempre lleva cargo de diagnóstico 0.
            cargoDiagnostico: orden.ordenOriginal !== null ? 0 : datos.cargoDiagnostico,
            aprobada: null,
            fechaCreacion: ctx.ahoraIso(),
            fechaRespuesta: null,
          };
          cambiarEstado(orden, "revision", usuario);
        }),

      aprobar: (folio) =>
        ejecutar("aprobar", folio, {}, null, (orden, _datos, usuario) => {
          orden.cotizacion.aprobada = true;
          orden.cotizacion.fechaRespuesta = ctx.ahoraIso();
          cambiarEstado(orden, "arreglando", usuario);
        }),

      rechazar: (folio, cuerpo = {}) =>
        ejecutar("rechazar", folio, cuerpo, FORMULARIO_RECHAZAR, (orden, datos, usuario) => {
          orden.cotizacion.aprobada = false;
          orden.cotizacion.fechaRespuesta = ctx.ahoraIso();
          cambiarEstado(orden, "rechazado", usuario, datos.comentario);
        }),

      terminar: (folio, cuerpo) =>
        ejecutar("terminar", folio, cuerpo, FORMULARIO_TERMINAR, (orden, datos, usuario) => {
          orden.notasReparacion = datos.notasReparacion;
          orden.costoFinal = datos.costoFinal;
          cambiarEstado(orden, "terminado", usuario);
        }),

      entregar: (folio, cuerpo) =>
        ejecutar("entregar", folio, cuerpo, FORMULARIO_COBRO, (orden, datos, usuario) => {
          orden.metodoPago = datos.metodoPago;
          cambiarEstado(orden, "entregado", usuario);
        }),

      marcarSinReparacion: (folio, cuerpo) =>
        ejecutar("marcarSinReparacion", folio, cuerpo, FORMULARIO_SIN_REPARACION, (orden, datos, usuario) =>
          cambiarEstado(orden, "rechazado", usuario, datos.comentario),
        ),

      devolver: (folio, cuerpo) =>
        ejecutar("devolver", folio, cuerpo, FORMULARIO_COBRO, (orden, datos, usuario) => {
          orden.metodoPago = datos.metodoPago;
          // costoFinal = cargo de diagnóstico de la cotización, o 0 si no hubo (9.1).
          orden.costoFinal = orden.cotizacion ? orden.cotizacion.cargoDiagnostico : 0;
          cambiarEstado(orden, "devuelto", usuario);
        }),

      calificar: (folio, cuerpo) =>
        ejecutar("calificar", folio, cuerpo, FORMULARIO_CALIFICAR, (orden, datos) => {
          orden.calificacion = {
            puntuacion: datos.puntuacion,
            comentario: datos.comentario,
            fecha: ctx.ahoraIso(),
          };
        }),

      registrarGarantia: (folio, cuerpo) =>
        ejecutar("registrarGarantia", folio, cuerpo, FORMULARIO_GARANTIA, (original, datos, usuario) => {
          // Orden nueva ligada a la original, con el mismo equipo y sin técnico:
          // se asigna con «editar» antes del diagnóstico (regla b).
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
        }),

      listarHistorial(folio, paginacion = {}) {
        const usuario = ctx.exigir("ordenes:ver");
        const orden = ordenVisible(folio, usuario);
        const eventos = ctx.datos.historial
          .filter((e) => e.folio === orden.folio)
          .sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha) || a.id - b.id);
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
        const orden = ordenVisible(folio, usuario);
        // Regla (c): se permite en cualquier estado.
        const datos = ctx.validar(FORMULARIO_EVIDENCIA, cuerpo);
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

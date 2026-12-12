// Casos de uso: una operación por cada acción que el usuario puede hacer.
// Dueño: front-arquitecto.
//
// Las pantallas solo conocen estos casos de uso (con useCasosDeUso() de
// src/composicion/). Nunca saben si detrás hay datos simulados o la API real, y
// ninguna hace peticiones por su cuenta.
//
// Reglas comunes:
// - Devuelven el JSON del contrato tal cual. El backend es la autoridad: aquí no
//   se calcula nada (acciones permitidas, garantía, totales, indicadores).
// - Si algo falla, lanzan ErrorApi (mensaje, codigo, errores, reintentarEn).
// - Si la sesión venció (SESION_EXPIRADA), avisan a los suscritos de
//   sesion.alExpirarSesion. No avisan obtenerSesion ni iniciarSesion: ahí no
//   tener sesión es una respuesta normal.
// - Los «datos» de las escrituras son los que devuelve validarFormulario con la
//   regla de la sección 6 que corresponde.

import { CODIGOS_ERROR, crearErrorApi, esErrorApi } from "../../domain/entidades/errores.js";
import { FORMATOS_DESCARGA, REPORTES } from "../../domain/entidades/opciones.js";
import { verificarRepositorios } from "../puertos.js";

/**
 * Crea todos los casos de uso.
 * @param {{repositorios: Object, eventosDeSesion: ReturnType<import("../eventosDeSesion.js").crearEventosDeSesion>}} dependencias
 */
export function crearCasosDeUso({ repositorios, eventosDeSesion }) {
  const r = verificarRepositorios(repositorios);

  /** Envuelve una operación para avisar si la sesión venció. */
  function conAvisoDeSesion(operacion) {
    return async (...argumentos) => {
      try {
        return await operacion(...argumentos);
      } catch (error) {
        if (esErrorApi(error) && error.codigo === CODIGOS_ERROR.SESION_EXPIRADA) {
          eventosDeSesion.emitirSesionExpirada(error);
        }
        throw error;
      }
    };
  }

  /** Aplica conAvisoDeSesion a todas las funciones de un grupo. */
  function grupo(operaciones, { sinAviso = [] } = {}) {
    return Object.freeze(
      Object.fromEntries(
        Object.entries(operaciones).map(([nombre, operacion]) => [
          nombre,
          sinAviso.includes(nombre) ? operacion : conAvisoDeSesion(operacion),
        ]),
      ),
    );
  }

  function rutaDeReporte(nombre) {
    const ruta = REPORTES[nombre];
    if (!ruta) {
      throw crearErrorApi(CODIGOS_ERROR.NO_ENCONTRADO, `No existe el reporte «${nombre}».`);
    }
    return ruta;
  }

  return Object.freeze({
    // Consume: Autenticación (P1–P5, guards), Navegación (menú por permisos).
    sesion: Object.freeze({
      ...grupo(
        {
          iniciarSesion: (credenciales) => r.sesion.iniciarSesion(credenciales),
          cerrarSesion: () => r.sesion.cerrarSesion(),
          obtenerSesion: () => r.sesion.obtenerSesion(),
          pedirRecuperacion: (datos) => r.sesion.pedirRecuperacion(datos),
          confirmarRecuperacion: (datos) => r.sesion.confirmarRecuperacion(datos),
        },
        {
          sinAviso: [
            "iniciarSesion",
            "obtenerSesion",
            "pedirRecuperacion",
            "confirmarRecuperacion",
          ],
        },
      ),
      /** Suscribe una función al aviso de sesión vencida. Devuelve cómo cancelarla. */
      alExpirarSesion: (funcion) => eventosDeSesion.suscribir(funcion),
    }),

    // Consume: CRUD clientes (C1–C3), Flujo de órdenes (F1), CRUD usuarios (cliente ligado).
    clientes: grupo({
      listarClientes: (filtros = {}) => r.clientes.listar(filtros),
      obtenerCliente: (id) => r.clientes.obtener(id),
      crearCliente: (datos) => r.clientes.crear(datos),
      editarCliente: (id, datos) => r.clientes.editar(id, datos),
      eliminarCliente: (id) => r.clientes.eliminar(id),
      listarOrdenesDeCliente: (id, paginacion = {}) => r.clientes.listarOrdenes(id, paginacion),
    }),

    // Consume: CRUD equipos (C4–C6), Flujo de órdenes (F1), CRUD clientes (C3).
    equipos: grupo({
      listarEquipos: (filtros = {}) => r.equipos.listar(filtros),
      obtenerEquipo: (id) => r.equipos.obtener(id),
      crearEquipo: (datos) => r.equipos.crear(datos),
      editarEquipo: (id, datos) => r.equipos.editar(id, datos),
      eliminarEquipo: (id) => r.equipos.eliminar(id),
      listarOrdenesDeEquipo: (id, paginacion = {}) => r.equipos.listarOrdenes(id, paginacion),
    }),

    // Consume: CRUD servicios (C7, C8), Flujo de órdenes (M3 y accesorios en F1).
    catalogo: grupo({
      listarServicios: (filtros = {}) => r.servicios.listar(filtros),
      obtenerServicio: (id) => r.servicios.obtener(id),
      crearServicio: (datos) => r.servicios.crear(datos),
      editarServicio: (id, datos) => r.servicios.editar(id, datos),
      activarServicio: (id) => r.servicios.activar(id),
      desactivarServicio: (id) => r.servicios.desactivar(id),
      listarAccesorios: () => r.accesorios.listar(),
    }),

    // Consume: CRUD usuarios (C9, C10), Flujo de órdenes (técnicos en F1, M1, F2),
    // Dashboard (filtro de usuario en D3 y D4).
    usuarios: grupo({
      listarUsuarios: (filtros = {}) => r.usuarios.listar(filtros),
      obtenerUsuario: (id) => r.usuarios.obtener(id),
      crearUsuario: (datos) => r.usuarios.crear(datos),
      editarUsuario: (id, datos) => r.usuarios.editar(id, datos),
      activarUsuario: (id) => r.usuarios.activar(id),
      desactivarUsuario: (id) => r.usuarios.desactivar(id),
      listarTecnicos: (paginacion = {}) => r.tecnicos.listar(paginacion),
    }),

    // Consume: Flujo de órdenes (F1–F9, M1–M9). Dashboard enlaza a sus listados.
    ordenes: grupo({
      listarOrdenes: (filtros = {}) => r.ordenes.listar(filtros),
      obtenerOrden: (folio) => r.ordenes.obtener(folio),
      crearOrden: (datos) => r.ordenes.crear(datos),
      editarOrden: (folio, datos) => r.ordenes.editar(folio, datos),
      iniciarDiagnostico: (folio, datos = {}) => r.ordenes.iniciarDiagnostico(folio, datos),
      cotizarOrden: (folio, datos) => r.ordenes.cotizar(folio, datos),
      aprobarCotizacion: (folio) => r.ordenes.aprobar(folio),
      rechazarCotizacion: (folio, datos = {}) => r.ordenes.rechazar(folio, datos),
      terminarReparacion: (folio, datos) => r.ordenes.terminar(folio, datos),
      entregarOrden: (folio, datos) => r.ordenes.entregar(folio, datos),
      marcarSinReparacion: (folio, datos) => r.ordenes.marcarSinReparacion(folio, datos),
      devolverOrden: (folio, datos) => r.ordenes.devolver(folio, datos),
      calificarOrden: (folio, datos) => r.ordenes.calificar(folio, datos),
      registrarGarantia: (folio, datos) => r.ordenes.registrarGarantia(folio, datos),
      listarHistorial: (folio, paginacion = {}) => r.ordenes.listarHistorial(folio, paginacion),
      listarEvidencias: (folio, paginacion = {}) => r.ordenes.listarEvidencias(folio, paginacion),
      subirEvidencia: (folio, datos) => r.ordenes.subirEvidencia(folio, datos),
    }),

    // Consume: Dashboard (D1, D3, D4) y el panel del técnico (F5).
    bitacoras: grupo({
      listarBitacora: (filtros = {}) => r.bitacora.listar(filtros),
      listarAuditoria: (filtros = {}) => r.auditoria.listar(filtros),
    }),

    dashboard: grupo({
      /** @param {{periodo?: "7d"|"30d"|"mes"|"anio"}} [parametros] */
      obtenerResumen: (parametros = {}) => r.dashboard.obtenerResumen(parametros),
    }),

    // Consume: Dashboard (D2).
    reportes: grupo({
      /**
       * @param {"ordenesPorTecnico"|"tiempoPromedio"|"ingresos"|"fallasFrecuentes"} nombre
       * @param {{desde?: string, hasta?: string}} [periodo]
       */
      obtenerReporte: async (nombre, periodo = {}) =>
        r.reportes.obtener(rutaDeReporte(nombre), periodo),
      /** @param {{desde?: string, hasta?: string, formato: "xlsx"|"pdf"}} parametros */
      descargarReporte: async (nombre, parametros) => {
        const ruta = rutaDeReporte(nombre);
        if (!FORMATOS_DESCARGA.includes(parametros?.formato)) {
          throw crearErrorApi(CODIGOS_ERROR.VALIDACION, undefined, {
            errores: { formato: "Elige Excel o PDF." },
          });
        }
        return r.reportes.descargar(ruta, parametros);
      },
    }),

    // Consume: Navegación (E4, sin conexión).
    salud: grupo({
      consultarSalud: () => r.salud.consultar(),
    }),
  });
}

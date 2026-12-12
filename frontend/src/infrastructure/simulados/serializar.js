// Convierte los registros simulados al JSON exacto del contrato
// (components.schemas de docs/api/openapi.yaml). Dueño: front-arquitecto.

import { ESTADOS_ORDEN, etiquetaDe } from "../../domain/entidades/opciones.js";
import { permisosDelRol } from "../../domain/auth/permisos.js";
import { aIsoMexico } from "../../domain/rules/fechas.js";
import { accionesPermitidas, enGarantia } from "./flujo.js";
import { nombreCompletoDe, redondear } from "./utilidades.js";

function buscar(lista, id) {
  return lista.find((elemento) => elemento.id === id);
}

/** Persona: { id, nombre (completo) } o null. */
export function aPersona(datos, usuarioId) {
  if (usuarioId === null || usuarioId === undefined) return null;
  const usuario = buscar(datos.usuarios, usuarioId);
  return usuario ? { id: usuario.id, nombre: nombreCompletoDe(usuario) } : null;
}

export function aSesion(usuario, expiraEn) {
  return {
    usuario: {
      id: usuario.id,
      nombre: nombreCompletoDe(usuario),
      correo: usuario.correo,
      rol: usuario.rol,
    },
    permisos: permisosDelRol(usuario.rol),
    expiraEn: aIsoMexico(new Date(expiraEn)),
  };
}

export function aCliente(datos, cliente) {
  return {
    id: cliente.id,
    nombreCompleto: cliente.nombreCompleto,
    telefono: cliente.telefono,
    correo: cliente.correo,
    direccion: cliente.direccion,
    fechaRegistro: cliente.fechaRegistro,
    numeroEquipos: datos.equipos.filter((equipo) => equipo.clienteId === cliente.id).length,
    tieneCuenta: cliente.usuarioId !== null,
  };
}

export function aEquipo(datos, equipo) {
  const cliente = buscar(datos.clientes, equipo.clienteId);
  return {
    id: equipo.id,
    cliente: { id: cliente.id, nombreCompleto: cliente.nombreCompleto },
    tipo: equipo.tipo,
    marca: equipo.marca,
    modelo: equipo.modelo,
    numeroSerie: equipo.numeroSerie,
    color: equipo.color,
    numeroOrdenes: datos.ordenes.filter((orden) => orden.equipoId === equipo.id).length,
  };
}

export function aServicio(servicio) {
  return {
    id: servicio.id,
    nombre: servicio.nombre,
    tipoEquipo: servicio.tipoEquipo,
    precioRefaccion: redondear(servicio.precioRefaccion),
    precioManoObra: redondear(servicio.precioManoObra),
    activo: servicio.activo,
  };
}

export function aAccesorio(accesorio) {
  return { id: accesorio.id, nombre: accesorio.nombre };
}

export function aUsuario(datos, usuario) {
  const cliente = datos.clientes.find((c) => c.usuarioId === usuario.id);
  return {
    id: usuario.id,
    nombre: usuario.nombre,
    apellidos: usuario.apellidos,
    usuario: usuario.usuario,
    correo: usuario.correo,
    telefono: usuario.telefono,
    rol: usuario.rol,
    especialidad: usuario.especialidad,
    cliente: cliente?.id ?? null,
    activo: usuario.activo,
  };
}

export function aTecnico(datos, usuario) {
  return {
    id: usuario.id,
    nombre: nombreCompletoDe(usuario),
    especialidad: usuario.especialidad,
    ordenesAbiertas: datos.ordenes.filter(
      (orden) =>
        orden.tecnicoId === usuario.id &&
        orden.estado !== "entregado" &&
        orden.estado !== "devuelto",
    ).length,
  };
}

export function aOrdenCorta(datos, orden) {
  const equipo = buscar(datos.equipos, orden.equipoId);
  const cliente = buscar(datos.clientes, equipo.clienteId);
  return {
    folio: orden.folio,
    estado: orden.estado,
    estadoEtiqueta: etiquetaDe(ESTADOS_ORDEN, orden.estado),
    prioridad: orden.prioridad,
    cliente: { id: cliente.id, nombreCompleto: cliente.nombreCompleto },
    equipo: { id: equipo.id, tipo: equipo.tipo, marca: equipo.marca, modelo: equipo.modelo },
    tecnico: aPersona(datos, orden.tecnicoId),
    fechaRecepcion: orden.fechaRecepcion,
    fechaEntregaEstimada: orden.fechaEntregaEstimada,
  };
}

function aCotizacion(datos, cotizacion) {
  if (!cotizacion) return null;
  const servicio = cotizacion.servicioId ? buscar(datos.servicios, cotizacion.servicioId) : null;
  return {
    servicio: servicio ? { id: servicio.id, nombre: servicio.nombre } : null,
    costoRefaccion: redondear(cotizacion.costoRefaccion),
    costoManoObra: redondear(cotizacion.costoManoObra),
    cargoDiagnostico: redondear(cotizacion.cargoDiagnostico),
    total: redondear(
      cotizacion.costoRefaccion + cotizacion.costoManoObra + cotizacion.cargoDiagnostico,
    ),
    aprobada: cotizacion.aprobada,
    fechaCreacion: cotizacion.fechaCreacion,
    fechaRespuesta: cotizacion.fechaRespuesta,
  };
}

export function aOrdenDetalle(datos, orden, usuario, ahora = new Date()) {
  const equipo = buscar(datos.equipos, orden.equipoId);
  const cliente = buscar(datos.clientes, equipo.clienteId);
  return {
    folio: orden.folio,
    estado: orden.estado,
    estadoEtiqueta: etiquetaDe(ESTADOS_ORDEN, orden.estado),
    prioridad: orden.prioridad,
    categoriaFalla: orden.categoriaFalla,
    fallaReportada: orden.fallaReportada,
    diagnosticoTecnico: orden.diagnosticoTecnico,
    notasReparacion: orden.notasReparacion,
    cliente: { id: cliente.id, nombreCompleto: cliente.nombreCompleto, telefono: cliente.telefono },
    equipo: {
      id: equipo.id,
      tipo: equipo.tipo,
      marca: equipo.marca,
      modelo: equipo.modelo,
      numeroSerie: equipo.numeroSerie,
      color: equipo.color,
    },
    tecnico: aPersona(datos, orden.tecnicoId),
    recibidaPor: aPersona(datos, orden.recibidaPorId),
    accesorios: orden.accesorios.map((id) => aAccesorio(buscar(datos.accesorios, id))),
    otrosAccesorios: orden.otrosAccesorios,
    fechaRecepcion: orden.fechaRecepcion,
    fechaEntregaEstimada: orden.fechaEntregaEstimada,
    fechaEntrega: orden.fechaEntrega,
    cotizacion: aCotizacion(datos, orden.cotizacion),
    costoFinal: orden.costoFinal === null ? null : redondear(orden.costoFinal),
    metodoPago: orden.metodoPago,
    garantiaDias: orden.garantiaDias,
    enGarantia: enGarantia(orden, ahora),
    esDeGarantia: orden.ordenOriginal !== null,
    ordenOriginal: orden.ordenOriginal,
    calificacion: orden.calificacion ? { ...orden.calificacion } : null,
    accionesPermitidas: accionesPermitidas(datos, orden, usuario, ahora),
  };
}

export function aEventoHistorial(datos, evento) {
  return {
    id: evento.id,
    estadoAnterior: evento.estadoAnterior,
    estadoNuevo: evento.estadoNuevo,
    usuario: aPersona(datos, evento.usuarioId),
    fecha: evento.fecha,
    comentario: evento.comentario,
  };
}

export function aEventoBitacora(datos, evento) {
  return { ...aEventoHistorial(datos, evento), folio: evento.folio };
}

export function aEvidencia(evidencia) {
  return {
    id: evidencia.id,
    imagen: evidencia.imagen,
    momento: evidencia.momento,
    fecha: evidencia.fecha,
  };
}

export function aRegistroAuditoria(datos, registro) {
  return {
    id: registro.id,
    fecha: registro.fecha,
    usuario: aPersona(datos, registro.usuarioId),
    usuarioTexto: registro.usuarioTexto,
    accion: registro.accion,
    objetoTipo: registro.objetoTipo,
    objetoId: registro.objetoId,
    detalle: structuredClone(registro.detalle),
    ip: registro.ip,
  };
}

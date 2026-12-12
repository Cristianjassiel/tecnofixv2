// Clientes y equipos simulados (técnico 10, contratos.md 5.2). Dueño: front-arquitecto.
// Solo los filtros que declara el contrato (decisión A14).

import { errorDeValidacion } from "../../../domain/entidades/errores.js";
import { TIPOS_EQUIPO, valoresDe } from "../../../domain/entidades/opciones.js";
import { FORMULARIO_CLIENTE, FORMULARIO_EQUIPO } from "../../../domain/rules/formularios.js";
import { aCliente, aEquipo, aOrdenCorta } from "../serializar.js";
import {
  coincide,
  leerEntero,
  leerIdDeRuta,
  leerOpcion,
  leerQ,
  ordenar,
  paginar,
} from "../utilidades.js";
import { conflicto, noEncontrado } from "./contexto.js";

/** Mensajes de backend/apps/clientes/services.py y serializers.py. */
export const MENSAJES_CLIENTES = Object.freeze({
  correoRepetido: "Ya existe un cliente con ese correo.",
  serieRepetida: "Este cliente ya tiene un equipo con ese número de serie.",
  clienteInexistente: "Selecciona un cliente registrado.",
  clienteConEquipos:
    "No se puede eliminar el cliente porque tiene equipos registrados. Elimina primero sus equipos.",
  clienteConCuenta:
    "No se puede eliminar el cliente porque tiene una cuenta activa del portal. Desactiva primero su cuenta del portal.",
  equipoConOrdenesCambiaCliente:
    "No se puede cambiar el cliente de este equipo porque tiene órdenes registradas. Para el otro cliente, da de alta un equipo nuevo.",
  equipoConOrdenes:
    "No se puede eliminar el equipo porque tiene órdenes registradas. Su historial se conserva.",
});

/** @param {ReturnType<import("./contexto.js").crearContexto>} ctx */
export function crearClientesSimulados(ctx) {
  const buscarCliente = (id) => {
    const cliente = ctx.datos.clientes.find((c) => c.id === leerIdDeRuta(id));
    if (!cliente) throw noEncontrado();
    return cliente;
  };
  const buscarEquipo = (id) => {
    const equipo = ctx.datos.equipos.find((e) => e.id === leerIdDeRuta(id));
    if (!equipo) throw noEncontrado();
    return equipo;
  };

  function revisarCorreoUnico(correo, idPropio) {
    if (!correo) return;
    const repetido = ctx.datos.clientes.some(
      (c) => c.id !== idPropio && c.correo && c.correo.toLowerCase() === correo.toLowerCase(),
    );
    if (repetido) throw errorDeValidacion({ correo: MENSAJES_CLIENTES.correoRepetido });
  }

  /** El cliente del equipo existe (PrimaryKeyRelatedField del serializer). */
  function revisarClienteDelEquipo(datos) {
    if (datos.cliente !== undefined && !ctx.datos.clientes.some((c) => c.id === datos.cliente)) {
      throw errorDeValidacion({ cliente: MENSAJES_CLIENTES.clienteInexistente });
    }
  }

  /**
   * El número de serie es único por cliente, no en todo el taller (documento
   * del frontend 6.5, contratos.md 5.2): la misma serie con otro cliente se permite.
   */
  function revisarSerieLibre(numeroSerie, clienteId, idPropio) {
    const repetido = ctx.datos.equipos.some(
      (e) =>
        e.id !== idPropio &&
        e.clienteId === clienteId &&
        e.numeroSerie.toUpperCase() === numeroSerie.toUpperCase(),
    );
    if (repetido) throw errorDeValidacion({ numeroSerie: MENSAJES_CLIENTES.serieRepetida });
  }

  function ordenesDeEquipos(idsDeEquipos, paginacion) {
    const items = ctx.datos.ordenes
      .filter((orden) => idsDeEquipos.includes(orden.equipoId))
      // -fecha_recepcion, -folio (selectors.py de clientes).
      .sort((a, b) => Date.parse(b.fechaRecepcion) - Date.parse(a.fechaRecepcion) || b.folio - a.folio);
    const pagina = paginar(items, paginacion);
    return { ...pagina, items: pagina.items.map((orden) => aOrdenCorta(ctx.datos, orden)) };
  }

  return {
    clientes: {
      listar(filtros = {}) {
        ctx.exigir("clientes:ver");
        const q = leerQ(filtros);
        const filtrados = ctx.datos.clientes.filter((c) =>
          q ? coincide(q, [c.nombreCompleto, c.telefono, c.correo]) : true,
        );
        const ordenados = ordenar(
          filtrados,
          filtros.orden,
          { nombreCompleto: (c) => c.nombreCompleto, fechaRegistro: (c) => Date.parse(c.fechaRegistro) },
          "nombreCompleto",
        );
        const pagina = paginar(ordenados, filtros);
        return { ...pagina, items: pagina.items.map((c) => aCliente(ctx.datos, c)) };
      },
      obtener(id) {
        ctx.exigir("clientes:ver");
        return aCliente(ctx.datos, buscarCliente(id));
      },
      crear(cuerpo) {
        ctx.exigir("clientes:crear");
        const datos = ctx.validar(FORMULARIO_CLIENTE, cuerpo);
        revisarCorreoUnico(datos.correo, null);
        const cliente = {
          id: ctx.siguienteId("cliente"),
          usuarioId: null,
          nombreCompleto: datos.nombreCompleto,
          telefono: datos.telefono,
          correo: datos.correo,
          direccion: datos.direccion,
          fechaRegistro: ctx.ahoraIso(),
        };
        ctx.datos.clientes.push(cliente);
        ctx.guardar();
        return aCliente(ctx.datos, cliente);
      },
      editar(id, cuerpo) {
        ctx.exigir("clientes:editar");
        const cliente = buscarCliente(id);
        const datos = ctx.validar(FORMULARIO_CLIENTE, cuerpo, { modo: "editar", parcial: true });
        revisarCorreoUnico(datos.correo, cliente.id);
        Object.assign(cliente, datos);
        ctx.guardar();
        return aCliente(ctx.datos, cliente);
      },
      eliminar(id) {
        ctx.exigir("clientes:eliminar");
        const cliente = buscarCliente(id);
        if (ctx.datos.equipos.some((e) => e.clienteId === cliente.id)) {
          throw conflicto(MENSAJES_CLIENTES.clienteConEquipos);
        }
        // Solo una cuenta activa del portal lo impide (técnico 10 y sección 21).
        const cuenta = ctx.datos.usuarios.find((u) => u.id === cliente.usuarioId);
        if (cuenta?.activo) throw conflicto(MENSAJES_CLIENTES.clienteConCuenta);
        ctx.datos.clientes = ctx.datos.clientes.filter((c) => c.id !== cliente.id);
        ctx.guardar();
        return null;
      },
      listarOrdenes(id, paginacion = {}) {
        ctx.exigir("clientes:ver");
        const cliente = buscarCliente(id);
        const equipos = ctx.datos.equipos.filter((e) => e.clienteId === cliente.id).map((e) => e.id);
        return ordenesDeEquipos(equipos, paginacion);
      },
    },

    equipos: {
      listar(filtros = {}) {
        ctx.exigir("equipos:ver");
        const q = leerQ(filtros);
        const clienteId = leerEntero(filtros, "cliente");
        const tipo = leerOpcion(filtros, "tipo", valoresDe(TIPOS_EQUIPO));
        const filtrados = ctx.datos.equipos
          .filter((e) => (q ? coincide(q, [e.marca, e.modelo, e.numeroSerie]) : true))
          .filter((e) => (clienteId ? e.clienteId === clienteId : true))
          .filter((e) => (tipo ? e.tipo === tipo : true));
        // Sin «orden», como equipos_visibles: marca, modelo e id. Con «orden», el
        // campo pedido y el desempate por id.
        const ordenados = filtros.orden
          ? ordenar(filtrados, filtros.orden, { marca: (e) => e.marca }, "marca")
          : ordenar(filtrados, undefined, { modelo: (e) => e.modelo }, "modelo").sort((a, b) =>
              a.marca.localeCompare(b.marca, "es", { sensitivity: "base" }),
            );
        const pagina = paginar(ordenados, filtros);
        return { ...pagina, items: pagina.items.map((e) => aEquipo(ctx.datos, e)) };
      },
      obtener(id) {
        ctx.exigir("equipos:ver");
        return aEquipo(ctx.datos, buscarEquipo(id));
      },
      crear(cuerpo) {
        ctx.exigir("equipos:crear");
        const datos = ctx.validar(FORMULARIO_EQUIPO, cuerpo);
        revisarClienteDelEquipo(datos);
        revisarSerieLibre(datos.numeroSerie, datos.cliente, null);
        const equipo = {
          id: ctx.siguienteId("equipo"),
          clienteId: datos.cliente,
          tipo: datos.tipo,
          marca: datos.marca,
          modelo: datos.modelo,
          numeroSerie: datos.numeroSerie,
          color: datos.color,
        };
        ctx.datos.equipos.push(equipo);
        ctx.guardar();
        return aEquipo(ctx.datos, equipo);
      },
      editar(id, cuerpo) {
        ctx.exigir("equipos:editar");
        const equipo = buscarEquipo(id);
        const datos = ctx.validar(FORMULARIO_EQUIPO, cuerpo, { modo: "editar", parcial: true });
        revisarClienteDelEquipo(datos);
        // Un equipo con órdenes no cambia de cliente; mandar el mismo no es un cambio.
        const cambiaCliente = datos.cliente !== undefined && datos.cliente !== equipo.clienteId;
        if (cambiaCliente && ctx.datos.ordenes.some((o) => o.equipoId === equipo.id)) {
          throw conflicto(MENSAJES_CLIENTES.equipoConOrdenesCambiaCliente);
        }
        // La serie se revisa contra el cliente con el que queda el equipo.
        if (datos.numeroSerie !== undefined || datos.cliente !== undefined) {
          revisarSerieLibre(datos.numeroSerie ?? equipo.numeroSerie, datos.cliente ?? equipo.clienteId, equipo.id);
        }
        const { cliente, ...resto } = datos;
        Object.assign(equipo, resto);
        if (cliente !== undefined) equipo.clienteId = cliente;
        ctx.guardar();
        return aEquipo(ctx.datos, equipo);
      },
      eliminar(id) {
        ctx.exigir("equipos:eliminar");
        const equipo = buscarEquipo(id);
        if (ctx.datos.ordenes.some((o) => o.equipoId === equipo.id)) {
          throw conflicto(MENSAJES_CLIENTES.equipoConOrdenes);
        }
        ctx.datos.equipos = ctx.datos.equipos.filter((e) => e.id !== equipo.id);
        ctx.guardar();
        return null;
      },
      listarOrdenes(id, paginacion = {}) {
        ctx.exigir("equipos:ver");
        const equipo = buscarEquipo(id);
        return ordenesDeEquipos([equipo.id], paginacion);
      },
    },
  };
}

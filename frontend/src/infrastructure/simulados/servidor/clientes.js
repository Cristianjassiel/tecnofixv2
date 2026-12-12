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
    if (repetido) throw errorDeValidacion({ correo: "Ya existe un cliente con este correo." });
  }

  function revisarEquipo(datos, idPropio) {
    if (datos.cliente !== undefined && !ctx.datos.clientes.some((c) => c.id === datos.cliente)) {
      throw errorDeValidacion({ cliente: "Elige un cliente que exista." });
    }
    if (datos.numeroSerie !== undefined) {
      const repetido = ctx.datos.equipos.some(
        (e) => e.id !== idPropio && e.numeroSerie.toUpperCase() === datos.numeroSerie.toUpperCase(),
      );
      if (repetido) {
        throw errorDeValidacion({ numeroSerie: "Ya existe un equipo con este número de serie." });
      }
    }
  }

  function ordenesDeEquipos(idsDeEquipos, paginacion) {
    const items = ctx.datos.ordenes
      .filter((orden) => idsDeEquipos.includes(orden.equipoId))
      .sort((a, b) => Date.parse(b.fechaRecepcion) - Date.parse(a.fechaRecepcion));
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
          throw conflicto("El cliente tiene equipos registrados. Elimina primero sus equipos.");
        }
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
        const ordenados = ordenar(filtrados, filtros.orden, { marca: (e) => e.marca }, "marca");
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
        revisarEquipo(datos, null);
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
        revisarEquipo(datos, equipo.id);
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
          throw conflicto("El equipo tiene órdenes registradas y no se puede eliminar.");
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

// Catálogo simulado: servicios y accesorios (técnico 10, contratos.md 5.3).
// Dueño: front-arquitecto.

import { TIPOS_EQUIPO, valoresDe } from "../../../domain/entidades/opciones.js";
import { FORMULARIO_SERVICIO } from "../../../domain/rules/formularios.js";
import { aAccesorio, aServicio } from "../serializar.js";
import {
  coincide,
  leerBooleano,
  leerIdDeRuta,
  leerOpcion,
  leerQ,
  ordenar,
  paginar,
} from "../utilidades.js";
import { noEncontrado } from "./contexto.js";

const precioComoTexto = (valor) => Number(valor).toFixed(2);

/** @param {ReturnType<import("./contexto.js").crearContexto>} ctx */
export function crearCatalogoSimulado(ctx) {
  /** Los técnicos solo ven los servicios activos (técnico 10). */
  function serviciosVisibles(usuario) {
    return usuario.rol === "tecnico"
      ? ctx.datos.servicios.filter((s) => s.activo)
      : ctx.datos.servicios;
  }

  function buscarServicio(usuario, id) {
    const servicio = serviciosVisibles(usuario).find((s) => s.id === leerIdDeRuta(id));
    if (!servicio) throw noEncontrado();
    return servicio;
  }

  /** Bitácora de un cambio de activo, con el detalle de services.py de catálogo. */
  function auditarCambioDeActivo(servicio, activoAntes, usuario) {
    ctx.auditar(
      servicio.activo ? "servicio_activado" : "servicio_desactivado",
      usuario,
      ["catalogo.servicio", String(servicio.id)],
      { nombre: servicio.nombre, antes: { activo: activoAntes }, despues: { activo: servicio.activo } },
    );
  }

  /** Activa o desactiva. Si ya estaba así, no cambia nada ni deja registro (cambiar_activo). */
  function cambiarActivo(id, activo) {
    const usuario = ctx.exigir("catalogo:editar");
    const servicio = buscarServicio(usuario, id);
    if (servicio.activo !== activo) {
      servicio.activo = activo;
      auditarCambioDeActivo(servicio, !activo, usuario);
      ctx.guardar();
    }
    return aServicio(servicio);
  }

  return {
    servicios: {
      listar(filtros = {}) {
        const usuario = ctx.exigir("catalogo:ver");
        const q = leerQ(filtros);
        const tipoEquipo = leerOpcion(filtros, "tipoEquipo", valoresDe(TIPOS_EQUIPO));
        const activo = leerBooleano(filtros, "activo");
        const filtrados = serviciosVisibles(usuario)
          .filter((s) => (q ? coincide(q, [s.nombre]) : true))
          .filter((s) => (tipoEquipo ? s.tipoEquipo === tipoEquipo : true))
          .filter((s) => (activo === null ? true : s.activo === activo));
        const ordenados = ordenar(
          filtrados,
          filtros.orden,
          {
            nombre: (s) => s.nombre,
            tipoEquipo: (s) => s.tipoEquipo,
            precioRefaccion: (s) => s.precioRefaccion,
            precioManoObra: (s) => s.precioManoObra,
          },
          "nombre",
          [(s) => s.nombre], // desempate por nombre e id (OrdenConDesempate)
        );
        const pagina = paginar(ordenados, filtros);
        return { ...pagina, items: pagina.items.map(aServicio) };
      },
      obtener(id) {
        const usuario = ctx.exigir("catalogo:ver");
        return aServicio(buscarServicio(usuario, id));
      },
      crear(cuerpo) {
        ctx.exigir("catalogo:crear");
        const datos = ctx.validar(FORMULARIO_SERVICIO, cuerpo);
        const servicio = {
          id: ctx.siguienteId("servicio"),
          nombre: datos.nombre,
          tipoEquipo: datos.tipoEquipo,
          precioRefaccion: datos.precioRefaccion,
          precioManoObra: datos.precioManoObra,
          activo: datos.activo,
        };
        ctx.datos.servicios.push(servicio);
        ctx.guardar();
        return aServicio(servicio);
      },
      editar(id, cuerpo) {
        const usuario = ctx.exigir("catalogo:editar");
        const servicio = buscarServicio(usuario, id);
        const datos = ctx.validar(FORMULARIO_SERVICIO, cuerpo, { modo: "editar", parcial: true });
        const antes = {
          precio_refaccion: precioComoTexto(servicio.precioRefaccion),
          precio_mano_obra: precioComoTexto(servicio.precioManoObra),
        };
        const activoAntes = servicio.activo;
        Object.assign(servicio, datos);
        const despues = {
          precio_refaccion: precioComoTexto(servicio.precioRefaccion),
          precio_mano_obra: precioComoTexto(servicio.precioManoObra),
        };
        const objeto = ["catalogo.servicio", String(servicio.id)];
        if (JSON.stringify(antes) !== JSON.stringify(despues)) {
          ctx.auditar("precio_cambiado", usuario, objeto, { nombre: servicio.nombre, antes, despues });
        }
        if (servicio.activo !== activoAntes) auditarCambioDeActivo(servicio, activoAntes, usuario);
        ctx.guardar();
        return aServicio(servicio);
      },
      activar: (id) => cambiarActivo(id, true),
      desactivar: (id) => cambiarActivo(id, false),
    },

    accesorios: {
      listar() {
        ctx.exigir("catalogo:ver");
        // Por nombre e id, como selectors.accesorios().
        return ordenar(ctx.datos.accesorios, undefined, { nombre: (a) => a.nombre }, "nombre").map(aAccesorio);
      },
    },
  };
}

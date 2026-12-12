// Usuarios y técnicos simulados (técnico 8.5, contratos.md 5.1). Dueño: front-arquitecto.

import { errorDeValidacion } from "../../../domain/entidades/errores.js";
import { ROLES, valoresDe } from "../../../domain/entidades/opciones.js";
import { FORMULARIO_USUARIO } from "../../../domain/rules/formularios.js";
import { aTecnico, aUsuario } from "../serializar.js";
import {
  coincide,
  leerBooleano,
  leerIdDeRuta,
  leerOpcion,
  leerQ,
  nombreCompletoDe,
  ordenar,
  paginar,
} from "../utilidades.js";
import { revisarContrasena } from "./autenticacion.js";
import { conflicto, noEncontrado } from "./contexto.js";

const CAMPOS_EDITABLES = ["nombre", "apellidos", "correo", "telefono", "rol", "especialidad", "cliente"];

/** @param {ReturnType<import("./contexto.js").crearContexto>} ctx */
export function crearUsuariosSimulados(ctx) {
  const buscar = (id) => {
    const usuario = ctx.datos.usuarios.find((u) => u.id === leerIdDeRuta(id));
    if (!usuario) throw noEncontrado();
    return usuario;
  };
  const clienteLigado = (usuario) => ctx.datos.clientes.find((c) => c.usuarioId === usuario.id);

  function revisarUnicos(datos, idPropio) {
    if (
      datos.usuario !== undefined &&
      ctx.datos.usuarios.some((u) => u.id !== idPropio && u.usuario === datos.usuario)
    ) {
      throw errorDeValidacion({ usuario: "Ya existe un usuario con este nombre de usuario." });
    }
    if (
      datos.correo !== undefined &&
      ctx.datos.usuarios.some(
        (u) => u.id !== idPropio && u.correo.toLowerCase() === datos.correo.toLowerCase(),
      )
    ) {
      throw errorDeValidacion({ correo: "Ya existe un usuario con este correo." });
    }
  }

  /** El cliente ligado debe existir y no tener otra cuenta. */
  function revisarCliente(clienteId, idPropio) {
    if (clienteId === null || clienteId === undefined) return null;
    const cliente = ctx.datos.clientes.find((c) => c.id === clienteId);
    if (!cliente || (cliente.usuarioId !== null && cliente.usuarioId !== idPropio)) {
      throw errorDeValidacion({ cliente: "Elige un cliente que no tenga cuenta." });
    }
    return cliente;
  }

  function ligarCliente(usuario, clienteId) {
    const anterior = clienteLigado(usuario);
    if (anterior && anterior.id !== clienteId) anterior.usuarioId = null;
    if (clienteId) ctx.datos.clientes.find((c) => c.id === clienteId).usuarioId = usuario.id;
  }

  function cambiarActivo(id, activo) {
    const actual = ctx.exigir("usuarios:editar");
    const usuario = buscar(id);
    if (!activo && usuario.id === actual.id) {
      throw conflicto("No puedes desactivar tu propia cuenta.");
    }
    usuario.activo = activo;
    ctx.auditar(activo ? "usuario_activado" : "usuario_desactivado", actual, [
      "cuentas.usuario",
      String(usuario.id),
    ]);
    ctx.guardar();
    return aUsuario(ctx.datos, usuario);
  }

  return {
    usuarios: {
      listar(filtros = {}) {
        ctx.exigir("usuarios:ver");
        const q = leerQ(filtros);
        const rol = leerOpcion(filtros, "rol", valoresDe(ROLES));
        const activo = leerBooleano(filtros, "activo");
        const filtrados = ctx.datos.usuarios
          .filter((u) => (q ? coincide(q, [u.nombre, u.apellidos, u.usuario, u.correo]) : true))
          .filter((u) => (rol ? u.rol === rol : true))
          .filter((u) => (activo === null ? true : u.activo === activo));
        const ordenados = ordenar(
          filtrados,
          filtros.orden,
          { nombre: nombreCompletoDe, usuario: (u) => u.usuario, rol: (u) => u.rol },
          "nombre",
        );
        const pagina = paginar(ordenados, filtros);
        return { ...pagina, items: pagina.items.map((u) => aUsuario(ctx.datos, u)) };
      },
      obtener(id) {
        ctx.exigir("usuarios:ver");
        return aUsuario(ctx.datos, buscar(id));
      },
      crear(cuerpo = {}) {
        const actual = ctx.exigir("usuarios:crear");
        const datos = ctx.validar(FORMULARIO_USUARIO, cuerpo);
        revisarUnicos(datos, null);
        revisarCliente(datos.cliente, null);
        const usuario = {
          id: ctx.siguienteId("usuario"),
          usuario: datos.usuario,
          nombre: datos.nombre,
          apellidos: datos.apellidos,
          correo: datos.correo,
          telefono: datos.telefono,
          rol: datos.rol,
          especialidad: datos.especialidad,
          activo: true,
        };
        const problema = revisarContrasena(datos.contrasena, usuario);
        if (problema) throw errorDeValidacion({ contrasena: problema });
        ctx.datos.usuarios.push(usuario);
        ctx.estado.contrasenas.set(usuario.id, datos.contrasena);
        ligarCliente(usuario, datos.cliente);
        ctx.auditar("usuario_creado", actual, ["cuentas.usuario", String(usuario.id)], {
          despues: { usuario: usuario.usuario, rol: usuario.rol },
        });
        ctx.guardar();
        return aUsuario(ctx.datos, usuario);
      },
      editar(id, cuerpo = {}) {
        const actual = ctx.exigir("usuarios:editar");
        const usuario = buscar(id);
        const antesCompleto = aUsuario(ctx.datos, usuario);
        // El rol y la especialidad actuales entran a la validación para que las
        // reglas cruzadas de 6.7 se apliquen aunque el PATCH no los mande.
        const valores = {
          rol: usuario.rol,
          especialidad: usuario.especialidad,
          ...cuerpo,
        };
        const datos = ctx.validar(FORMULARIO_USUARIO, valores, { modo: "editar", parcial: true });
        revisarUnicos(datos, usuario.id);
        const rolFinal = datos.rol;
        const clienteFinal =
          rolFinal !== "cliente" ? null : "cliente" in cuerpo ? datos.cliente : clienteLigado(usuario)?.id ?? null;
        revisarCliente(clienteFinal, usuario.id);

        for (const campo of ["nombre", "apellidos", "correo", "telefono", "rol", "especialidad"]) {
          if (datos[campo] !== undefined) usuario[campo] = datos[campo];
        }
        ligarCliente(usuario, clienteFinal);

        const despuesCompleto = aUsuario(ctx.datos, usuario);
        const antes = {};
        const despues = {};
        for (const campo of CAMPOS_EDITABLES) {
          if (antesCompleto[campo] !== despuesCompleto[campo]) {
            antes[campo] = antesCompleto[campo];
            despues[campo] = despuesCompleto[campo];
          }
        }
        if (Object.keys(despues).length > 0) {
          ctx.auditar("usuario_editado", actual, ["cuentas.usuario", String(usuario.id)], {
            antes,
            despues,
          });
        }
        ctx.guardar();
        return despuesCompleto;
      },
      activar: (id) => cambiarActivo(id, true),
      desactivar: (id) => cambiarActivo(id, false),
    },

    tecnicos: {
      listar(paginacion = {}) {
        ctx.exigir("tecnicos:ver");
        const tecnicos = ctx.datos.usuarios
          .filter((u) => u.rol === "tecnico" && u.activo)
          .sort((a, b) => nombreCompletoDe(a).localeCompare(nombreCompletoDe(b), "es"));
        const pagina = paginar(tecnicos, paginacion);
        return { ...pagina, items: pagina.items.map((u) => aTecnico(ctx.datos, u)) };
      },
    },
  };
}

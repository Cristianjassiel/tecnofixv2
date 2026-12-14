// Conflictos (409) de las pantallas CRUD: el mensaje de la API se ve en el
// diálogo abierto y se vuelve a pedir el recurso (F6-03); el aviso de borrado
// nombra el recurso correcto (F6-04). Dueño: front-crud.

import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { crearComposicion } from "../../../composicion/index.js";
import { ErrorApi } from "../../../domain/entidades/errores.js";
import { ConfirmarAccion } from "../../components/ui/index.js";
import { montarPagina } from "./montaje.jsx";

vi.mock("react", async (importOriginal) => (await import("./hooksDePrueba.js")).conMontaje(await importOriginal()));

/** Contenido del diálogo de confirmación, sin el resto de la página. */
const htmlDeConfirmacion = (pagina) => renderToStaticMarkup(<ConfirmarAccion {...pagina.confirmacion()} />);

let casos;
let datos;
let sesion;
let llevarALaVista;

async function abrirPagina(recurso) {
  const pagina = montarPagina(casos, { recurso, sesion });
  await pagina.asentar();
  return pagina;
}

beforeEach(async () => {
  const composicion = await crearComposicion({
    modo: "simulados",
    opcionesSimulados: { latenciaMs: 0, almacen: null, ahora: () => new Date("2026-12-12T12:00:00-06:00") },
  });
  // Vienen congelados: se copian para poder espiar cada operación.
  casos = Object.fromEntries(Object.entries(composicion.casosDeUso).map(([nombre, modulo]) => [nombre, { ...modulo }]));
  datos = composicion.controlesSimulados.datos;
  await casos.sesion.iniciarSesion({ usuario: "roberto", contrasena: "demo1234" });
  sesion = await casos.sesion.obtenerSesion();
  llevarALaVista = vi.fn();
  vi.stubGlobal("document", { getElementById: () => ({ scrollIntoView: llevarALaVista }) });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const clienteConCuentaSinEquipos = async () => {
  const cliente = await casos.clientes.crearCliente({ nombreCompleto: "Cliente Con Cuenta", telefono: "4185559911", correo: "cuenta.nueva@example.test", direccion: "" });
  await casos.usuarios.crearUsuario({ nombre: "Cliente", apellidos: "Con Cuenta", usuario: "cuenta.nueva", correo: "cuenta.nueva@example.test", telefono: "4185559912", rol: "cliente", cliente: cliente.id, contrasena: "CuentaNueva123" });
  return cliente.id;
};
const equipoConOrdenes = async () => datos().equipos.find((equipo) => datos().ordenes.some((orden) => orden.equipoId === equipo.id)).id;

describe("F6-03: un 409 al eliminar o desactivar", () => {
  it.each([
    ["cliente con equipos", "clientes", "listarClientes", async () => datos().equipos[0].clienteId, "eliminarCliente", "clientes", "alEliminar"],
    ["cliente con cuenta activa", "clientes", "listarClientes", clienteConCuentaSinEquipos, "eliminarCliente", "clientes", "alEliminar"],
    ["equipo con órdenes", "equipos", "listarEquipos", equipoConOrdenes, "eliminarEquipo", "equipos", "alEliminar"],
    ["desactivar la propia cuenta", "usuarios", "listarUsuarios", async () => sesion.usuario.id, "desactivarUsuario", "usuarios", "alCambiarEstado"],
  ])("%s: muestra el mensaje de la API en el diálogo y vuelve a pedir el listado", async (_caso, recurso, listar, obtenerId, operacion, caso, accion) => {
    const id = await obtenerId();
    const esperado = await casos[caso][operacion](id).then(() => null, (error) => error);
    expect(esperado).toMatchObject({ estadoHttp: 409 });

    const pagina = await abrirPagina(recurso);
    await pagina.accion({ id, activo: true }, accion);
    expect(pagina.confirmacion().abierto).toBe(true);
    const listado = vi.spyOn(casos[caso], listar);
    await pagina.confirmar();

    expect(listado).toHaveBeenCalledTimes(1);
    expect(pagina.confirmacion()).toMatchObject({ abierto: true, cargando: false });
    expect(htmlDeConfirmacion(pagina)).toContain(esperado.mensaje);
    // Una sola vez: no se repite en la página, detrás del diálogo.
    expect(pagina.html().split(esperado.mensaje)).toHaveLength(2);

    // Al abrir otra confirmación no queda el mensaje de la anterior.
    pagina.confirmacion().alCancelar();
    await pagina.accion({ id: id + 1, activo: true }, accion);
    expect(htmlDeConfirmacion(pagina)).not.toContain(esperado.mensaje);
  });

  it("conserva el mensaje del conflicto aunque falle la nueva consulta del listado", async () => {
    const pagina = await abrirPagina("equipos");
    await pagina.accion({ id: await equipoConOrdenes() }, "alEliminar");
    vi.spyOn(casos.equipos, "listarEquipos").mockRejectedValue(new Error("Sin conexión de prueba"));
    const { mensaje } = await casos.equipos.eliminarEquipo(await equipoConOrdenes()).catch((error) => error);
    await pagina.confirmar();
    expect(htmlDeConfirmacion(pagina)).toContain(mensaje);
  });

  it("un error que no es 409 se ve en el diálogo y no vuelve a pedir el listado", async () => {
    const pagina = await abrirPagina("equipos");
    await pagina.accion({ id: await equipoConOrdenes() }, "alEliminar");
    const listado = vi.spyOn(casos.equipos, "listarEquipos");
    vi.spyOn(casos.equipos, "eliminarEquipo").mockRejectedValue(new Error("Fallo de prueba"));
    await pagina.confirmar();
    expect(htmlDeConfirmacion(pagina)).toContain("Fallo de prueba");
    expect(listado).not.toHaveBeenCalled();
  });
});

describe("F6-03: un 409 al editar", () => {
  it("cambiar el cliente de un equipo con órdenes: vuelve a pedir equipo y listado, y muestra lo guardado", async () => {
    const id = await equipoConOrdenes();
    const equipo = await casos.equipos.obtenerEquipo(id);
    const otro = datos().clientes.find((cliente) => cliente.id !== equipo.cliente.id);
    const pagina = await abrirPagina("equipos");
    await pagina.accion({ id }, "alEditar");
    pagina.elegirCliente({ valor: otro.id, etiqueta: otro.nombreCompleto });
    pagina.escribir("modelo", "Modelo corregido");

    // Otra persona cambió el color mientras el formulario estaba abierto.
    await casos.equipos.editarEquipo(id, { color: "Verde" });
    const obtener = vi.spyOn(casos.equipos, "obtenerEquipo");
    const listado = vi.spyOn(casos.equipos, "listarEquipos");
    const { mensaje } = await casos.equipos.editarEquipo(id, { cliente: otro.id }).catch((error) => error);
    await pagina.enviar();

    expect(obtener).toHaveBeenCalledWith(id);
    expect(listado).toHaveBeenCalledTimes(1);
    expect(mensaje).toBeTruthy();
    expect(pagina.formulario().errorGeneral).toBe(mensaje);
    expect(llevarALaVista).toHaveBeenCalledTimes(1);
    expect(pagina.valores()).toMatchObject({ cliente: equipo.cliente.id, modelo: equipo.modelo, color: "Verde" });
    expect(pagina.formularioDeRecurso().clienteElegido).toMatchObject({ valor: equipo.cliente.id, etiqueta: equipo.cliente.nombreCompleto });
  });

  it("el administrador que cambia su propio rol ve el mensaje y se vuelve a pedir su usuario", async () => {
    const { id } = sesion.usuario;
    const pagina = await abrirPagina("usuarios");
    await pagina.accion({ id }, "alEditar");
    pagina.escribir("rol", "recepcionista");
    const obtener = vi.spyOn(casos.usuarios, "obtenerUsuario");
    const listado = vi.spyOn(casos.usuarios, "listarUsuarios");
    const error = await casos.usuarios.editarUsuario(id, { rol: "recepcionista" }).catch((e) => e);
    expect(error).toMatchObject({ estadoHttp: 409 });
    await pagina.enviar();

    expect(pagina.formulario().errorGeneral).toBe(error.mensaje);
    expect(obtener).toHaveBeenCalledWith(id);
    expect(listado).toHaveBeenCalledTimes(1);
    expect(pagina.valores().rol).toBe("administrador");
  });

  it("limpia los errores por campo de los valores que ya no están", async () => {
    const id = await equipoConOrdenes();
    const pagina = await abrirPagina("equipos");
    await pagina.accion({ id }, "alEditar");
    vi.spyOn(casos.equipos, "editarEquipo").mockRejectedValue(
      new ErrorApi({ codigo: "CONFLICTO", mensaje: "Conflicto de prueba", errores: { modelo: "Error de prueba" } }),
    );
    await pagina.enviar();
    expect(pagina.formulario().errorGeneral).toBe("Conflicto de prueba");
    expect(pagina.formulario().errores).toEqual({});
  });

  it("si falla volver a pedir el registro, el mensaje del 409 sigue visible", async () => {
    const { id } = sesion.usuario;
    const pagina = await abrirPagina("usuarios");
    await pagina.accion({ id }, "alEditar");
    pagina.escribir("rol", "recepcionista");
    const { mensaje } = await casos.usuarios.editarUsuario(id, { rol: "recepcionista" }).catch((e) => e);
    const obtener = vi.spyOn(casos.usuarios, "obtenerUsuario").mockRejectedValue(new Error("Sin conexión de prueba"));
    await pagina.enviar();
    expect(obtener).toHaveBeenCalledTimes(1);
    expect(pagina.formulario().errorGeneral).toBe(mensaje);
    expect(pagina.valores().rol).toBe("recepcionista");
  });

  it.each([
    ["un 400", () => new ErrorApi({ codigo: "VALIDACION", errores: { modelo: "Error de prueba" } }), { modelo: "Error de prueba" }],
    ["un error inesperado", () => new ErrorApi({ codigo: "DESCONOCIDO" }), {}],
  ])("%s conserva lo escrito y no vuelve a pedir el registro", async (_caso, crearError, errores) => {
    const pagina = await abrirPagina("equipos");
    await pagina.accion({ id: await equipoConOrdenes() }, "alEditar");
    pagina.escribir("modelo", "Modelo corregido");
    vi.spyOn(casos.equipos, "editarEquipo").mockRejectedValue(crearError());
    const obtener = vi.spyOn(casos.equipos, "obtenerEquipo");
    await pagina.enviar();
    expect(obtener).not.toHaveBeenCalled();
    expect(pagina.valores().modelo).toBe("Modelo corregido");
    expect(pagina.formulario().errores).toEqual(errores);
    expect(pagina.formulario().errorGeneral).toBeTruthy();
  });

  it("un 409 al crear conserva lo escrito: no hay registro que pedir", async () => {
    const pagina = montarPagina(casos, { recurso: "clientes", sesion, accion: "crear" });
    await pagina.asentar();
    const escrito = { nombreCompleto: "Cliente Nuevo", telefono: "4185559911", correo: "nuevo@example.test" };
    for (const [campo, valor] of Object.entries(escrito)) pagina.escribir(campo, valor);
    vi.spyOn(casos.clientes, "crearCliente").mockRejectedValue(new ErrorApi({ codigo: "CONFLICTO", mensaje: "Conflicto de prueba" }));
    const obtener = vi.spyOn(casos.clientes, "obtenerCliente");
    await pagina.enviar();
    expect(obtener).not.toHaveBeenCalled();
    expect(pagina.formulario().errorGeneral).toBe("Conflicto de prueba");
    expect(pagina.valores()).toMatchObject(escrito);
  });
});

describe("F6-04: el aviso de borrado nombra el recurso", () => {
  it.each([
    ["equipos", "equipos", "eliminarEquipo", "Equipo eliminado correctamente."],
    ["clientes", "clientes", "eliminarCliente", "Cliente eliminado correctamente."],
  ])("%s", async (recurso, caso, operacion, aviso) => {
    vi.spyOn(casos[caso], operacion).mockResolvedValue(null);
    const pagina = await abrirPagina(recurso);
    await pagina.accion(pagina.filas()[0], "alEliminar");
    await pagina.confirmar();
    expect(pagina.confirmacion().abierto).toBe(false);
    expect(pagina.html()).toContain(aviso);
  });
});

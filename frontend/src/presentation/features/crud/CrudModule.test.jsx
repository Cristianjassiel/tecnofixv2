import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";

import { crearComposicion } from "../../../composicion/index.js";
import { permisosDelRol } from "../../../domain/auth/permisos.js";
import { FORMULARIO_CLIENTE, FORMULARIO_EQUIPO, FORMULARIO_SERVICIO, FORMULARIO_USUARIO } from "../../../domain/rules/formularios.js";
import { validarFormulario } from "../../../domain/rules/validar.js";
import { ProveedorDeCasosDeUso } from "../../../composicion/ProveedorDeCasosDeUso.jsx";
import {
  AccionesFilaCrud,
  crearFiltrosCrud,
  erroresPorCampoCrud,
  FormularioRecursoCrud,
  PaginaCrud,
  prepararDatosCrud,
} from "./CrudModule.jsx";

let casos;
let controles;
let sesion;

const mostrar = (contenido) => renderToStaticMarkup(contenido);

async function obtenerError(peticion) {
  try {
    await peticion;
  } catch (error) {
    return error;
  }
  throw new Error("La operación debía responder con error.");
}

async function verificarErrorEnCampo({ peticion, recurso, valores, campo }) {
  const error = await obtenerError(peticion);
  expect(error.estadoHttp).toBe(400);
  const errores = erroresPorCampoCrud(error);
  expect(errores).toHaveProperty(campo);
  const html = mostrar(<FormularioRecursoCrud recurso={recurso} valores={valores} errores={errores} />);
  expect(html).toContain(errores[campo]);
  return error;
}

beforeEach(async () => {
  const composicion = await crearComposicion({
    modo: "simulados",
    opcionesSimulados: {
      latenciaMs: 0,
      almacen: null,
      ahora: () => new Date("2026-12-12T12:00:00-06:00"),
    },
  });
  casos = composicion.casosDeUso;
  controles = composicion.controlesSimulados;
  await casos.sesion.iniciarSesion({ usuario: "roberto", contrasena: "demo1234" });
  sesion = await casos.sesion.obtenerSesion();
});

describe("parámetros y listados CRUD sobre los datos simulados oficiales", () => {
  it("construye la búsqueda, orden descendente y paginación de clientes, y recibe la forma de página", async () => {
    const filtros = crearFiltrosCrud({ recurso: "clientes", pagina: 1, porPagina: 3, busqueda: "  maria ", orden: { campo: "fechaRegistro", direccion: "desc" } });
    expect(filtros).toEqual({ pagina: 1, porPagina: 3, q: "maria", orden: "-fechaRegistro" });
    const resultado = await casos.clientes.listarClientes(filtros);
    expect(resultado).toMatchObject({ pagina: 1, porPagina: 3 });
    expect(resultado.items.length).toBeLessThanOrEqual(3);
    expect(resultado.total).toBeGreaterThanOrEqual(resultado.items.length);
    expect(resultado.items.some((item) => item.nombreCompleto.toLowerCase().includes("maría"))).toBe(true);

    const segundaPagina = await casos.clientes.listarClientes(crearFiltrosCrud({ recurso: "clientes", pagina: 2, porPagina: 3 }));
    expect(segundaPagina).toMatchObject({ pagina: 2, porPagina: 3 });
    expect(segundaPagina.items).toHaveLength(3);

    const ordenados = await casos.clientes.listarClientes(crearFiltrosCrud({ recurso: "clientes", pagina: 1, porPagina: 3, orden: { campo: "fechaRegistro", direccion: "desc" } }));
    expect(Date.parse(ordenados.items[0].fechaRegistro)).toBeGreaterThan(Date.parse(ordenados.items[1].fechaRegistro));
  });

  it("filtra equipos por tipo y cliente y traslada búsqueda, orden y paginación", async () => {
    const equipoBase = controles.datos().equipos[0];
    const filtros = crearFiltrosCrud({ recurso: "equipos", pagina: 1, porPagina: 2, busqueda: equipoBase.marca, orden: { campo: "marca", direccion: "asc" }, tipo: equipoBase.tipo, cliente: String(equipoBase.clienteId) });
    expect(filtros).toEqual({ pagina: 1, porPagina: 2, q: equipoBase.marca, orden: "marca", tipo: equipoBase.tipo, cliente: equipoBase.clienteId });
    const resultado = await casos.equipos.listarEquipos(filtros);
    expect(resultado.items.length).toBeLessThanOrEqual(2);
    expect(resultado.items.every((item) => item.tipo === equipoBase.tipo && item.cliente.id === equipoBase.clienteId && item.marca.includes(equipoBase.marca))).toBe(true);

    const ordenPaginaUno = await casos.equipos.listarEquipos(crearFiltrosCrud({ recurso: "equipos", pagina: 1, porPagina: 3, tipo: "celular", orden: { campo: "marca", direccion: "desc" } }));
    const ordenPaginaDos = await casos.equipos.listarEquipos(crearFiltrosCrud({ recurso: "equipos", pagina: 2, porPagina: 3, tipo: "celular", orden: { campo: "marca", direccion: "desc" } }));
    expect(ordenPaginaUno.total).toBeGreaterThan(3);
    expect(ordenPaginaUno.items).toHaveLength(3);
    expect(ordenPaginaDos).toMatchObject({ pagina: 2, porPagina: 3 });
    expect(ordenPaginaDos.items).toHaveLength(3);
    expect(ordenPaginaUno.items[0].marca.localeCompare(ordenPaginaUno.items[1].marca, "es", { sensitivity: "base" })).toBeGreaterThanOrEqual(0);
  });

  it("filtra catálogo por tipo y estado, y además busca, ordena y consulta su segunda página", async () => {
    const filtros = crearFiltrosCrud({ recurso: "servicios", pagina: 1, porPagina: 1, orden: { campo: "precioRefaccion", direccion: "desc" }, tipo: "laptop", activo: "true" });
    expect(filtros).toEqual({ pagina: 1, porPagina: 1, orden: "-precioRefaccion", tipoEquipo: "laptop", activo: true });
    const resultado = await casos.catalogo.listarServicios(filtros);
    expect(resultado.total).toBeGreaterThan(0);
    expect(resultado.items).toHaveLength(1);
    expect(resultado.items[0].tipoEquipo).toBe("laptop");
    expect(resultado.items[0].activo).toBe(true);

    const busqueda = await casos.catalogo.listarServicios(crearFiltrosCrud({ recurso: "servicios", pagina: 1, porPagina: 2, busqueda: "cambio", orden: { campo: "nombre", direccion: "asc" } }));
    const segundaPagina = await casos.catalogo.listarServicios(crearFiltrosCrud({ recurso: "servicios", pagina: 2, porPagina: 2, busqueda: "cambio", orden: { campo: "nombre", direccion: "asc" } }));
    expect(busqueda.total).toBeGreaterThan(2);
    expect(busqueda.items).toHaveLength(2);
    expect(busqueda.items[0].nombre.localeCompare(busqueda.items[1].nombre, "es", { sensitivity: "base" })).toBeLessThanOrEqual(0);
    expect(segundaPagina).toMatchObject({ pagina: 2, porPagina: 2 });
    expect(segundaPagina.items).toHaveLength(2);
  });

  it("filtra usuarios por rol y activo, y confirma que la semilla oficial tiene 13 cuentas", async () => {
    const filtros = crearFiltrosCrud({ recurso: "usuarios", pagina: 1, porPagina: 2, busqueda: "luis", orden: { campo: "usuario", direccion: "asc" }, rol: "tecnico", activo: "true" });
    expect(filtros).toEqual({ pagina: 1, porPagina: 2, q: "luis", orden: "usuario", rol: "tecnico", activo: true });
    const resultado = await casos.usuarios.listarUsuarios(filtros);
    expect(resultado.total).toBe(1);
    expect(resultado.items[0]).toMatchObject({ usuario: "luis", rol: "tecnico", activo: true });
    const primeraPagina = await casos.usuarios.listarUsuarios(crearFiltrosCrud({ recurso: "usuarios", pagina: 1, porPagina: 1, orden: { campo: "usuario", direccion: "asc" }, rol: "tecnico", activo: "true" }));
    const segundaPagina = await casos.usuarios.listarUsuarios(crearFiltrosCrud({ recurso: "usuarios", pagina: 2, porPagina: 1, orden: { campo: "usuario", direccion: "asc" }, rol: "tecnico", activo: "true" }));
    expect(primeraPagina.total).toBe(2);
    expect(primeraPagina.items).toHaveLength(1);
    expect(segundaPagina).toMatchObject({ pagina: 2, porPagina: 1 });
    expect(segundaPagina.items).toHaveLength(1);
    expect(primeraPagina.items[0].usuario.localeCompare(segundaPagina.items[0].usuario, "es", { sensitivity: "base" })).toBeLessThan(0);
    expect(controles.datos().usuarios).toHaveLength(13);
  });
});

describe("límites de formularios de las secciones 6.4 a 6.7", () => {
  it("acepta límites válidos de cliente y rechaza longitud, teléfono y dirección fuera de rango", () => {
    const valido = validarFormulario(FORMULARIO_CLIENTE, { nombreCompleto: "A".repeat(120), telefono: "418 555 0101", correo: "ana@example.mx", direccion: "C".repeat(250) });
    expect(valido.valido).toBe(true);
    expect(valido.datos.telefono).toBe("4185550101");
    const invalido = validarFormulario(FORMULARIO_CLIENTE, { nombreCompleto: "AB", telefono: "123", correo: "no-es-correo", direccion: "D".repeat(251) });
    expect(invalido.valido).toBe(false);
    expect(invalido.errores).toHaveProperty("nombreCompleto");
    expect(invalido.errores).toHaveProperty("telefono");
    expect(invalido.errores).toHaveProperty("correo");
    expect(invalido.errores).toHaveProperty("direccion");
  });

  it("aplica límites de equipo y exige número de serie válido y cliente", () => {
    const valido = validarFormulario(FORMULARIO_EQUIPO, { cliente: "1", tipo: "celular", marca: "M".repeat(50), modelo: "M".repeat(80), numeroSerie: "ABC-1234", color: "C".repeat(30) });
    expect(valido.valido).toBe(true);
    expect(valido.datos.cliente).toBe(1);
    const invalido = validarFormulario(FORMULARIO_EQUIPO, { cliente: "", tipo: "otro", marca: "X", modelo: "", numeroSerie: "??", color: "C".repeat(31) });
    expect(invalido.valido).toBe(false);
    for (const campo of ["cliente", "tipo", "marca", "modelo", "numeroSerie", "color"]) expect(invalido.errores).toHaveProperty(campo);
  });

  it("limita precios de servicio a 100000 y máximo dos decimales", () => {
    const valido = validarFormulario(FORMULARIO_SERVICIO, { nombre: "S".repeat(120), tipoEquipo: "tablet", precioRefaccion: "100000", precioManoObra: "0.25", activo: true });
    expect(valido.valido).toBe(true);
    expect(valido.datos.precioRefaccion).toBe(100000);
    const invalido = validarFormulario(FORMULARIO_SERVICIO, { nombre: "AB", tipoEquipo: "otro", precioRefaccion: "100000.01", precioManoObra: "1.234", activo: true });
    expect(invalido.valido).toBe(false);
    for (const campo of ["nombre", "tipoEquipo", "precioRefaccion", "precioManoObra"]) expect(invalido.errores).toHaveProperty(campo);
  });

  it("valida los campos de usuario y las reglas cruzadas de rol", () => {
    const valido = validarFormulario(FORMULARIO_USUARIO, { nombre: "A".repeat(60), apellidos: "B".repeat(80), usuario: "a".repeat(30), correo: "a@example.mx", telefono: "4185550101", rol: "tecnico", especialidad: "celulares", cliente: "", contrasena: "A1234567" });
    expect(valido.valido).toBe(true);
    const invalido = validarFormulario(FORMULARIO_USUARIO, { nombre: "A", apellidos: "B", usuario: "ana prueba", correo: "invalido", telefono: "123", rol: "tecnico", especialidad: "", contrasena: "12345678" });
    expect(invalido.valido).toBe(false);
    for (const campo of ["nombre", "apellidos", "usuario", "correo", "telefono", "especialidad", "contrasena"]) expect(invalido.errores).toHaveProperty(campo);
    const clienteConCuenta = validarFormulario(FORMULARIO_USUARIO, { nombre: "Ana", apellidos: "Prueba", usuario: "ana.prueba", correo: "ana@example.mx", telefono: "", rol: "cliente", cliente: "1", contrasena: "A1234567" });
    expect(clienteConCuenta.valido).toBe(true);
  });

  it("acepta teléfono con espacios y guiones y valida los 10 dígitos tras normalizar", () => {
    const validoCliente = validarFormulario(FORMULARIO_CLIENTE, { nombreCompleto: "Prueba Cliente", telefono: "418 123 4567", correo: "cliente@example.mx" });
    expect(validoCliente.valido).toBe(true);
    expect(validoCliente.datos.telefono).toBe("4181234567");

    const validoUsuario = validarFormulario(FORMULARIO_USUARIO, { nombre: "Prueba", apellidos: "Usuario", usuario: "prueba.usuario", correo: "prueba@example.mx", telefono: "418-123-4567", rol: "recepcionista", contrasena: "A1234567" });
    expect(validoUsuario.valido).toBe(true);
    expect(validoUsuario.datos.telefono).toBe("4181234567");

    const invalido = validarFormulario(FORMULARIO_CLIENTE, { nombreCompleto: "X", telefono: "123", correo: "c@example.mx" });
    expect(invalido.valido).toBe(false);
    expect(invalido.errores).toHaveProperty("telefono");
  });
});

describe("selectores de CRUD con valor y etiqueta", () => {
  it("muestra tipo de equipo con valor y etiqueta en el formulario de equipo", () => {
    const html = mostrar(<FormularioRecursoCrud recurso="equipos" valores={{ cliente: "1", tipo: "celular", marca: "Samsung", modelo: "A54", numeroSerie: "R58T0040213", color: "Negro" }} />);
    expect(html).toContain("Celular");
    expect(html).toContain("Laptop");
    expect(html).toContain("Tablet");
    expect(html).not.toContain("undefined");
  });

  it("muestra tipo de equipo con valor y etiqueta en el formulario de servicio", () => {
    const html = mostrar(<FormularioRecursoCrud recurso="servicios" valores={{ nombre: "Cambio de pantalla", tipoEquipo: "celular", precioRefaccion: 850, precioManoObra: 400, activo: true }} />);
    expect(html).toContain("Celular");
    expect(html).toContain("Laptop");
    expect(html).toContain("Tablet");
    expect(html).not.toContain("undefined");
  });

  it("muestra rol con valor y etiqueta en el formulario de usuario", () => {
    const html = mostrar(<FormularioRecursoCrud recurso="usuarios" valores={{ nombre: "Ana", apellidos: "Prueba", usuario: "ana.prueba", correo: "ana@example.mx", telefono: "", rol: "recepcionista", contrasena: "demo1234" }} />);
    expect(html).toContain("Cliente");
    expect(html).toContain("Recepcionista");
    expect(html).toContain("Técnico");
    expect(html).toContain("Administrador");
    expect(html).not.toContain("undefined");
  });

  it("muestra especialidad con valor y etiqueta en el formulario de usuario técnico", () => {
    const html = mostrar(<FormularioRecursoCrud recurso="usuarios" valores={{ nombre: "Luis", apellidos: "Pérez Gómez", usuario: "luis.perez", correo: "luis@example.mx", telefono: "", rol: "tecnico", especialidad: "celulares", contrasena: "demo1234" }} />);
    expect(html).toContain("Celulares");
    expect(html).toContain("Laptops y tablets");
    expect(html).toContain("General");
    expect(html).not.toContain("undefined");
  });
});

describe("permisos y acciones presentadas", () => {
  it("deniega la página y oculta controles de escritura cuando faltan permisos", () => {
    const html = mostrar(<ProveedorDeCasosDeUso casosDeUso={casos}><PaginaCrud recurso="clientes" sesion={{ permisos: [] }} /></ProveedorDeCasosDeUso>);
    expect(html).toContain("Acceso denegado");
    expect(html).not.toContain("Crear cliente");
    const acciones = mostrar(<AccionesFilaCrud recurso="clientes" sesion={{ permisos: [] }} fila={{ id: 1 }} />);
    expect(acciones).not.toContain("Editar");
    expect(acciones).not.toContain("Eliminar");
  });

  it("muestra solo las acciones permitidas por la matriz oficial para cada rol y recurso", () => {
    const escenarios = [
      ["clientes", "tecnico", []],
      ["clientes", "recepcionista", ["Ver", "Editar"]],
      ["clientes", "administrador", ["Ver", "Editar", "Eliminar"]],
      ["equipos", "tecnico", ["Ver"]],
      ["equipos", "recepcionista", ["Ver", "Editar"]],
      ["equipos", "administrador", ["Ver", "Editar", "Eliminar"]],
      ["servicios", "tecnico", ["Ver"]],
      ["servicios", "administrador", ["Ver", "Editar", "Desactivar"]],
      ["usuarios", "recepcionista", []],
      ["usuarios", "administrador", ["Ver", "Editar", "Desactivar"]],
    ];
    for (const [recurso, rol, visibles] of escenarios) {
      const html = mostrar(<AccionesFilaCrud recurso={recurso} sesion={{ usuario: { id: 99, rol }, permisos: permisosDelRol(rol) }} fila={{ id: 5, activo: true }} />);
      for (const accion of ["Ver", "Editar", "Eliminar", "Desactivar"]) {
        if (visibles.includes(accion)) expect(html, `${rol} ${recurso}: ${accion}`).toContain(accion);
        else expect(html, `${rol} ${recurso}: ocultar ${accion}`).not.toContain(accion);
      }
    }
  });

  it("no ofrece eliminar servicios y solo muestra activación o desactivación", () => {
    const html = mostrar(<AccionesFilaCrud recurso="servicios" sesion={sesion} fila={{ id: 4, activo: true }} />);
    expect(html).toContain("Editar");
    expect(html).toContain("Desactivar");
    expect(html).not.toContain("Eliminar");
    const formulario = mostrar(<FormularioRecursoCrud recurso="servicios" valores={{ nombre: "Cambio de pantalla", tipoEquipo: "celular", precioRefaccion: 850, precioManoObra: 400, activo: true }} />);
    expect(formulario).toContain('role="switch"');
  });

  it("oculta desactivar al administrador en su propia fila y deja usuario fuera del formulario de edición", () => {
    const actual = sesion.usuario;
    const html = mostrar(<AccionesFilaCrud recurso="usuarios" sesion={sesion} fila={{ id: actual.id, activo: true }} />);
    expect(html).not.toContain("Desactivar");
    const formulario = mostrar(<FormularioRecursoCrud recurso="usuarios" modo="editar" valores={{ nombre: "Roberto", apellidos: "Hernández Ruiz", usuario: "roberto", correo: "roberto@tecnofix.mx", telefono: "4185550101", rol: "administrador", contrasena: "secreto" }} />);
    expect(prepararDatosCrud("usuarios", { nombre: "Roberto", usuario: "roberto", contrasena: "no-se-manda" }, "editar")).toEqual({ nombre: "Roberto" });
    expect(formulario).not.toContain("Nombre de usuario");
    expect(formulario).not.toContain("Contraseña inicial");
  });
});

describe("errores del servidor simulado", () => {
  it("mantiene errores 400 por campo para correo duplicado, serie repetida y monto inválido", async () => {
    const cliente = controles.datos().clientes.find((item) => item.correo);
    await verificarErrorEnCampo({
      peticion: casos.clientes.crearCliente({ nombreCompleto: "Cliente Repetido", telefono: "4185559999", correo: cliente.correo, direccion: "" }),
      recurso: "clientes",
      valores: { nombreCompleto: "Cliente Repetido", telefono: "4185559999", correo: cliente.correo, direccion: "" },
      campo: "correo",
    }).then((error) => expect(error.errores.correo).toBe("Ya existe un cliente con ese correo."));

    const equipo = controles.datos().equipos[0];
    await verificarErrorEnCampo({
      peticion: casos.equipos.crearEquipo({ cliente: equipo.clienteId, tipo: equipo.tipo, marca: "Marca válida", modelo: "Modelo de prueba", numeroSerie: equipo.numeroSerie, color: "" }),
      recurso: "equipos",
      valores: { cliente: String(equipo.clienteId), tipo: equipo.tipo, marca: "Marca válida", modelo: "Modelo de prueba", numeroSerie: equipo.numeroSerie, color: "" },
      campo: "numeroSerie",
    }).then((error) => expect(error.errores.numeroSerie).toBe("Este cliente ya tiene un equipo con ese número de serie."));

    await verificarErrorEnCampo({
      peticion: casos.catalogo.crearServicio({ nombre: "Servicio válido", tipoEquipo: "celular", precioRefaccion: 100000.01, precioManoObra: 0, activo: true }),
      recurso: "servicios",
      valores: { nombre: "Servicio válido", tipoEquipo: "celular", precioRefaccion: 100000.01, precioManoObra: 0, activo: true },
      campo: "precioRefaccion",
    });

    await verificarErrorEnCampo({
      peticion: casos.usuarios.crearUsuario({ nombre: "Usuario", apellidos: "Prueba", usuario: "usuario.prueba", correo: "correo-invalido", telefono: "", rol: "recepcionista", contrasena: "UsuarioPrueba123" }),
      recurso: "usuarios",
      valores: { nombre: "Usuario", apellidos: "Prueba", usuario: "usuario.prueba", correo: "correo-invalido", telefono: "", rol: "recepcionista", contrasena: "UsuarioPrueba123" },
      campo: "correo",
    });
  });

  it("permite la misma serie para otro cliente y devuelve el conflicto literal por cuenta activa", async () => {
    const base = controles.datos().equipos[0];
    const otroCliente = controles.datos().clientes.find((item) => item.id !== base.clienteId);
    const creado = await casos.equipos.crearEquipo({ cliente: otroCliente.id, tipo: base.tipo, marca: "Marca válida", modelo: "Modelo distinto", numeroSerie: base.numeroSerie, color: "" });
    expect(creado.numeroSerie).toBe(base.numeroSerie.toUpperCase());

    const nuevoCliente = await casos.clientes.crearCliente({ nombreCompleto: "Cliente Con Cuenta", telefono: "4185559911", correo: "cuenta.nueva@example.test", direccion: "" });
    await casos.usuarios.crearUsuario({ nombre: "Cliente", apellidos: "Con Cuenta", usuario: "cuenta.nueva", correo: "cuenta.nueva@example.test", telefono: "4185559912", rol: "cliente", cliente: nuevoCliente.id, contrasena: "CuentaNueva123" });
    await expect(casos.clientes.eliminarCliente(nuevoCliente.id)).rejects.toMatchObject({
      estadoHttp: 409,
      mensaje: "No se puede eliminar el cliente porque tiene una cuenta activa del portal. Desactiva primero su cuenta del portal.",
    });
  });

  it("el usuario no puede desactivarse a sí mismo y el actualizador elimina su nombre de usuario", async () => {
    await expect(casos.usuarios.desactivarUsuario(sesion.usuario.id)).rejects.toMatchObject({ estadoHttp: 409 });
    expect(prepararDatosCrud("usuarios", { nombre: "Roberto", usuario: "roberto", correo: "roberto@tecnofix.mx", contrasena: "secreto" }, "editar"))
      .toEqual({ nombre: "Roberto", correo: "roberto@tecnofix.mx" });
  });
});

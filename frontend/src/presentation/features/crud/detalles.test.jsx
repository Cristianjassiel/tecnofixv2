// Detalles C3 y C6, campos de los cuatro recursos y selectores de cliente con
// búsqueda (F6-12, F6-13, F6-15 y F6-16). Dueño: front-crud.

import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { crearComposicion } from "../../../composicion/index.js";
import { EstadoError, Paginacion, Tabla } from "../../components/ui/index.js";
import { FormularioEquipoCrud, FormularioRecursoCrud } from "./CrudModule.jsx";
import { buscar, montarComponente, montarPagina } from "./montaje.jsx";
import { ListaRelacionada, RelacionadosDeCliente, RelacionadosDeEquipo } from "./SeccionesDetalle.jsx";

vi.mock("react", async (importOriginal) => (await import("./hooksDePrueba.js")).conMontaje(await importOriginal()));

let casos;
let datos;
let sesion;

async function entrar(usuario) {
  await casos.sesion.iniciarSesion({ usuario, contrasena: "demo1234" });
  sesion = await casos.sesion.obtenerSesion();
}

beforeEach(async () => {
  const composicion = await crearComposicion({
    modo: "simulados",
    opcionesSimulados: { latenciaMs: 0, almacen: null, ahora: () => new Date("2026-12-12T12:00:00-06:00") },
  });
  casos = Object.fromEntries(Object.entries(composicion.casosDeUso).map(([nombre, modulo]) => [nombre, { ...modulo }]));
  datos = composicion.controlesSimulados.datos;
  await entrar("roberto");
});

afterEach(() => vi.restoreAllMocks());

async function abrirPagina(recurso) {
  const pagina = montarPagina(casos, { recurso, sesion });
  await pagina.asentar();
  return pagina;
}

/** Pares «etiqueta → texto» del detalle abierto. */
async function leerDetalle(recurso, id) {
  const pagina = await abrirPagina(recurso);
  await pagina.accion({ id }, "alVer");
  const html = pagina.html();
  const detalle = html.slice(html.indexOf(`Detalle de`));
  const pares = [...detalle.matchAll(/<dt class="text-sm text-texto-secundario">(.*?)<\/dt><dd class="break-words font-medium">(.*?)<\/dd>/g)];
  return { html, pagina, campos: Object.fromEntries(pares.map(([, titulo, valor]) => [titulo, valor.replace(/<[^>]+>/g, "")])) };
}

describe("F6-12: el detalle muestra textos, no claves ni objetos", () => {
  it("equipo: nombre del cliente y tipo con etiqueta", async () => {
    const { campos, html } = await leerDetalle("equipos", 1);
    const equipo = await casos.equipos.obtenerEquipo(1);
    expect(campos).toEqual({
      Cliente: equipo.cliente.nombreCompleto,
      "Tipo de equipo": { celular: "Celular", laptop: "Laptop", tablet: "Tablet" }[equipo.tipo],
      Marca: equipo.marca,
      Modelo: equipo.modelo,
      "Número de serie o IMEI": equipo.numeroSerie,
      Color: equipo.color || "—",
    });
    expect(html).toContain(`href="/clientes/${equipo.cliente.id}"`);
    expect(html).not.toContain("[object Object]");
  });

  it("cliente: teléfono, fecha y acceso al portal con formato; los vacíos salen como «—»", async () => {
    const { id } = await casos.clientes.crearCliente({ nombreCompleto: "Cliente Sin Correo", telefono: "4185559911", correo: "", direccion: "" });
    const { campos } = await leerDetalle("clientes", id);
    expect(campos).toEqual({
      "Nombre completo": "Cliente Sin Correo",
      Teléfono: "418 555 9911",
      "Correo electrónico": "—",
      Dirección: "—",
      Registrado: "12/12/2026",
      "Acceso al portal": "No",
    });
  });

  it("servicio: tipo con etiqueta, importes en pesos y estado una sola vez", async () => {
    const servicio = await casos.catalogo.crearServicio({ nombre: "Servicio de prueba", tipoEquipo: "laptop", precioRefaccion: 1250.5, precioManoObra: 0, activo: true });
    const { campos } = await leerDetalle("servicios", servicio.id);
    expect(campos).toEqual({
      "Nombre del servicio": "Servicio de prueba",
      "Tipo de equipo": "Laptop",
      "Precio de refacción": "$1,250.50",
      "Precio de mano de obra": "$0.00",
      Total: "$1,250.50",
      Estado: "Activo",
    });
  });

  it("usuario: rol y especialidad con etiqueta, y el nombre del cliente ligado", async () => {
    const tecnico = datos().usuarios.find((usuario) => usuario.especialidad === "laptops_tablets");
    const detalleTecnico = (await leerDetalle("usuarios", tecnico.id)).campos;
    expect(detalleTecnico).toMatchObject({ "Nombre de usuario": tecnico.usuario, Rol: "Técnico", Especialidad: "Laptops y tablets", Estado: "Activo" });
    expect(detalleTecnico).not.toHaveProperty("Cliente ligado");

    const cliente = datos().clientes.find((c) => c.usuarioId);
    const detalleCliente = (await leerDetalle("usuarios", cliente.usuarioId)).campos;
    expect(detalleCliente).toMatchObject({ Rol: "Cliente", "Cliente ligado": cliente.nombreCompleto });
    expect(detalleCliente).not.toHaveProperty("Especialidad");
  });

  it("las tablas no muestran objetos, claves ni celdas vacías", async () => {
    await casos.clientes.crearCliente({ nombreCompleto: "Aaa Sin Correo", telefono: "4185559911", correo: "", direccion: "" });
    for (const recurso of ["clientes", "equipos", "servicios", "usuarios"]) {
      const html = (await abrirPagina(recurso)).html();
      expect(html, recurso).not.toMatch(/\[object Object\]|>(celular|laptop|tablet|tecnico|administrador|true|false)<|undefined/);
      expect(html, recurso).not.toMatch(/<td[^>]*><\/td>/);
    }
    const clientes = (await abrirPagina("clientes")).html();
    expect(clientes).toContain("418 555 9911");
    const equipo = datos().equipos[0];
    expect((await abrirPagina("equipos")).html()).toContain(`href="/clientes/${equipo.clienteId}"`);
  });

  it("el técnico ve el nombre del cliente sin enlace, porque no tiene clientes:ver", async () => {
    await entrar("luis");
    const { html, campos } = await leerDetalle("equipos", 1);
    expect(campos.Cliente).toBe((await casos.equipos.obtenerEquipo(1)).cliente.nombreCompleto);
    expect(html).not.toContain('href="/clientes/');
  });
});

/** Monta la lista que entrega una sección, con su carga real. */
async function montarSeccion(seccion, titulo) {
  const hijos = [seccion].flatMap((nodo) => nodo?.props?.children ?? nodo).filter(Boolean);
  for (const hijo of hijos) {
    const lista = hijo.type === ListaRelacionada ? hijo : hijo.type(hijo.props);
    if (lista.props.titulo === titulo) {
      const montada = montarComponente(ListaRelacionada, lista.props);
      return { ...montada, carga: montada.pintar(), tabla: () => buscar(montada.pintar(), Tabla)?.props };
    }
  }
  return null;
}

describe("F6-13: equipos e historial de órdenes en los detalles", () => {
  const clienteConOrdenes = () => {
    const orden = datos().ordenes[0];
    return datos().equipos.find((equipo) => equipo.id === orden.equipoId).clienteId;
  };

  it("el detalle de cliente trae sus dos listas y el de equipo su historial", async () => {
    const cliente = (await leerDetalle("clientes", clienteConOrdenes())).pagina;
    const seccion = buscar(cliente.pintar(), RelacionadosDeCliente);
    expect(seccion.props.cliente.id).toBe(clienteConOrdenes());
    expect(cliente.html()).toContain("Equipos del cliente");
    expect(cliente.html()).toContain("Historial de órdenes");
    const equipo = (await leerDetalle("equipos", 1)).pagina;
    expect(buscar(equipo.pintar(), RelacionadosDeEquipo).props.equipo.id).toBe(1);
    expect(equipo.html()).toContain("Historial de órdenes");
    expect((await leerDetalle("servicios", 1)).html).not.toContain("Historial de órdenes");
  });

  it("C3: los equipos y las órdenes son los del cliente, con sus enlaces", async () => {
    const id = clienteConOrdenes();
    const seccion = RelacionadosDeCliente({ cliente: { id }, casos, sesion });
    const equipos = await montarSeccion(seccion, "Equipos del cliente");
    await equipos.asentar();
    const esperados = await casos.equipos.listarEquipos({ cliente: id, pagina: 1, porPagina: 5 });
    expect(esperados.total).toBeGreaterThan(0);
    expect(equipos.tabla().filas).toEqual(esperados.items);
    expect(equipos.html()).toContain(`href="/equipos/${esperados.items[0].id}"`);

    const historial = await montarSeccion(seccion, "Historial de órdenes");
    await historial.asentar();
    const ordenes = await casos.clientes.listarOrdenesDeCliente(id, { pagina: 1, porPagina: 5 });
    expect(ordenes.total).toBeGreaterThan(0);
    expect(historial.tabla().filas).toEqual(ordenes.items);
    expect(historial.html()).toContain(`href="/ordenes/${ordenes.items[0].folio}"`);
    expect(historial.html()).toContain(`#${ordenes.items[0].folio}`);
  });

  it("C6: el historial es el del equipo; sin ordenes:ver el folio no es enlace", async () => {
    const id = datos().ordenes[0].equipoId;
    const ordenes = await casos.equipos.listarOrdenesDeEquipo(id, { pagina: 1, porPagina: 5 });
    const seccion = await montarSeccion(RelacionadosDeEquipo({ equipo: { id }, casos, sesion }), "Historial de órdenes");
    await seccion.asentar();
    expect(seccion.tabla().filas).toEqual(ordenes.items);
    expect(seccion.html()).toContain(`href="/ordenes/${ordenes.items[0].folio}"`);

    const sinPermiso = { ...sesion, permisos: sesion.permisos.filter((permiso) => permiso !== "ordenes:ver") };
    const otra = await montarSeccion(RelacionadosDeEquipo({ equipo: { id }, casos, sesion: sinPermiso }), "Historial de órdenes");
    await otra.asentar();
    expect(otra.html()).toContain(`#${ordenes.items[0].folio}`);
    expect(otra.html()).not.toContain("/ordenes/");
  });

  it("muestra carga, vacío, error con reintento y páginas propias", async () => {
    const filas = Array.from({ length: 7 }, (_, i) => ({ id: i + 1, nombre: `Fila ${i + 1}` }));
    const pedir = vi.fn(async ({ pagina, porPagina }) => ({ items: filas.slice((pagina - 1) * porPagina, pagina * porPagina), total: 7, pagina, porPagina }));
    const props = { titulo: "Lista de prueba", pedir, columnas: [{ clave: "nombre", titulo: "Nombre" }], tituloVacio: "Nada aquí", mensajeVacio: "Mensaje vacío" };
    const lista = montarComponente(ListaRelacionada, props);
    expect(lista.html()).toContain("Cargando lista de prueba…");
    await lista.asentar();
    expect(lista.html()).toContain("Mostrando 1–5 de 7");
    buscar(lista.pintar(), Paginacion).props.alCambiar(2);
    await lista.asentar();
    expect(pedir).toHaveBeenLastCalledWith({ pagina: 2, porPagina: 5 });
    expect(lista.html()).toContain("Fila 7");

    const vacia = montarComponente(ListaRelacionada, { ...props, pedir: async () => ({ items: [], total: 0 }) });
    await vacia.asentar();
    expect(vacia.html()).toContain("Nada aquí");

    const falla = vi.fn().mockRejectedValueOnce(new Error("Fallo de prueba")).mockResolvedValue({ items: filas.slice(0, 1), total: 1 });
    const conError = montarComponente(ListaRelacionada, { ...props, pedir: falla });
    await conError.asentar();
    expect(conError.html()).toContain("Fallo de prueba");
    buscar(conError.pintar(), EstadoError).props.alReintentar();
    await conError.asentar();
    expect(conError.html()).toContain("Fila 1");
    expect(conError.html()).not.toContain("Fallo de prueba");
  });
});

describe("F6-15: selector de cliente con búsqueda en el servidor", () => {
  it.each(["equipos", "usuarios"])("%s: busca en el servidor y encuentra a un cliente fuera de los primeros 100", async (recurso) => {
    for (let i = 0; i < 100; i += 1) {
      await casos.clientes.crearCliente({ nombreCompleto: "Aaa Relleno", telefono: String(4180000000 + i), correo: "", direccion: "" });
    }
    const ultimo = await casos.clientes.crearCliente({ nombreCompleto: "Zzz Último Cliente", telefono: "4185559911", correo: "", direccion: "" });
    const pagina = await abrirPagina(recurso);
    await pagina.abrirCrear();
    if (recurso === "usuarios") pagina.escribir("rol", "cliente");
    const { buscarClientes } = pagina.formularioDeRecurso();
    const listar = vi.spyOn(casos.clientes, "listarClientes");
    expect(await buscarClientes("zzz")).toEqual([{ valor: ultimo.id, etiqueta: "Zzz Último Cliente", detalle: "418 555 9911" }]);
    expect(listar).toHaveBeenCalledWith({ q: "zzz", porPagina: 10 });

    pagina.elegirCliente({ valor: ultimo.id, etiqueta: "Zzz Último Cliente" });
    expect(pagina.valores().cliente).toBe(ultimo.id);
    const html = renderToStaticMarkup(<FormularioRecursoCrud {...pagina.formularioDeRecurso()} />);
    expect(html).toContain('role="combobox"');
    expect(html).toContain('value="Zzz Último Cliente"');
    expect(html).toContain(recurso === "equipos" ? "Busca por nombre o teléfono" : "Busca por nombre");
    pagina.elegirCliente(null);
    expect(pagina.valores().cliente).toBe("");
  });

  it("al editar muestra al cliente actual, en equipo y en usuario", async () => {
    const equipo = await casos.equipos.obtenerEquipo(1);
    const equipos = await abrirPagina("equipos");
    await equipos.accion({ id: 1 }, "alEditar");
    expect(equipos.formularioDeRecurso().clienteElegido).toMatchObject({ valor: equipo.cliente.id, etiqueta: equipo.cliente.nombreCompleto });

    const cliente = datos().clientes.find((c) => c.usuarioId);
    const usuarios = await abrirPagina("usuarios");
    await usuarios.accion({ id: cliente.usuarioId }, "alEditar");
    expect(usuarios.formularioDeRecurso().clienteElegido).toMatchObject({ valor: cliente.id, etiqueta: cliente.nombreCompleto });
    expect(usuarios.valores().cliente).toBe(cliente.id);

    // Al abrir un alta no queda el cliente del registro anterior.
    await usuarios.abrirCrear();
    expect(usuarios.formularioDeRecurso().clienteElegido).toBeNull();
  });

  it("si no se puede pedir el nombre del cliente ligado, conserva su id", async () => {
    const cliente = datos().clientes.find((c) => c.usuarioId);
    vi.spyOn(casos.clientes, "obtenerCliente").mockRejectedValue(new Error("Fallo de prueba"));
    const pagina = await abrirPagina("usuarios");
    await pagina.accion({ id: cliente.usuarioId }, "alEditar");
    expect(pagina.formularioDeRecurso().clienteElegido).toEqual({ valor: cliente.id, etiqueta: `Cliente número ${cliente.id}` });
    expect(pagina.valores().cliente).toBe(cliente.id);
  });

  it("sin «buscarClientes», como en F1, el cliente sigue siendo una lista", () => {
    const html = renderToStaticMarkup(<FormularioEquipoCrud valores={{ cliente: 41 }} clientes={[{ id: 41, nombreCompleto: "Rosa Elena Núñez" }]} />);
    expect(html).toContain('<option value="41" selected="">Rosa Elena Núñez');
    expect(html).not.toContain('role="combobox"');
  });
});

describe("F6-16: un solo <main>, el del layout", () => {
  it("la página no agrega otro en ningún estado", async () => {
    for (const recurso of ["clientes", "equipos", "servicios", "usuarios"]) {
      expect((await abrirPagina(recurso)).html()).not.toContain("<main");
    }
    for (const props of [{ recurso: "clientes", sesion: { permisos: [] } }, { recurso: "inexistente", sesion }]) {
      const pagina = montarPagina(casos, props);
      expect(renderToStaticMarkup(<MemoryRouter>{pagina.pintar()}</MemoryRouter>)).not.toContain("<main");
    }
  });
});

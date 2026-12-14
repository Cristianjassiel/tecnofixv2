// «Nuevo cliente» y «Nuevo equipo» desde F1 (documento del frontend 4.7, 6.4 y 6.5).
// Dueño: front-flujo-ordenes.
//
// Se prueba registrarAlta(), la misma función que llaman los dos modales al enviar,
// con los casos de uso sobre datos simulados, y lo que dibujan los modales. Sin
// navegador no se prueban los eventos: escribir, abrir, cerrar, el foco ni el
// bloqueo mientras se envía.

import { describe, expect, it, vi } from "vitest";

import { FORMULARIO_NUEVA_ORDEN } from "../../../../domain/rules/formularios.js";
import { validarFormulario, valoresIniciales } from "../../../../domain/rules/validar.js";
import {
  ALTAS,
  ModalNuevoCliente,
  ModalNuevoEquipo,
  clienteParaCrud,
  conClienteFijo,
  registrarAlta,
} from "../nueva/altasDesdeNuevaOrden.jsx";
import PaginaNuevaOrden, { opcionDeCliente, opcionesDeEquipo } from "../nueva/PaginaNuevaOrden.jsx";
import VistaTicket from "../ticket/VistaTicket.jsx";
import { HOY_DE_PRUEBA, crearEntorno, entrar, renderizar, textoDe } from "./ayudas.jsx";

const nada = () => {};

const CLIENTE = { nombreCompleto: "  Rosa Elena Núñez  ", telefono: "418 555 0199", correo: "", direccion: "" };
const EQUIPO = { tipo: "celular", marca: "Motorola", modelo: "Moto G54", numeroSerie: "zy54-alta-1", color: "" };

/** Entorno con ana (recepción) y un cliente nuevo ya elegido, como queda en F1. */
async function conClienteNuevo() {
  const entorno = crearEntorno();
  await entrar(entorno, "ana");
  const { registro } = await registrarAlta(ALTAS.cliente, entorno.casosDeUso, CLIENTE);
  return { casosDeUso: entorno.casosDeUso, registro, cliente: opcionDeCliente(registro) };
}

const listarEquiposDe = async (casosDeUso, cliente) =>
  (await casosDeUso.equipos.listarEquipos({ cliente: cliente.valor, porPagina: 100 })).items;

describe("F1 — orden con cliente y equipo nuevos (paso 1 del guion)", () => {
  it("crea el cliente y el equipo, los deja elegibles y registra la orden", async () => {
    const { casosDeUso, registro, cliente } = await conClienteNuevo();
    expect(registro).toMatchObject({ nombreCompleto: "Rosa Elena Núñez", telefono: "4185550199", correo: null });
    expect(cliente).toMatchObject({ valor: registro.id, etiqueta: "Rosa Elena Núñez" });

    const antes = await listarEquiposDe(casosDeUso, cliente);
    expect(antes).toEqual([]);
    const crearEquipo = vi.fn((datos) => casosDeUso.equipos.crearEquipo(datos));
    const alta = await registrarAlta(ALTAS.equipo, { equipos: { crearEquipo } }, conClienteFijo(EQUIPO, cliente));
    expect(alta).toMatchObject({ errores: {}, errorGeneral: null });
    const equipo = alta.registro;
    // EquipoEscrituraRequest.cliente es un entero en docs/api/openapi.yaml.
    expect(crearEquipo).toHaveBeenCalledExactlyOnceWith({ ...EQUIPO, cliente: registro.id, numeroSerie: "ZY54-ALTA-1" });
    expect(Number.isInteger(crearEquipo.mock.calls[0][0].cliente)).toBe(true);

    // El equipo está entre las opciones antes y después de recargar, una sola vez.
    const elegido = String(equipo.id);
    const despues = await listarEquiposDe(casosDeUso, cliente);
    for (const lista of [antes, despues]) {
      expect(opcionesDeEquipo(cliente, lista, equipo).map((opcion) => opcion.valor)).toEqual([elegido]);
    }

    const { valido, datos } = validarFormulario(
      FORMULARIO_NUEVA_ORDEN,
      {
        ...valoresIniciales(FORMULARIO_NUEVA_ORDEN),
        equipo: elegido,
        fallaReportada: "No carga y se calienta al conectarlo.",
        categoriaFalla: "carga",
        fechaEntregaEstimada: "2026-12-12",
      },
      { hoy: HOY_DE_PRUEBA },
    );
    expect(valido).toBe(true);
    const orden = await casosDeUso.ordenes.crearOrden(datos);
    expect(orden).toMatchObject({ estado: "recibido", cliente: { id: registro.id }, equipo: { id: equipo.id } });
    const ticket = textoDe(renderizar(<VistaTicket orden={orden} />));
    expect(ticket).toContain("Rosa Elena Núñez");
    expect(ticket).toContain("ZY54-ALTA-1");
  });

  it("el selector de equipo solo ofrece equipos del cliente elegido", () => {
    const equipo = (id, idCliente) => ({ id, marca: "Samsung", modelo: "A54", numeroSerie: `SERIE-${id}`, cliente: { id: idCliente } });
    const valores = (...argumentos) => opcionesDeEquipo(...argumentos).map((opcion) => opcion.valor);
    expect(valores(null, [equipo(1, 7)], equipo(2, 7))).toEqual([]);
    expect(valores({ valor: 7 }, [equipo(1, 7), equipo(3, 8)], null)).toEqual(["1"]);
    // El recién creado no se ofrece si después se elige a otro cliente.
    expect(valores({ valor: 8 }, [equipo(3, 8)], equipo(2, 7))).toEqual(["3"]);
  });
});

describe("F1 — validación de las altas", () => {
  it("con errores no se envía nada y cada campo trae su mensaje", async () => {
    const crearCliente = vi.fn();
    const crearEquipo = vi.fn();
    const casosDeUso = { clientes: { crearCliente }, equipos: { crearEquipo } };

    const cliente = await registrarAlta(ALTAS.cliente, casosDeUso, { nombreCompleto: "Al", telefono: "418", correo: "sin-arroba", direccion: "D".repeat(251) });
    expect(cliente.registro).toBeNull();
    expect(cliente.errorGeneral).toBeNull();
    expect(Object.keys(cliente.errores)).toEqual(["nombreCompleto", "telefono", "correo", "direccion"]);
    expect(cliente.errores.telefono).toBe("Escribe un teléfono de 10 dígitos.");

    const equipo = await registrarAlta(ALTAS.equipo, casosDeUso, conClienteFijo(valoresIniciales(ALTAS.equipo.formulario), null));
    expect(Object.keys(equipo.errores)).toEqual(["cliente", "tipo", "marca", "modelo", "numeroSerie"]);
    const serie = await registrarAlta(ALTAS.equipo, casosDeUso, conClienteFijo({ ...EQUIPO, numeroSerie: "con espacio" }, { valor: 1 }));
    expect(serie.errores).toEqual({ numeroSerie: "Usa solo letras, dígitos y guiones." });

    expect(crearCliente).not.toHaveBeenCalled();
    expect(crearEquipo).not.toHaveBeenCalled();
  });
});

describe("F1 — errores de la API en las altas", () => {
  it("serie repetida del mismo cliente: el 400 va al campo numeroSerie y no crea otro equipo", async () => {
    const { casosDeUso, cliente } = await conClienteNuevo();
    const valores = conClienteFijo(EQUIPO, cliente);
    await registrarAlta(ALTAS.equipo, casosDeUso, valores);
    const repetida = await registrarAlta(ALTAS.equipo, casosDeUso, valores);
    expect(repetida.registro).toBeNull();
    expect(repetida.errores).toEqual({ numeroSerie: "Este cliente ya tiene un equipo con ese número de serie." });
    expect(repetida.errorGeneral).toBeTruthy();
    expect(await listarEquiposDe(casosDeUso, cliente)).toHaveLength(1);
  });

  it("correo repetido: el 400 va al campo correo", async () => {
    const { casosDeUso } = await conClienteNuevo();
    const valores = { ...CLIENTE, correo: "rosa.nunez@example.com" };
    expect((await registrarAlta(ALTAS.cliente, casosDeUso, valores)).registro).toBeTruthy();
    const { errores } = await registrarAlta(ALTAS.cliente, casosDeUso, valores);
    expect(errores).toEqual({ correo: "Ya existe un cliente con ese correo." });
  });

  it("los demás errores van arriba del formulario, sin errores por campo", async () => {
    const entorno = crearEntorno();
    await entrar(entorno, "luis"); // El técnico no puede crear clientes: 403.
    const sinPermiso = await registrarAlta(ALTAS.cliente, entorno.casosDeUso, CLIENTE);
    expect(sinPermiso).toMatchObject({ registro: null, errores: {} });
    expect(sinPermiso.errorGeneral).toBeTruthy();

    const crearCliente = () => Promise.reject(new TypeError("fallo inesperado"));
    const inesperado = await registrarAlta(ALTAS.cliente, { clientes: { crearCliente } }, CLIENTE);
    expect(inesperado.errores).toEqual({});
    expect(inesperado.errorGeneral).not.toContain("fallo inesperado");
  });
});

describe("F1 — lo que dibujan las altas", () => {
  it("el modal de cliente trae los campos de 6.4; cerrado no dibuja ninguno", () => {
    const abierto = textoDe(renderizar(<ModalNuevoCliente abierto alGuardar={nada} alCerrar={nada} />));
    for (const texto of ["Nuevo cliente", "Nombre completo", "Teléfono", "Correo electrónico", "Dirección", "Guardar cliente"]) {
      expect(abierto).toContain(texto);
    }
    expect(renderizar(<ModalNuevoCliente abierto={false} alGuardar={nada} alCerrar={nada} />)).not.toContain("<form");
  });

  it("el modal de equipo trae los campos de 6.5 y al cliente elegido como única opción", () => {
    const cliente = opcionDeCliente({ id: 41, nombreCompleto: "Rosa Elena Núñez", telefono: "4185550199" });
    expect(clienteParaCrud(cliente)).toEqual({ id: 41, nombreCompleto: "Rosa Elena Núñez", telefono: cliente.detalle });
    const html = renderizar(<ModalNuevoEquipo abierto cliente={cliente} alGuardar={nada} alCerrar={nada} />);
    const texto = textoDe(html);
    for (const etiqueta of ["Nuevo equipo", "Se registra a nombre de Rosa Elena Núñez.", "Tipo de equipo", "Marca", "Modelo", "Número de serie o IMEI", "Color", "Guardar equipo"]) {
      expect(texto).toContain(etiqueta);
    }
    const selectorDeCliente = html.slice(html.indexOf("<select"), html.indexOf("</select>"));
    expect(selectorDeCliente).toMatch(/<option value="41" selected="">Rosa Elena Núñez/);
    expect(selectorDeCliente.match(/<option/g)).toHaveLength(2); // La vacía y la del cliente.
  });

  it("el cliente fijo manda sobre cualquier otro valor", () => {
    expect(conClienteFijo({ ...EQUIPO, cliente: "99" }, { valor: 41 }).cliente).toBe(41);
    expect(conClienteFijo({ ...EQUIPO, cliente: "" }, { valor: 41 }).cliente).toBe(41);
  });

  it("solo se ofrecen con los permisos clientes:crear y equipos:crear", () => {
    const pendiente = new Proxy({}, { get: () => new Proxy({}, { get: () => () => new Promise(nada) }) });
    const dibujar = (rol) => textoDe(renderizar(<PaginaNuevaOrden />, { casosDeUso: pendiente, ruta: "/ordenes/nueva", rol }));
    for (const rol of ["recepcionista", "administrador"]) {
      expect(dibujar(rol)).toContain("Nuevo cliente");
      expect(dibujar(rol)).toContain("Nuevo equipo");
    }
    expect(dibujar("tecnico")).not.toContain("Nuevo cliente");
    expect(dibujar("tecnico")).not.toContain("Nuevo equipo");
  });

  // Hoy FormularioEquipoCrud dibuja las tres opciones vacías (valor «undefined»),
  // así que en el navegador no se puede elegir el tipo. Lo corrige front-crud.
  it.todo("«Tipo de equipo» ofrece Celular, Laptop y Tablet en el modal de equipo");
});

// Las respuestas simuladas y las reglas de los formularios tienen la forma del
// contrato (components.schemas de docs/api/openapi.yaml): mismas claves, sin
// claves de más y con todas las obligatorias, también en los objetos anidados.

import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

import {
  FORMULARIO_CALIFICAR,
  FORMULARIO_CLIENTE,
  FORMULARIO_COBRO,
  FORMULARIO_COTIZAR,
  FORMULARIO_EDITAR_ORDEN,
  FORMULARIO_EQUIPO,
  FORMULARIO_EVIDENCIA,
  FORMULARIO_GARANTIA,
  FORMULARIO_INICIAR_SESION,
  FORMULARIO_NUEVA_CONTRASENA,
  FORMULARIO_NUEVA_ORDEN,
  FORMULARIO_RECHAZAR,
  FORMULARIO_RECUPERAR,
  FORMULARIO_SERVICIO,
  FORMULARIO_SIN_REPARACION,
  FORMULARIO_TERMINAR,
  FORMULARIO_USUARIO,
} from "../src/domain/rules/formularios.js";
import { ACCIONES_ORDEN, CATEGORIAS_FALLA, ESTADOS_ORDEN, ROLES, valoresDe } from "../src/domain/entidades/opciones.js";
import { CODIGOS_ERROR } from "../src/domain/entidades/errores.js";
import { crearEntorno, entrar } from "./ayudas.js";

// ---------------------------------------------------------------- Lector mínimo del YAML

/** Lee components.schemas: { Nombre: { propiedades: {nombre: {ref, arreglo}}, obligatorias: [], enum: [] } } */
function leerEsquemas(texto) {
  const lineas = texto.split(/\r?\n/);
  const inicio = lineas.indexOf("  schemas:");
  const esquemas = {};
  let actual = null;
  let seccion = null;
  let propiedad = null;
  for (const linea of lineas.slice(inicio + 1)) {
    if (/^\S/.test(linea) || /^  \S/.test(linea)) break;
    let m;
    if ((m = /^    (\w+):$/.exec(linea))) {
      actual = { propiedades: {}, obligatorias: [], enum: [] };
      esquemas[m[1]] = actual;
      seccion = null;
      continue;
    }
    if ((m = /^      (\w+):/.exec(linea))) {
      seccion = m[1];
      continue;
    }
    if (seccion === "properties" && (m = /^        (\w+):$/.exec(linea))) {
      propiedad = { ref: null, arreglo: false };
      actual.propiedades[m[1]] = propiedad;
      continue;
    }
    if (seccion === "properties" && propiedad && /^ {10,}/.test(linea)) {
      if (/^ {10}type: array/.test(linea)) propiedad.arreglo = true;
      const ref = /\$ref: '#\/components\/schemas\/(\w+)'/.exec(linea);
      if (ref && !propiedad.ref) propiedad.ref = ref[1];
      continue;
    }
    if (seccion === "required" && (m = /^      - (\w+)$/.exec(linea))) actual.obligatorias.push(m[1]);
    if (seccion === "enum" && (m = /^      - (\S+)$/.exec(linea))) actual.enum.push(m[1]);
  }
  return esquemas;
}

const ESQUEMAS = leerEsquemas(
  readFileSync(new URL("../../docs/api/openapi.yaml", import.meta.url), "utf8"),
);

/** Lista de diferencias entre un valor y su esquema (vacía si coincide). */
function diferencias(valor, nombre, ruta = nombre) {
  const esquema = ESQUEMAS[nombre];
  if (!esquema) return [`${ruta}: no existe el esquema ${nombre}`];
  if (esquema.enum.length > 0) {
    return valor === null || esquema.enum.includes(String(valor)) ? [] : [`${ruta}: ${valor} fuera de ${nombre}`];
  }
  if (valor === null || typeof valor !== "object") return [`${ruta}: se esperaba un objeto`];
  const errores = [];
  const claves = Object.keys(valor);
  for (const clave of claves) {
    if (!(clave in esquema.propiedades)) errores.push(`${ruta}.${clave}: no está en el contrato`);
  }
  for (const clave of esquema.obligatorias) {
    if (!claves.includes(clave)) errores.push(`${ruta}.${clave}: falta`);
  }
  for (const [clave, { ref, arreglo }] of Object.entries(esquema.propiedades)) {
    const contenido = valor[clave];
    if (!ref || contenido === null || contenido === undefined) continue;
    if (arreglo) {
      if (!Array.isArray(contenido)) errores.push(`${ruta}.${clave}: se esperaba una lista`);
      else contenido.forEach((elemento, i) => errores.push(...diferencias(elemento, ref, `${ruta}.${clave}[${i}]`)));
    } else {
      errores.push(...diferencias(contenido, ref, `${ruta}.${clave}`));
    }
  }
  return errores;
}

function esPagina(pagina, nombreDelElemento) {
  return [
    ...diferencias({ ...pagina, items: [] }, `Paginated${nombreDelElemento}List`),
    ...pagina.items.flatMap((item, i) => diferencias(item, nombreDelElemento, `${nombreDelElemento}[${i}]`)),
  ];
}

// ---------------------------------------------------------------- Pruebas

describe("lector del contrato", () => {
  it("encuentra los esquemas principales", () => {
    expect(Object.keys(ESQUEMAS.OrdenDetalle.propiedades)).toContain("accionesPermitidas");
    expect(ESQUEMAS.OrdenDetalle.propiedades.cotizacion.ref).toBe("Cotizacion");
    // Mismo orden que la tabla 9.2.
    expect(ESQUEMAS.AccionesPermitidasEnum.enum).toEqual([...ACCIONES_ORDEN]);
  });

  it("detecta claves de más, obligatorias que faltan y errores anidados", () => {
    const persona = { id: 1, nombre: "Luis Pérez Gómez" };
    expect(diferencias(persona, "Persona")).toEqual([]);
    expect(diferencias({ ...persona, rol: "tecnico" }, "Persona")).toEqual(["Persona.rol: no está en el contrato"]);
    expect(diferencias({ id: 1 }, "Persona")).toEqual(["Persona.nombre: falta"]);
    expect(diferencias({ fecha: "2026-12-09", valor: 1, extra: 0 }, "PuntoPorFecha")).toHaveLength(1);
    const resumen = { indicadores: [{ id: "x" }], series: { ordenesPorEstado: [] }, actividadReciente: [], actualizadoEn: "" };
    expect(diferencias(resumen, "Resumen")).toContain("Resumen.indicadores[0].etiqueta: falta");
  });

  it("las opciones del dominio coinciden con los enums del contrato", () => {
    expect([...valoresDe(ESTADOS_ORDEN)].sort()).toEqual([...ESQUEMAS.EstadoOrdenEnum.enum].sort());
    expect([...valoresDe(CATEGORIAS_FALLA)].sort()).toEqual([...ESQUEMAS.CategoriaFallaEnum.enum].sort());
    expect([...valoresDe(ROLES)].sort()).toEqual([...ESQUEMAS.RolEnum.enum].sort());
    const codigos = Object.keys(CODIGOS_ERROR).filter((c) => c !== "SIN_CONEXION");
    expect(codigos.sort()).toEqual([...ESQUEMAS.CodigoEnum.enum].sort());
  });
});

describe("los formularios mandan los campos del contrato", () => {
  it.each([
    [FORMULARIO_INICIAR_SESION, "CredencialesRequest"],
    [FORMULARIO_RECUPERAR, "RecuperarRequest"],
    [FORMULARIO_CLIENTE, "ClienteRequest"],
    [FORMULARIO_EQUIPO, "EquipoEscrituraRequest"],
    [FORMULARIO_SERVICIO, "ServicioRequest"],
    [FORMULARIO_USUARIO, "UsuarioCrearRequest"],
    [FORMULARIO_NUEVA_ORDEN, "OrdenCrearRequest"],
    [FORMULARIO_EDITAR_ORDEN, "PatchedOrdenEditarRequest"],
    [FORMULARIO_COTIZAR, "CotizarRequest"],
    [FORMULARIO_SIN_REPARACION, "SinReparacionRequest"],
    [FORMULARIO_TERMINAR, "TerminarRequest"],
    [FORMULARIO_COBRO, "CobroRequest"],
    [FORMULARIO_GARANTIA, "GarantiaRequest"],
    [FORMULARIO_EVIDENCIA, "EvidenciaSubirRequest"],
    [FORMULARIO_RECHAZAR, "ComentarioOpcionalRequest"],
    [FORMULARIO_CALIFICAR, "CalificarRequest"],
  ])("%#: %s", (formulario, esquema) => {
    const campos = formulario.campos.map((c) => c.campo).sort();
    expect(campos).toEqual(Object.keys(ESQUEMAS[esquema].propiedades).sort());
  });

  it("nueva contraseña: los campos de la pantalla más uid y token del enlace", () => {
    const campos = [...FORMULARIO_NUEVA_CONTRASENA.campos.map((c) => c.campo), "uid", "token"].sort();
    expect(campos).toEqual(Object.keys(ESQUEMAS.ConfirmarRecuperacionRequest.propiedades).sort());
  });
});

describe("las respuestas simuladas tienen la forma del contrato", () => {
  let c;
  let controles;
  beforeAll(async () => {
    ({ casosDeUso: c, controles } = crearEntorno());
  });

  it("sesión", async () => {
    const sesion = await entrar(c, "roberto");
    expect(diferencias(sesion, "Sesion")).toEqual([]);
    expect(diferencias(await c.sesion.obtenerSesion(), "Sesion")).toEqual([]);
  });

  it("clientes, equipos, catálogo, usuarios y técnicos", async () => {
    await entrar(c, "roberto");
    expect(esPagina(await c.clientes.listarClientes({ porPagina: 100 }), "Cliente")).toEqual([]);
    expect(esPagina(await c.equipos.listarEquipos({ porPagina: 100 }), "Equipo")).toEqual([]);
    expect(esPagina(await c.clientes.listarOrdenesDeCliente(1), "OrdenCorta")).toEqual([]);
    expect(esPagina(await c.equipos.listarOrdenesDeEquipo(1), "OrdenCorta")).toEqual([]);
    expect(esPagina(await c.catalogo.listarServicios({ porPagina: 100 }), "Servicio")).toEqual([]);
    for (const accesorio of await c.catalogo.listarAccesorios()) {
      expect(diferencias(accesorio, "Accesorio")).toEqual([]);
    }
    expect(esPagina(await c.usuarios.listarUsuarios({ porPagina: 100 }), "Usuario")).toEqual([]);
    expect(esPagina(await c.usuarios.listarTecnicos(), "Tecnico")).toEqual([]);
  });

  it("órdenes, historial, evidencias y bitácoras", async () => {
    await entrar(c, "roberto");
    const pagina = await c.ordenes.listarOrdenes({ porPagina: 100 });
    expect(esPagina(pagina, "OrdenCorta")).toEqual([]);
    for (const { folio } of pagina.items) {
      expect(diferencias(await c.ordenes.obtenerOrden(folio), "OrdenDetalle")).toEqual([]);
      expect(esPagina(await c.ordenes.listarHistorial(folio), "EventoHistorial")).toEqual([]);
    }
    const foto = new File([new Uint8Array(10)], "foto.png", { type: "image/png" });
    const evidencia = await c.ordenes.subirEvidencia(1002, { imagen: foto, momento: "recepcion" });
    expect(diferencias(evidencia, "Evidencia")).toEqual([]);
    expect(esPagina(await c.ordenes.listarEvidencias(1002), "Evidencia")).toEqual([]);
    expect(esPagina(await c.bitacoras.listarBitacora({ porPagina: 100 }), "EventoBitacora")).toEqual([]);
    expect(esPagina(await c.bitacoras.listarAuditoria({ porPagina: 100 }), "RegistroAuditoria")).toEqual([]);
  });

  it("dashboard de los tres roles del personal, reportes y salud", async () => {
    for (const usuario of ["roberto", "ana", "luis"]) {
      await entrar(c, usuario);
      for (const periodo of ["7d", "30d", "mes", "anio"]) {
        expect(diferencias(await c.dashboard.obtenerResumen({ periodo }), "Resumen")).toEqual([]);
      }
    }
    await entrar(c, "roberto");
    const periodo = { desde: "2026-09-01", hasta: "2026-12-09" };
    expect(diferencias(await c.reportes.obtenerReporte("ordenesPorTecnico", periodo), "ReporteOrdenesPorTecnico")).toEqual([]);
    expect(diferencias(await c.reportes.obtenerReporte("tiempoPromedio", periodo), "ReporteTiempoPromedio")).toEqual([]);
    expect(diferencias(await c.reportes.obtenerReporte("ingresos", periodo), "ReporteIngresos")).toEqual([]);
    expect(diferencias(await c.reportes.obtenerReporte("fallasFrecuentes", periodo), "ReporteFallasFrecuentes")).toEqual([]);
    expect(diferencias(await c.salud.consultarSalud(), "Salud")).toEqual([]);
  });

  it("los errores tienen la forma Error, ErrorValidacion y ErrorDemasiadasSolicitudes", async () => {
    await entrar(c, "roberto");
    const validacion = await c.clientes.crearCliente({}).catch((e) => e);
    expect(diferencias(validacion.aJson(), "ErrorValidacion")).toEqual([]);
    const noEncontrado = await c.ordenes.obtenerOrden(9999).catch((e) => e);
    expect(diferencias(noEncontrado.aJson(), "Error")).toEqual([]);
    controles.reiniciarDatos();
    for (let i = 0; i < 5; i += 1) await c.sesion.iniciarSesion({ usuario: "ana", contrasena: "mala" }).catch(() => {});
    const bloqueo = await c.sesion.iniciarSesion({ usuario: "ana", contrasena: "mala" }).catch((e) => e);
    expect(diferencias(bloqueo.aJson(), "ErrorDemasiadasSolicitudes")).toEqual([]);
  });
});

// Reglas de validación: mismos límites que la sección 6 del documento del frontend.

import { describe, expect, it } from "vitest";

import {
  FORMULARIO_CALIFICAR,
  FORMULARIO_CLIENTE,
  FORMULARIO_COTIZAR,
  FORMULARIO_EQUIPO,
  FORMULARIO_EVIDENCIA,
  FORMULARIO_INICIAR_SESION,
  FORMULARIO_NUEVA_CONTRASENA,
  FORMULARIO_NUEVA_ORDEN,
  FORMULARIO_PERIODO_REPORTES,
  FORMULARIO_SERVICIO,
  FORMULARIO_SIN_REPARACION,
  FORMULARIO_USUARIO,
  FORMULARIOS,
  MENSAJES_INICIAR_SESION,
} from "../src/domain/rules/formularios.js";
import { MAXIMO_BYTES_EVIDENCIA } from "../src/domain/rules/controles.js";
import { campoDe, validarFormulario, valoresIniciales } from "../src/domain/rules/validar.js";

const HOY = "2026-12-09";
const validar = (formulario, valores, opciones = {}) =>
  validarFormulario(formulario, valores, { hoy: HOY, ...opciones });
const archivo = (size, type) => ({ size, type, name: "foto" });

describe("tablas de la sección 6", () => {
  it("hay una regla por cada tabla 6.1 a 6.20", () => {
    expect(Object.keys(FORMULARIOS)).toEqual(
      Array.from({ length: 20 }, (_, indice) => `6.${indice + 1}`),
    );
  });

  it.each([
    [FORMULARIO_INICIAR_SESION, "usuario", 3, 150],
    [FORMULARIO_INICIAR_SESION, "contrasena", 1, 128],
    [FORMULARIO_CLIENTE, "nombreCompleto", 3, 120],
    [FORMULARIO_CLIENTE, "correo", 5, 254],
    [FORMULARIO_CLIENTE, "direccion", undefined, 250],
    [FORMULARIO_EQUIPO, "marca", 2, 50],
    [FORMULARIO_EQUIPO, "modelo", 1, 80],
    [FORMULARIO_EQUIPO, "numeroSerie", 4, 60],
    [FORMULARIO_EQUIPO, "color", undefined, 30],
    [FORMULARIO_SERVICIO, "nombre", 3, 120],
    [FORMULARIO_USUARIO, "nombre", 2, 60],
    [FORMULARIO_USUARIO, "apellidos", 2, 80],
    [FORMULARIO_USUARIO, "usuario", 3, 30],
    [FORMULARIO_USUARIO, "contrasena", 8, 128],
    [FORMULARIO_NUEVA_ORDEN, "fallaReportada", 10, 500],
    [FORMULARIO_NUEVA_ORDEN, "otrosAccesorios", undefined, 200],
    [FORMULARIO_COTIZAR, "diagnosticoTecnico", 10, 1000],
    [FORMULARIO_SIN_REPARACION, "comentario", 10, 500],
  ])("%#: límites de %s.%s", (formulario, campo, minimo, maximo) => {
    const definicion = campoDe(formulario, campo);
    expect(definicion.minimo).toBe(minimo);
    expect(definicion.maximo).toBe(maximo);
  });

  it("montos de 0 a 100,000 con 2 decimales", () => {
    for (const campo of ["costoRefaccion", "costoManoObra", "cargoDiagnostico"]) {
      const definicion = campoDe(FORMULARIO_COTIZAR, campo);
      expect([definicion.minimo, definicion.maximo, definicion.decimales]).toEqual([0, 100000, 2]);
    }
    const base = { diagnosticoTecnico: "Puerto de carga dañado.", costoRefaccion: "850.00", costoManoObra: 400, cargoDiagnostico: 150 };
    expect(validar(FORMULARIO_COTIZAR, base).datos).toMatchObject({ costoRefaccion: 850, servicio: null });
    expect(validar(FORMULARIO_COTIZAR, { ...base, costoRefaccion: "1.234" }).errores.costoRefaccion).toBeTruthy();
    expect(validar(FORMULARIO_COTIZAR, { ...base, costoManoObra: 100000.01 }).errores.costoManoObra).toBeTruthy();
    expect(validar(FORMULARIO_COTIZAR, { ...base, cargoDiagnostico: -1 }).errores.cargoDiagnostico).toBeTruthy();
  });
});

describe("normalización y vacíos del contrato", () => {
  it("el usuario de acceso se recorta y pasa a minúsculas", () => {
    expect(validar(FORMULARIO_INICIAR_SESION, { usuario: "  Ana ", contrasena: "x" }).datos.usuario).toBe("ana");
  });

  it("el correo vacío del cliente viaja como null y la dirección como texto vacío", () => {
    const { valido, datos } = validar(FORMULARIO_CLIENTE, {
      nombreCompleto: "María López",
      telefono: "418 555 2000",
      correo: "",
      direccion: "",
    });
    expect(valido).toBe(true);
    expect(datos).toEqual({ nombreCompleto: "María López", telefono: "4185552000", correo: null, direccion: "" });
  });

  it("el teléfono son 10 dígitos", () => {
    expect(validar(FORMULARIO_CLIENTE, { nombreCompleto: "Ana", telefono: "41855" }).errores.telefono).toBeTruthy();
  });

  it("el número de serie se pasa a mayúsculas y solo admite letras, dígitos y guiones", () => {
    const base = { cliente: 1, tipo: "celular", marca: "Samsung", modelo: "A54" };
    expect(validar(FORMULARIO_EQUIPO, { ...base, numeroSerie: "r58t-1" }).datos.numeroSerie).toBe("R58T-1");
    expect(validar(FORMULARIO_EQUIPO, { ...base, numeroSerie: "R58 T" }).errores.numeroSerie).toBeTruthy();
  });
});

describe("reglas cruzadas", () => {
  it("las contraseñas deben coincidir y no ser solo números", () => {
    expect(
      validar(FORMULARIO_NUEVA_CONTRASENA, { contrasena: "Taller2026", confirmarContrasena: "Taller2027" }).errores,
    ).toEqual({ confirmarContrasena: "Las contraseñas no coinciden." });
    expect(
      validar(FORMULARIO_NUEVA_CONTRASENA, { contrasena: "12345678", confirmarContrasena: "12345678" }).errores.contrasena,
    ).toBeTruthy();
  });

  it("la especialidad es obligatoria solo para técnicos; especialidad y cliente viajan null si no aplican", () => {
    const base = {
      nombre: "Pedro",
      apellidos: "Ruiz",
      usuario: "pedro",
      correo: "pedro@tecnofix.mx",
      contrasena: "Taller2026",
    };
    expect(validar(FORMULARIO_USUARIO, { ...base, rol: "tecnico" }).errores.especialidad).toBeTruthy();
    const recepcion = validar(FORMULARIO_USUARIO, { ...base, rol: "recepcionista", especialidad: "celulares", cliente: 3 });
    expect(recepcion.valido).toBe(true);
    expect(recepcion.datos).toMatchObject({ especialidad: null, cliente: null, telefono: "" });
  });

  it("al editar un usuario no existen usuario ni contraseña", () => {
    const { datos } = validar(
      FORMULARIO_USUARIO,
      { nombre: "Ana", apellidos: "Ramírez", correo: "ana@tecnofix.mx", rol: "recepcionista", usuario: "otro", contrasena: "x" },
      { modo: "editar" },
    );
    expect(datos).not.toHaveProperty("usuario");
    expect(datos).not.toHaveProperty("contrasena");
  });

  it("la fecha estimada no puede ser anterior a hoy", () => {
    const base = { equipo: 1, fallaReportada: "No carga para nada.", categoriaFalla: "carga", prioridad: "normal" };
    expect(validar(FORMULARIO_NUEVA_ORDEN, { ...base, fechaEntregaEstimada: "2026-12-08" }).errores.fechaEntregaEstimada).toBeTruthy();
    const { datos } = validar(FORMULARIO_NUEVA_ORDEN, { ...base, fechaEntregaEstimada: HOY });
    expect(datos).toMatchObject({ tecnico: null, accesorios: [], otrosAccesorios: "" });
  });

  it("periodo de reportes: por defecto el mes en curso; hasta ≥ desde; máximo 366 días", () => {
    expect(valoresIniciales(FORMULARIO_PERIODO_REPORTES, { hoy: HOY })).toEqual({ desde: "2026-12-01", hasta: HOY });
    expect(validar(FORMULARIO_PERIODO_REPORTES, { desde: "2026-12-05", hasta: "2026-12-01" }).errores.hasta).toBeTruthy();
    expect(validar(FORMULARIO_PERIODO_REPORTES, { desde: "2025-12-08", hasta: HOY }).errores.hasta).toBeTruthy();
    expect(validar(FORMULARIO_PERIODO_REPORTES, { desde: "2025-12-09", hasta: HOY }).valido).toBe(true);
  });

  it("calificación: entero de 1 a 5", () => {
    expect(validar(FORMULARIO_CALIFICAR, { puntuacion: 5 }).datos).toEqual({ puntuacion: 5, comentario: "" });
    expect(validar(FORMULARIO_CALIFICAR, { puntuacion: 6 }).valido).toBe(false);
    expect(validar(FORMULARIO_CALIFICAR, { puntuacion: 4.5 }).valido).toBe(false);
  });

  it("el bloqueo muestra los minutos que faltan", () => {
    expect(MENSAJES_INICIAR_SESION.bloqueo(900)).toBe("Demasiados intentos. Intenta de nuevo en 15 min.");
    expect(MENSAJES_INICIAR_SESION.bloqueo(61)).toContain("2 min");
  });
});

describe("control de archivo (6.16)", () => {
  it("máximo 5 MB = 5 242 880 bytes, solo JPEG y PNG (decisión A4)", () => {
    expect(MAXIMO_BYTES_EVIDENCIA).toBe(5_242_880);
    const definicion = campoDe(FORMULARIO_EVIDENCIA, "imagen");
    expect(definicion.maximo).toBe(5_242_880);
    expect(definicion.formatos).toEqual(["image/jpeg", "image/png"]);
    expect(definicion.accept).toBe("image/jpeg,image/png");
  });

  it("acepta el límite exacto y rechaza un byte más o otro formato", () => {
    const validarFoto = (imagen) => validar(FORMULARIO_EVIDENCIA, { imagen, momento: "recepcion" });
    expect(validarFoto(archivo(5_242_880, "image/png")).valido).toBe(true);
    expect(validarFoto(archivo(5_242_881, "image/jpeg")).errores.imagen).toContain("5 MB");
    expect(validarFoto(archivo(1000, "image/gif")).errores.imagen).toBeTruthy();
    expect(validarFoto(null).errores.imagen).toBeTruthy();
  });
});

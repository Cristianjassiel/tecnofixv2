// Las acciones permitidas de los datos simulados son exactamente las de la API,
// para las 13 cuentas de demostración, los 8 estados y las 44 órdenes de la semilla.
//
// La tabla esperada NO usa el código de los datos simulados: es una
// transcripción literal de backend/apps/ordenes/flujo.py (en main), con la
// decisión del 11 de diciembre (técnico 1.4.6, tabla 9.1; frontend 1.3.1, 11):
// - TRANSICIONES (líneas 24-33), ACCION_DE_TRANSICION (36-45), ORDEN_DE_ACCIONES
//   (52-65) y CONDICION_DE_TRANSICION (72-79).
// - es_tecnico_asignado, es_dueno y cumple_condicion (89-108).
// - puede_editar, puede_calificar, puede_registrar_garantia,
//   puede_subir_evidencia y acciones_permitidas (198-249).
// - La visibilidad, de ordenes_visibles (backend/apps/ordenes/selectors.py,
//   14-28): lo que no se ve responde 404 y no tiene acciones.
// - en_garantia y esta_cerrada, de backend/apps/ordenes/models.py (285-299).
// - puede(), con la matriz de docs/backend/permisos.md (permisos.test.js prueba
//   que la del frontend es idéntica) y la regla de «activo».

import { describe, expect, it } from "vitest";

import { CODIGOS_ERROR } from "../src/domain/entidades/errores.js";
import { puede as puedeRol } from "../src/domain/auth/permisos.js";
import { fechaEnMexico, sumarDias } from "../src/domain/rules/fechas.js";
import { crearServidorSimulado } from "../src/infrastructure/simulados/servidor/index.js";
import { crearReloj } from "./ayudas.js";

// --- Transcripción de flujo.py --------------------------------------------
const TRANSICIONES = {
  "recibido→diagnostico": "ordenes:diagnosticar",
  "diagnostico→revision": "ordenes:cotizar",
  "revision→arreglando": "ordenes:aprobar",
  "revision→rechazado": "ordenes:aprobar",
  "arreglando→terminado": "ordenes:terminar",
  "terminado→entregado": "ordenes:entregar",
  "diagnostico→rechazado": "ordenes:diagnosticar",
  "rechazado→devuelto": "ordenes:devolver",
};
const ACCION_DE_TRANSICION = {
  "recibido→diagnostico": "iniciarDiagnostico",
  "diagnostico→revision": "cotizar",
  "revision→arreglando": "aprobar",
  "revision→rechazado": "rechazar",
  "arreglando→terminado": "terminar",
  "terminado→entregado": "entregar",
  "diagnostico→rechazado": "marcarSinReparacion",
  "rechazado→devuelto": "devolver",
};
const ORDEN_DE_ACCIONES = [
  "editar",
  "iniciarDiagnostico",
  "cotizar",
  "aprobar",
  "rechazar",
  "terminar",
  "entregar",
  "marcarSinReparacion",
  "devolver",
  "calificar",
  "registrarGarantia",
  "subirEvidencia",
];
const CONDICION_DE_TRANSICION = {
  "recibido→diagnostico": "tecnico_asignado_o_administrador",
  "diagnostico→revision": "tecnico_asignado",
  "revision→arreglando": "dueno",
  "revision→rechazado": "dueno",
  "arreglando→terminado": "tecnico_asignado",
  "diagnostico→rechazado": "tecnico_asignado",
};

function crearOraculo(datos, hoy) {
  const puede = (usuario, permiso) => usuario.activo && puedeRol(usuario.rol, permiso);
  const clienteDe = (orden) => {
    const equipo = datos.equipos.find((e) => e.id === orden.equipoId);
    return datos.clientes.find((c) => c.id === equipo.clienteId);
  };
  const esTecnicoAsignado = (orden, usuario) => orden.tecnicoId !== null && orden.tecnicoId === usuario.id;
  const esDueno = (orden, usuario) => clienteDe(orden).usuarioId === usuario.id;
  const cumpleCondicion = (orden, usuario, transicion) => {
    const condicion = CONDICION_DE_TRANSICION[transicion];
    if (condicion === "tecnico_asignado") return esTecnicoAsignado(orden, usuario);
    if (condicion === "tecnico_asignado_o_administrador") {
      return esTecnicoAsignado(orden, usuario) || usuario.rol === "administrador";
    }
    if (condicion === "dueno") return esDueno(orden, usuario);
    return true;
  };
  const estaCerrada = (orden) => orden.estado === "entregado" || orden.estado === "devuelto";
  const enGarantia = (orden) =>
    orden.estado === "entregado" &&
    orden.fechaEntrega !== null &&
    hoy <= sumarDias(fechaEnMexico(new Date(orden.fechaEntrega)), orden.garantiaDias);

  /** ordenes_visibles de selectors.py. */
  const esVisible = (orden, usuario) => {
    if (usuario.rol === "cliente") return esDueno(orden, usuario);
    if (usuario.rol === "tecnico") return orden.tecnicoId === usuario.id;
    return usuario.rol === "recepcionista" || usuario.rol === "administrador";
  };

  /** acciones_permitidas de flujo.py. */
  const accionesPermitidas = (orden, usuario) => {
    const acciones = new Set();
    if (puede(usuario, "ordenes:editar") && !estaCerrada(orden)) acciones.add("editar");
    for (const [transicion, permiso] of Object.entries(TRANSICIONES)) {
      if (transicion.split("→")[0] !== orden.estado) continue;
      if (puede(usuario, permiso) && cumpleCondicion(orden, usuario, transicion)) {
        acciones.add(ACCION_DE_TRANSICION[transicion]);
      }
    }
    if (
      puede(usuario, "ordenes:calificar") &&
      esDueno(orden, usuario) &&
      estaCerrada(orden) &&
      !orden.calificacion
    ) {
      acciones.add("calificar");
    }
    if (puede(usuario, "ordenes:garantia") && enGarantia(orden)) acciones.add("registrarGarantia");
    if (puede(usuario, "evidencias:subir")) acciones.add("subirEvidencia");
    return ORDEN_DE_ACCIONES.filter((accion) => acciones.has(accion));
  };

  return { esVisible, accionesPermitidas };
}

// --- Prueba -------------------------------------------------------------------
describe("acciones permitidas por rol y por estado (flujo.py)", () => {
  const reloj = crearReloj();
  const servidor = crearServidorSimulado({ almacen: null, ahora: reloj, mostrarEnlaces: false });
  const { datos } = servidor.estado;
  const oraculo = crearOraculo(datos, fechaEnMexico(reloj()));

  /** Lo que responde GET /api/ordenes/{folio}/ simulado para la cuenta. */
  function respuesta(usuario, folio) {
    servidor.estado.sesion = { usuarioId: usuario.id, expiraEn: Number.MAX_SAFE_INTEGER };
    try {
      return { acciones: servidor.ordenes.obtener(folio).accionesPermitidas };
    } catch (error) {
      return { codigo: error.codigo };
    }
  }

  it("la semilla cubre las 13 cuentas, los 4 roles y los 8 estados", () => {
    expect(datos.usuarios).toHaveLength(13);
    expect(new Set(datos.usuarios.map((u) => u.rol)).size).toBe(4);
    expect(new Set(datos.ordenes.map((o) => o.estado))).toEqual(
      new Set(["recibido", "diagnostico", "revision", "arreglando", "terminado", "entregado", "rechazado", "devuelto"]),
    );
  });

  it("13 cuentas × 44 órdenes: mismas acciones que acciones_permitidas, y 404 lo que no se ve", () => {
    const diferencias = [];
    let comparadas = 0;
    for (const usuario of datos.usuarios) {
      for (const orden of datos.ordenes) {
        const obtenido = respuesta(usuario, orden.folio);
        const esperado = oraculo.esVisible(orden, usuario)
          ? { acciones: oraculo.accionesPermitidas(orden, usuario) }
          : { codigo: CODIGOS_ERROR.NO_ENCONTRADO };
        comparadas += 1;
        if (JSON.stringify(obtenido) !== JSON.stringify(esperado)) {
          diferencias.push({ usuario: usuario.usuario, folio: orden.folio, estado: orden.estado, obtenido, esperado });
        }
      }
    }
    expect(comparadas).toBe(13 * 44);
    expect(diferencias).toEqual([]);
  });

  it("tabla por rol y estado: técnico asignado, administrador sin asignar y cliente dueño", () => {
    // Una fila por (cuenta representativa, estado), con la primera orden de ese
    // estado que la cuenta ve. Es la tabla que el orquestador puede leer.
    const cuentas = { roberto: "administrador", ana: "recepcionista", luis: "tecnico", maria: "cliente" };
    const ESPERADA = {
      administrador: {
        recibido: ["editar", "iniciarDiagnostico", "subirEvidencia"],
        diagnostico: ["editar", "subirEvidencia"],
        revision: ["editar", "subirEvidencia"],
        arreglando: ["editar", "subirEvidencia"],
        terminado: ["editar", "entregar", "subirEvidencia"],
        rechazado: ["editar", "devolver", "subirEvidencia"],
      },
      recepcionista: {
        recibido: ["editar", "subirEvidencia"],
        diagnostico: ["editar", "subirEvidencia"],
        revision: ["editar", "subirEvidencia"],
        arreglando: ["editar", "subirEvidencia"],
        terminado: ["editar", "entregar", "subirEvidencia"],
        rechazado: ["editar", "devolver", "subirEvidencia"],
      },
      tecnico: {
        recibido: ["iniciarDiagnostico", "subirEvidencia"],
        diagnostico: ["cotizar", "marcarSinReparacion", "subirEvidencia"],
        revision: ["subirEvidencia"],
        arreglando: ["terminar", "subirEvidencia"],
        terminado: ["subirEvidencia"],
        devuelto: ["subirEvidencia"],
      },
      cliente: { revision: ["aprobar", "rechazar"] },
    };
    for (const [nombre, rol] of Object.entries(cuentas)) {
      const usuario = datos.usuarios.find((u) => u.usuario === nombre);
      for (const [estado, acciones] of Object.entries(ESPERADA[rol])) {
        const orden = datos.ordenes.find((o) => o.estado === estado && oraculo.esVisible(o, usuario));
        expect(orden, `${nombre} · ${estado}`).toBeDefined();
        expect(oraculo.accionesPermitidas(orden, usuario), `${nombre} · ${estado} (flujo.py)`).toEqual(acciones);
        expect(respuesta(usuario, orden.folio).acciones, `${nombre} · ${estado} (simulado)`).toEqual(acciones);
      }
    }
  });

  it("técnico asignado frente a no asignado, y cliente dueño frente a ajeno", () => {
    const luis = datos.usuarios.find((u) => u.usuario === "luis");
    const jorge = datos.usuarios.find((u) => u.usuario === "jorge");
    const maria = datos.usuarios.find((u) => u.usuario === "maria");
    const joseluis = datos.usuarios.find((u) => u.usuario === "joseluis");
    // 1011 en diagnóstico es de Luis: él cotiza; Jorge ni la ve (404).
    expect(respuesta(luis, 1011).acciones).toEqual(["cotizar", "marcarSinReparacion", "subirEvidencia"]);
    expect(respuesta(jorge, 1011)).toEqual({ codigo: CODIGOS_ERROR.NO_ENCONTRADO });
    // El administrador la ve sin estar asignado y no cotiza: 403 si lo intenta.
    const roberto = datos.usuarios.find((u) => u.usuario === "roberto");
    expect(respuesta(roberto, 1011).acciones).toEqual(["editar", "subirEvidencia"]);
    // 1001 en revisión es de María: ella aprueba o rechaza; José Luis ni la ve.
    expect(respuesta(maria, 1001).acciones).toEqual(["aprobar", "rechazar"]);
    expect(respuesta(joseluis, 1001)).toEqual({ codigo: CODIGOS_ERROR.NO_ENCONTRADO });
    // Cliente dueño de una orden cerrada sin calificar (1005): califica.
    expect(respuesta(maria, 1005).acciones).toEqual(["calificar"]);
    expect(respuesta(maria, 1027).acciones).toEqual([]); // ya calificada
  });
});

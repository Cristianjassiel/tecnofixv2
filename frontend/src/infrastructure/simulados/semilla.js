// Semilla de los datos simulados. Dueño: front-arquitecto.
//
// Copia uno a uno de backend/apps/core/management/commands/seed_demo.py y de
// las fábricas de backend/apps/ordenes/tests/fabricas.py (decisión A2): las
// mismas 13 cuentas (contraseña demo1234), 26 clientes, 36 equipos, 17
// servicios, 5 accesorios, 44 órdenes con folios 1001 a 1044 (los casos del
// guion son 1001 a 1006) y 17 eventos de la bitácora de seguridad. Las fechas
// son relativas al momento de la carga, como en el backend.
//
// Si seed_demo cambia, esta semilla se actualiza igual. pruebas/semilla.test.js
// comprueba los volúmenes y los casos del guion.

import { aIsoMexico, fechaEnMexico, sumarDias } from "../../domain/rules/fechas.js";

export const CONTRASENA_DEMO = "demo1234";
export const FOLIO_INICIAL = 1001;

const DIA = 86_400_000;
const HORA = 3_600_000;

// ---------------------------------------------------------------- Cuentas

// usuario, nombre, apellidos, rol, especialidad, teléfono
const PERSONAL = [
  ["roberto", "Roberto", "Hernández Ruiz", "administrador", null, "4185550101"],
  ["ana", "Ana", "Ramírez Soto", "recepcionista", null, "4185550102"],
  ["luis", "Luis", "Pérez Gómez", "tecnico", "celulares", "4185550103"],
  ["jorge", "Jorge", "Martínez Ortiz", "tecnico", "laptops_tablets", "4185550104"],
];

// usuario del portal (o null), nombre, apellidos, ¿con correo?
const CLIENTES = [
  ["maria", "María", "López Hernández", true],
  ["joseluis", "José Luis", "García Torres", true],
  ["anakaren", "Ana Karen", "Sánchez Morales", true],
  ["carlos.mendoza", "Carlos", "Mendoza Ríos", true],
  ["fernanda.ruiz", "Fernanda", "Ruiz Delgado", true],
  ["miguel.ortega", "Miguel Ángel", "Ortega Luna", true],
  ["guadalupe.vega", "Guadalupe", "Vega Navarro", true],
  ["ricardo.campos", "Ricardo", "Campos Aguilar", true],
  ["veronica.salas", "Verónica", "Salas Rangel", true],
  [null, "Juan Carlos", "Ibarra Mora", true],
  [null, "Laura Patricia", "Guerrero Solís", false],
  [null, "Francisco Javier", "Medina Cruz", true],
  [null, "Sofía Alejandra", "Cervantes Ríos", false],
  [null, "Alejandro", "Moreno Paredes", false],
  [null, "Diana", "Estrada Villalobos", true],
  [null, "Raúl", "Jiménez Lara", false],
  [null, "Patricia", "Domínguez Rocha", true],
  [null, "Eduardo", "Herrera Castillo", false],
  [null, "Mónica", "Velázquez Ponce", true],
  [null, "Arturo", "Navarro Fuentes", false],
  [null, "Claudia", "Ramos Ávila", true],
  [null, "Héctor", "Luna Barrera", false],
  [null, "Gabriela", "Cortés Zamora", true],
  [null, "Jesús", "Rangel Becerra", false],
  [null, "Leticia", "Mejía Robles", false],
  [null, "Óscar", "Pineda Salazar", true],
];

const CALLES = [
  "Calle Hidalgo",
  "Calle Puebla",
  "Calle Guanajuato",
  "Calle Jalisco",
  "Calle Zacatecas",
  "Calle Michoacán",
  "Calle Chihuahua",
  "Calle Tabasco",
];
const COLONIAS = ["Centro", "San Cristóbal", "Los Reyes", "Infonavit", "El Llanito"];

// ---------------------------------------------------------------- Catálogo

const ACCESORIOS_BASE = ["Cargador", "Funda", "Memoria SD", "Chip SIM", "Lápiz óptico"];

// nombre, tipo de equipo, refacción, mano de obra, categoría que atiende, activo
const SERVICIOS = [
  ["Cambio de pantalla", "celular", 850, 400, "pantalla", true],
  ["Cambio de batería", "celular", 450, 250, "bateria", true],
  ["Reparación de puerto de carga", "celular", 300, 350, "carga", true],
  ["Reinstalación de software", "celular", 0, 350, "software", true],
  ["Cambio de cámara trasera", "celular", 700, 300, "camara", true],
  ["Cambio de bocina", "celular", 250, 300, "audio", true],
  ["Limpieza por humedad", "celular", 0, 500, "humedad", true],
  ["Cambio de teclado", "laptop", 900, 400, "teclado", true],
  ["Cambio de pantalla de laptop", "laptop", 2200, 600, "pantalla", true],
  ["Formateo e instalación de sistema", "laptop", 0, 450, "software", true],
  ["Cambio de batería de laptop", "laptop", 1300, 350, "bateria", true],
  ["Reparación de centro de carga", "laptop", 400, 500, "carga", true],
  ["Limpieza de ventilador y pasta térmica", "laptop", 150, 350, "otro", true],
  ["Cambio de pantalla de tablet", "tablet", 1600, 500, "pantalla", true],
  ["Cambio de batería de tablet", "tablet", 800, 350, "bateria", true],
  ["Reparación de puerto de carga de tablet", "tablet", 350, 350, "carga", true],
  ["Actualización de software de tablet", "tablet", 0, 300, "software", false],
];

// ---------------------------------------------------------------- Equipos

// tipo, marca, modelo, color, prefijo de serie
const EQUIPOS = [
  ["celular", "Samsung", "Galaxy A54", "Negro", "R58T"],
  ["celular", "Samsung", "Galaxy A14", "Azul", "R58N"],
  ["celular", "Apple", "iPhone 12", "Blanco", "F2LX"],
  ["celular", "Apple", "iPhone 13", "Medianoche", "F4KQ"],
  ["celular", "Motorola", "Moto G84", "Grafito", "ZY22"],
  ["celular", "Motorola", "Moto E13", "Verde", "ZY32"],
  ["celular", "Xiaomi", "Redmi Note 12", "Gris", "XMRN"],
  ["celular", "Xiaomi", "Redmi 12C", "Azul", "XMRC"],
  ["celular", "Huawei", "P30 Lite", "Negro", "HWPL"],
  ["celular", "OPPO", "A78", "Negro", "OPA7"],
  ["celular", "Samsung", "Galaxy S21 FE", "Lavanda", "R5CR"],
  ["celular", "Apple", "iPhone 11", "Rojo", "DX3M"],
  ["celular", "Motorola", "Edge 40", "Negro", "ZY40"],
  ["celular", "Xiaomi", "Poco X5 Pro", "Amarillo", "XMPX"],
  ["celular", "Samsung", "Galaxy A34", "Plata", "R58M"],
  ["celular", "Honor", "X8", "Azul", "HNX8"],
  ["laptop", "HP", "Pavilion 15", "Plata", "5CD1"],
  ["laptop", "Lenovo", "IdeaPad 3", "Gris", "PF3A"],
  ["laptop", "Dell", "Inspiron 15 3520", "Negro", "DL35"],
  ["laptop", "Acer", "Aspire 5", "Plata", "NXA5"],
  ["laptop", "ASUS", "VivoBook 15", "Azul", "ASVB"],
  ["laptop", "HP", "240 G9", "Gris", "5CG9"],
  ["laptop", "Lenovo", "ThinkPad E14", "Negro", "PF4E"],
  ["laptop", "Apple", "MacBook Air M1", "Gris espacial", "C02M"],
  ["laptop", "Huawei", "MateBook D15", "Plata", "HWMD"],
  ["laptop", "Acer", "Nitro 5", "Negro", "NXN5"],
  ["tablet", "Apple", "iPad 9a generación", "Gris", "DMPA"],
  ["tablet", "Samsung", "Galaxy Tab A8", "Gris", "R9TA"],
  ["tablet", "Lenovo", "Tab M10", "Azul", "HA1M"],
  ["tablet", "Huawei", "MatePad 11", "Gris", "HWMP"],
  ["tablet", "Xiaomi", "Pad 6", "Azul", "XMP6"],
  ["tablet", "Samsung", "Galaxy Tab S6 Lite", "Rosa", "R9TS"],
  ["tablet", "Apple", "iPad Air 4", "Azul", "DMPR"],
  ["tablet", "Amazon", "Fire HD 10", "Negro", "G0AF"],
  ["tablet", "Lenovo", "Tab P11", "Gris", "HA1P"],
  ["tablet", "Alcatel", "Tab 1T", "Blanco", "ALT1"],
];

/** Índice del cliente dueño de cada equipo (igual que duenio_del_equipo). */
function duenioDelEquipo(indice) {
  if (indice < CLIENTES.length) return indice;
  return [0, 1, 2, 3, 4, 5, 6, 7, 8, 0][indice - CLIENTES.length];
}

// ---------------------------------------------------------------- Textos

const TEXTOS = {
  pantalla: [
    "La pantalla tiene líneas de colores y no responde bien al tacto.",
    "La pantalla está dañada por un golpe y hay que cambiarla completa.",
    "Se cambió la pantalla y se probó el táctil en toda la superficie.",
  ],
  bateria: [
    "La batería se descarga muy rápido y el equipo se apaga solo.",
    "La batería está desgastada y ya no guarda la carga. Hay que cambiarla.",
    "Se cambió la batería y se hizo una prueba de carga completa.",
  ],
  carga: [
    "No carga, aunque se conecte con otro cargador.",
    "El puerto de carga está flojo y sucio. Hay que cambiarlo.",
    "Se cambió el puerto de carga y se probó con dos cargadores.",
  ],
  software: [
    "Se queda trabado en el logo al encender.",
    "El sistema está dañado. Hay que reinstalarlo; antes se respalda la información.",
    "Se reinstaló el sistema, se restauró el respaldo y se actualizaron las apps.",
  ],
  teclado: [
    "Varias teclas no funcionan y otras escriben doble.",
    "El teclado se dañó por un líquido derramado. Hay que cambiarlo.",
    "Se cambió el teclado y se probaron todas las teclas.",
  ],
  humedad: [
    "Se mojó con lluvia y desde entonces no enciende.",
    "Hay corrosión en la placa por humedad. Se limpia y se revisan los componentes.",
    "Se limpió la placa con ultrasonido y el equipo volvió a encender.",
  ],
  audio: [
    "No se escucha nada en las llamadas ni con música.",
    "La bocina está dañada. Hay que cambiarla.",
    "Se cambió la bocina y se probó en llamada y con música.",
  ],
  camara: [
    "La cámara trasera sale borrosa y no enfoca.",
    "El módulo de la cámara trasera está dañado. Hay que cambiarlo.",
    "Se cambió la cámara trasera y se probó el enfoque.",
  ],
  otro: [
    "Hace un ruido raro y se calienta mucho.",
    "El ventilador está sucio y la pasta térmica seca. Se limpia y se cambia.",
    "Se limpió el ventilador y se cambió la pasta térmica; ya no se calienta.",
  ],
};

const MOTIVOS_SIN_REPARACION = [
  "La placa está dañada y no hay refacción disponible para este modelo.",
  "La humedad dañó el procesador; la reparación no es posible.",
];
const COMENTARIOS_DE_RECHAZO = [
  "Me parece caro, prefiero comprar otro.",
  "Por ahora no lo voy a reparar, gracias.",
];
const COMENTARIOS_DE_CALIFICACION = {
  5: "Muy rápidos y amables. Quedó como nuevo.",
  4: "Buen servicio, aunque tardó un día más de lo dicho.",
  3: "Lo repararon, pero me avisaron tarde.",
  2: "El diagnóstico fue claro, pero la atención fue lenta.",
};

// ---------------------------------------------------------------- Órdenes

/** Una orden de la demostración (OrdenDemo). */
function o(equipo, estado, dias, categoria, extra = {}) {
  return {
    equipo,
    estado,
    dias,
    categoria,
    sinReparacion: false,
    prioridad: "normal",
    tecnicoAsignado: true,
    calificacion: null,
    ajuste: false,
    garantiaDe: null,
    accesorios: [],
    ...extra,
  };
}

// Los seis primeros son los casos del guion: folios 1001 a 1006.
const ORDENES = [
  o(0, "revision", 3, "pantalla", { accesorios: ["Funda"] }), // 1001 maria
  o(1, "recibido", 0.15, "carga", { accesorios: ["Cargador"] }), // 1002 luis
  o(2, "terminado", 6, "bateria"), // 1003 anakaren
  o(27, "rechazado", 6, "pantalla"), // 1004 joseluis
  o(26, "entregado", 10, "bateria", { accesorios: ["Cargador"] }), // 1005 maria
  o(28, "entregado", 50, "carga", { calificacion: 4 }), // 1006 anakaren
  // Abiertas y recientes
  o(9, "recibido", 1, "humedad", { tecnicoAsignado: false }),
  o(16, "recibido", 2, "teclado", { accesorios: ["Cargador"] }),
  o(10, "recibido", 0.5, "pantalla", { prioridad: "urgente", tecnicoAsignado: false }),
  o(17, "diagnostico", 3, "software"),
  o(11, "diagnostico", 4, "camara", { prioridad: "urgente" }),
  o(18, "diagnostico", 9, "otro"),
  o(3, "revision", 4, "audio"),
  o(29, "revision", 8, "pantalla", { accesorios: ["Funda", "Lápiz óptico"] }),
  o(4, "arreglando", 5, "carga"),
  o(30, "arreglando", 9, "bateria", { prioridad: "urgente" }),
  o(5, "terminado", 7, "software"),
  o(31, "terminado", 12, "carga", { accesorios: ["Cargador"] }),
  o(19, "rechazado", 5, "humedad", { sinReparacion: true }),
  o(33, "rechazado", 10, "pantalla"),
  // Cerradas, repartidas en los últimos 90 días
  o(7, "entregado", 15, "pantalla", { calificacion: 5 }),
  o(32, "entregado", 20, "bateria", { calificacion: 4 }),
  o(8, "entregado", 25, "carga", { calificacion: 5, ajuste: true }),
  o(33, "entregado", 30, "software"),
  o(3, "entregado", 38, "camara", { calificacion: 3, accesorios: ["Chip SIM"] }),
  o(34, "entregado", 50, "pantalla", { calificacion: 5 }),
  o(35, "entregado", 60, "carga", { calificacion: 4 }),
  o(4, "entregado", 70, "bateria", { calificacion: 5 }),
  o(5, "entregado", 85, "audio", { ajuste: true }),
  o(6, "entregado", 12, "pantalla", { accesorios: ["Funda"] }),
  o(6, "recibido", 2, "pantalla", { garantiaDe: 29 }),
  o(20, "devuelto", 18, "humedad", { sinReparacion: true }),
  o(21, "devuelto", 40, "teclado", { sinReparacion: true }),
  o(7, "devuelto", 33, "humedad", { calificacion: 3 }),
  o(22, "devuelto", 65, "otro", { sinReparacion: true }),
  o(8, "devuelto", 80, "pantalla"),
  o(23, "diagnostico", 2, "carga"),
  o(13, "recibido", 1, "bateria", { accesorios: ["Memoria SD"] }),
  o(24, "rechazado", 3, "otro", { sinReparacion: true }),
  o(26, "entregado", 55, "software", { calificacion: 5 }),
  o(14, "devuelto", 28, "camara", { sinReparacion: true }),
  o(25, "diagnostico", 5, "pantalla", { prioridad: "urgente" }),
  o(15, "recibido", 0.3, "audio"),
  o(2, "entregado", 75, "pantalla", { calificacion: 4 }),
];

/** Casos del guion (técnico 14.1). */
export const FOLIOS_DEL_GUION = Object.freeze({
  cotizacionPendienteDeMaria: 1001,
  recibidaAsignadaALuis: 1002,
  terminada: 1003,
  rechazada: 1004,
  entregadaHace5Dias: 1005,
  entregadaHace45Dias: 1006,
});

const DIAS_DESDE_LA_ENTREGA = { 1005: 5, 1006: 45 };

// Caminos de la tabla 9.1 (fábricas de órdenes).
const CAMINO_REPARACION = ["recibido", "diagnostico", "revision", "arreglando", "terminado", "entregado"];
const CAMINO_RECHAZO_DEL_CLIENTE = ["recibido", "diagnostico", "revision", "rechazado", "devuelto"];
const CAMINO_SIN_REPARACION = ["recibido", "diagnostico", "rechazado", "devuelto"];

/** Estados que recorre una orden hasta «estado» (camino_hasta). */
export function caminoHasta(estado, sinReparacion = false) {
  let camino = CAMINO_REPARACION;
  if (sinReparacion) camino = CAMINO_SIN_REPARACION;
  else if (estado === "rechazado" || estado === "devuelto") camino = CAMINO_RECHAZO_DEL_CLIENTE;
  return camino.slice(0, camino.indexOf(estado) + 1);
}

const METODOS_PAGO = ["efectivo", "tarjeta", "transferencia"];

function sinAcentos(texto) {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function redondear(valor) {
  return Math.round(valor * 100) / 100;
}

// ---------------------------------------------------------------- Construcción

/**
 * Construye los datos simulados completos, relativos a «ahora».
 * Devuelve solo datos del negocio: nunca contraseñas (esas viven aparte, en
 * memoria, y no se guardan en el navegador; decisión A5).
 * @param {Date} [ahoraFecha]
 */
export function construirDatosSimulados(ahoraFecha = new Date()) {
  const ahora = ahoraFecha.getTime();
  const iso = (milisegundos) => aIsoMexico(new Date(milisegundos));
  const datos = {
    usuarios: [],
    clientes: [],
    equipos: [],
    servicios: [],
    accesorios: [],
    ordenes: [],
    historial: [],
    evidencias: [],
    auditoria: [],
    siguientes: {},
  };

  // Personal
  const personal = {};
  for (const [usuario, nombre, apellidos, rol, especialidad, telefono] of PERSONAL) {
    const registro = {
      id: datos.usuarios.length + 1,
      usuario,
      nombre,
      apellidos,
      correo: `${usuario}@tecnofix.mx`,
      telefono,
      rol,
      especialidad,
      activo: true,
    };
    datos.usuarios.push(registro);
    personal[usuario] = registro;
  }

  // Catálogo
  ACCESORIOS_BASE.forEach((nombre, indice) => datos.accesorios.push({ id: indice + 1, nombre }));
  const accesorioPorNombre = Object.fromEntries(datos.accesorios.map((a) => [a.nombre, a.id]));
  const servicioPorTipoYCategoria = {};
  SERVICIOS.forEach(([nombre, tipoEquipo, refaccion, manoObra, categoria, activo], indice) => {
    const servicio = {
      id: indice + 1,
      nombre,
      tipoEquipo,
      precioRefaccion: refaccion,
      precioManoObra: manoObra,
      activo,
    };
    datos.servicios.push(servicio);
    if (activo) servicioPorTipoYCategoria[`${tipoEquipo}:${categoria}`] = servicio;
  });

  // Clientes (y sus cuentas de portal)
  CLIENTES.forEach(([usuario, nombre, apellidos, conCorreo], indice) => {
    const telefono = `418555${String(2000 + indice).padStart(4, "0")}`;
    let usuarioId = null;
    let correo = null;
    if (usuario) {
      correo = `${usuario}@example.com`;
      usuarioId = datos.usuarios.length + 1;
      datos.usuarios.push({
        id: usuarioId,
        usuario,
        nombre,
        apellidos,
        correo,
        telefono,
        rol: "cliente",
        especialidad: null,
        activo: true,
      });
    } else if (conCorreo) {
      const primerNombre = nombre.split(" ")[0].toLowerCase();
      const primerApellido = apellidos.split(" ")[0].toLowerCase();
      correo = sinAcentos(`${primerNombre}.${primerApellido}@example.com`);
    }
    datos.clientes.push({
      id: indice + 1,
      usuarioId,
      nombreCompleto: `${nombre} ${apellidos}`,
      telefono,
      correo,
      direccion: `${CALLES[indice % CALLES.length]} ${12 + indice * 7}, ${COLONIAS[indice % COLONIAS.length]}`,
      fechaRegistro: iso(ahora - (100 - indice) * DIA),
    });
  });

  // Equipos
  EQUIPOS.forEach(([tipo, marca, modelo, color, prefijo], indice) => {
    datos.equipos.push({
      id: indice + 1,
      clienteId: datos.clientes[duenioDelEquipo(indice)].id,
      tipo,
      marca,
      modelo,
      numeroSerie: `${prefijo}${String(40213 + indice * 7919).padStart(7, "0")}`,
      color,
    });
  });

  // Órdenes
  ORDENES.forEach((demo, numero) => {
    const folio = FOLIO_INICIAL + numero;
    const equipo = datos.equipos[demo.equipo];
    const cliente = datos.clientes.find((c) => c.id === equipo.clienteId);
    const [falla, diagnostico, notasBase] = TEXTOS[demo.categoria];
    const camino = caminoHasta(demo.estado, demo.sinReparacion);
    const pasos = camino.length;

    // Fechas (fechas_de)
    let fechaRecepcion;
    let intervalo = DIA;
    if (DIAS_DESDE_LA_ENTREGA[folio]) {
      const fechaEntrega = ahora - DIAS_DESDE_LA_ENTREGA[folio] * DIA;
      fechaRecepcion = fechaEntrega - intervalo * (pasos - 1);
    } else {
      fechaRecepcion = ahora - demo.dias * DIA;
      const disponible = ahora - fechaRecepcion - HORA;
      if (pasos > 1) intervalo = Math.min(intervalo, disponible / (pasos - 1));
    }
    const fechas = camino.map((_, paso) => fechaRecepcion + intervalo * paso);

    const servicio = servicioPorTipoYCategoria[`${equipo.tipo}:${demo.categoria}`] ?? null;
    const tecnico = demo.tecnicoAsignado
      ? personal[equipo.tipo === "celular" ? "luis" : "jorge"]
      : null;
    const recibidaPor = personal[numero % 7 === 3 ? "roberto" : "ana"];
    const entregadaPor = personal.ana;
    const ordenOriginal = demo.garantiaDe !== null ? FOLIO_INICIAL + demo.garantiaDe : null;

    const comentarios = {};
    if (camino.includes("rechazado") && !demo.sinReparacion) {
      comentarios.rechazado = COMENTARIOS_DE_RECHAZO[numero % 2];
    }
    if (pasos > 1) comentarios.diagnostico = "Empiezo la revisión del equipo.";
    if (demo.sinReparacion) comentarios.rechazado = MOTIVOS_SIN_REPARACION[numero % 2];

    let notas = notasBase;
    let costoFinal = null;
    if (demo.ajuste) {
      costoFinal = servicio.precioRefaccion + servicio.precioManoObra + 150 - 100;
      notas = `${notas} Se descontaron $100 de la mano de obra porque la refacción costó menos de lo cotizado.`;
    }

    // Cotización (si pasó por revisión)
    const pasoRevision = camino.indexOf("revision");
    const respondioElCliente = pasoRevision !== -1 && pasos > pasoRevision + 1;
    let cotizacion = null;
    if (pasoRevision !== -1) {
      cotizacion = {
        servicioId: servicio?.id ?? null,
        costoRefaccion: servicio ? servicio.precioRefaccion : 850,
        costoManoObra: servicio ? servicio.precioManoObra : 400,
        cargoDiagnostico: ordenOriginal !== null ? 0 : 150,
        aprobada: respondioElCliente ? camino[pasoRevision + 1] === "arreglando" : null,
        fechaCreacion: iso(fechas[pasoRevision]),
        fechaRespuesta: respondioElCliente ? iso(fechas[pasoRevision + 1]) : null,
      };
    }

    // Cobro y entrega
    if (camino.includes("terminado")) {
      if (costoFinal === null) {
        costoFinal = cotizacion.costoRefaccion + cotizacion.costoManoObra + cotizacion.cargoDiagnostico;
      }
    } else if (camino.includes("devuelto")) {
      costoFinal = cotizacion ? cotizacion.cargoDiagnostico : 0;
    } else {
      costoFinal = null;
    }
    const final = camino[pasos - 1];
    const cerrada = final === "entregado" || final === "devuelto";

    const orden = {
      folio,
      equipoId: equipo.id,
      tecnicoId: tecnico?.id ?? null,
      recibidaPorId: recibidaPor.id,
      fallaReportada:
        ordenOriginal !== null ? "La pantalla volvió a parpadear después de la reparación." : falla,
      categoriaFalla: demo.categoria,
      diagnosticoTecnico: pasoRevision !== -1 ? diagnostico : "",
      notasReparacion: camino.includes("terminado") ? notas : "",
      accesorios: demo.accesorios.map((nombre) => accesorioPorNombre[nombre]),
      otrosAccesorios: "",
      estado: final,
      prioridad: demo.prioridad,
      fechaRecepcion: iso(fechaRecepcion),
      fechaEntregaEstimada: sumarDias(fechaEnMexico(new Date(fechaRecepcion)), 3 + (numero % 4)),
      fechaEntrega: cerrada ? iso(fechas[pasos - 1]) : null,
      costoFinal: costoFinal === null ? null : redondear(costoFinal),
      metodoPago: cerrada ? METODOS_PAGO[numero % 3] : null,
      garantiaDias: 30,
      ordenOriginal,
      cotizacion,
      calificacion: null,
    };

    if (demo.calificacion) {
      orden.calificacion = {
        puntuacion: demo.calificacion,
        comentario: COMENTARIOS_DE_CALIFICACION[demo.calificacion],
        fecha: iso(Math.min(fechas[pasos - 1] + 2 * HORA, ahora)),
      };
    }
    datos.ordenes.push(orden);

    // Historial: un registro por paso del camino, con su actor.
    const actores = {
      recibido: recibidaPor.id,
      diagnostico: tecnico?.id,
      revision: tecnico?.id,
      arreglando: cliente.usuarioId,
      terminado: tecnico?.id,
      entregado: entregadaPor.id,
      rechazado: demo.sinReparacion ? tecnico?.id : cliente.usuarioId,
      devuelto: entregadaPor.id,
    };
    let anterior = null;
    camino.forEach((estadoNuevo, paso) => {
      datos.historial.push({
        id: datos.historial.length + 1,
        folio,
        estadoAnterior: anterior,
        estadoNuevo,
        usuarioId: actores[estadoNuevo],
        fecha: iso(fechas[paso]),
        comentario: comentarios[estadoNuevo] ?? "",
      });
      anterior = estadoNuevo;
    });
  });

  // Bitácora de seguridad: eventos de ejemplo con la fecha de la carga.
  const ip = "192.168.1.20";
  const hoy = fechaEnMexico(new Date(ahora));
  const usuarioPorNombre = Object.fromEntries(datos.usuarios.map((u) => [u.usuario, u]));
  const objetoUsuario = (nombre) => ["cuentas.usuario", String(usuarioPorNombre[nombre].id)];
  const servicioPantalla = datos.servicios.find((s) => s.nombre === "Cambio de pantalla");
  const servicioInactivo = datos.servicios.find((s) => !s.activo);
  const eventos = [
    ["login_fallido", "robrto", null, null],
    ["login_correcto", "roberto", null, null],
    ["usuario_creado", "roberto", objetoUsuario("carlos.mendoza"), { despues: { usuario: "carlos.mendoza", rol: "cliente" } }],
    ["usuario_editado", "roberto", objetoUsuario("jorge"), { antes: { telefono: "4185550199" }, despues: { telefono: "4185550104" } }],
    ["usuario_desactivado", "roberto", objetoUsuario("veronica.salas"), null],
    ["usuario_activado", "roberto", objetoUsuario("veronica.salas"), null],
    [
      "precio_cambiado",
      "roberto",
      ["catalogo.servicio", String(servicioPantalla.id)],
      {
        antes: { precio_refaccion: "800.00", precio_mano_obra: "400.00" },
        despues: { precio_refaccion: "850.00", precio_mano_obra: "400.00" },
      },
    ],
    ["servicio_desactivado", "roberto", ["catalogo.servicio", String(servicioInactivo.id)], null],
    ["reporte_exportado", "roberto", null, { reporte: "ingresos", formato: "xlsx", desde: `${hoy.slice(0, 7)}-01`, hasta: hoy }],
    ["login_correcto", "ana", null, null],
    ["logout", "ana", null, null],
    ["login_fallido", "ana.ramirez", null, null],
    ["login_fallido", "ana.ramirez", null, null],
    ["cuenta_bloqueada", "ana.ramirez", null, { hasta: iso(ahora + 15 * 60_000) }],
    ["recuperacion_solicitada", null, null, { correo: "maria@example.com" }],
    ["contrasena_cambiada", "maria", null, null],
    ["login_correcto", "maria", null, null],
  ];
  for (const [accion, quien, objeto, detalle] of eventos) {
    const registrado = quien ? usuarioPorNombre[quien] : null;
    datos.auditoria.push({
      id: datos.auditoria.length + 1,
      fecha: iso(ahora),
      usuarioId: registrado?.id ?? null,
      usuarioTexto: quien ?? "",
      accion,
      objetoTipo: objeto?.[0] ?? "",
      objetoId: objeto?.[1] ?? "",
      detalle: detalle ?? {},
      ip,
    });
  }

  datos.siguientes = {
    usuario: datos.usuarios.length + 1,
    cliente: datos.clientes.length + 1,
    equipo: datos.equipos.length + 1,
    servicio: datos.servicios.length + 1,
    folio: FOLIO_INICIAL + datos.ordenes.length,
    historial: datos.historial.length + 1,
    evidencia: 1,
    auditoria: datos.auditoria.length + 1,
  };
  return datos;
}

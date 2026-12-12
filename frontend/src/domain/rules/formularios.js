// Reglas de los formularios: una definición por tabla de la sección 6 del
// documento del frontend, con sus mismos límites (los que valida el backend;
// técnico 0 y frontend 13). Dueño: front-arquitecto.
//
// Uso en una pantalla:
//   import { FORMULARIO_CLIENTE } from ".../domain/rules/formularios.js";
//   import { validarFormulario, valoresIniciales } from ".../domain/rules/validar.js";
//   const { valido, errores, datos } = validarFormulario(FORMULARIO_CLIENTE, valores);
//   if (valido) await casosDeUso.clientes.crearCliente(datos);
//
// Cada campo trae además etiqueta, placeholder, ayuda y los atributos del
// control (autocomplete, inputMode, accept) tal como los pide la tabla.

import {
  CATEGORIAS_FALLA,
  ESPECIALIDADES,
  ESTADOS_ORDEN,
  METODOS_PAGO,
  MOMENTOS_EVIDENCIA,
  PRIORIDADES,
  ROLES,
  TIPOS_EQUIPO,
  valoresDe,
} from "../entidades/opciones.js";
import {
  CONTROLES,
  FORMATOS_EVIDENCIA,
  MAXIMO_BYTES_EVIDENCIA,
  MENSAJES,
  PATRON_NOMBRE_COMPLETO,
  PATRON_NOMBRE_PERSONA,
  PATRON_NUMERO_SERIE,
  PATRON_TELEFONO,
  PATRON_USUARIO,
} from "./controles.js";
import { diasEntre, primerDiaDelMes } from "./fechas.js";

const { texto, contrasena, correo, area, numero, fecha, opciones, selector, casilla, archivo } =
  CONTROLES;

/** Monto de dinero: de 0 a 100,000 con hasta 2 decimales (frontend 13). */
const MONTO = { control: numero, tipoValor: "decimal", minimo: 0, maximo: 100000, decimales: 2 };

/** Rango máximo de los reportes (6.20). */
export const RANGO_MAXIMO_DIAS_REPORTES = 366;

function formulario(id, seccion, campos, reglasCruzadas = []) {
  return Object.freeze({ id, seccion, campos: Object.freeze(campos), reglasCruzadas });
}

function campoTelefono(obligatorio, ayuda) {
  return {
    campo: "telefono",
    etiqueta: "Teléfono",
    control: texto,
    inputMode: "tel",
    obligatorio,
    minimo: 10,
    maximo: 10,
    normalizar: ["recortar", "soloDigitos"],
    patron: PATRON_TELEFONO,
    mensajePatron: MENSAJES.telefono(),
    mensajeLongitud: MENSAJES.telefono(),
    placeholder: "418 123 4567",
    ayuda,
  };
}

function campoCorreo({ obligatorio, placeholder = "nombre@correo.com", ayuda, vacio = "" }) {
  return {
    campo: "correo",
    etiqueta: "Correo electrónico",
    control: correo,
    obligatorio,
    minimo: 5,
    maximo: 254,
    normalizar: ["recortar", "minusculas"],
    placeholder,
    ayuda,
    vacio,
  };
}

function campoNuevaContrasena({ etiqueta, ayuda, soloAlCrear = false }) {
  return {
    campo: "contrasena",
    etiqueta,
    control: contrasena,
    obligatorio: true,
    minimo: 8,
    maximo: 128,
    noSoloNumeros: true,
    autocomplete: "new-password",
    ayuda,
    soloAlCrear,
  };
}

const reglaHastaNoAnteriorADesde = (datos) =>
  datos.desde && datos.hasta && datos.hasta < datos.desde
    ? { hasta: "La fecha final no puede ser anterior a la inicial." }
    : null;

// ---------------------------------------------------------------- 6.1 Iniciar sesión (P1)

export const FORMULARIO_INICIAR_SESION = formulario("iniciarSesion", "6.1", [
  {
    campo: "usuario",
    etiqueta: "Usuario o correo",
    control: texto,
    obligatorio: true,
    minimo: 3,
    maximo: 150,
    normalizar: ["recortar", "minusculas"],
    autocomplete: "username",
    placeholder: "ana o ana@tecnofix.mx",
  },
  {
    campo: "contrasena",
    etiqueta: "Contraseña",
    control: contrasena,
    obligatorio: true,
    minimo: 1,
    maximo: 128,
    autocomplete: "current-password",
  },
]);

/** Mensajes del servidor que pide 6.1 (401 y 429). */
export const MENSAJES_INICIAR_SESION = Object.freeze({
  credencialesInvalidas: "Usuario o contraseña incorrectos.",
  /** @param {number} reintentarEn  Segundos de la respuesta 429. */
  bloqueo: (reintentarEn) =>
    `Demasiados intentos. Intenta de nuevo en ${Math.max(1, Math.ceil(reintentarEn / 60))} min.`,
});

// ---------------------------------------------------------------- 6.2 Pedir correo (P2)

export const FORMULARIO_RECUPERAR = formulario("recuperar", "6.2", [
  campoCorreo({
    obligatorio: true,
    ayuda: "Te enviaremos un enlace para crear una nueva contraseña.",
  }),
]);

// ---------------------------------------------------------------- 6.3 Nueva contraseña (P4)

export const FORMULARIO_NUEVA_CONTRASENA = formulario(
  "nuevaContrasena",
  "6.3",
  [
    campoNuevaContrasena({
      etiqueta: "Nueva contraseña",
      ayuda: "Al menos 8 caracteres, con letras y números.",
    }),
    {
      campo: "confirmarContrasena",
      etiqueta: "Confirma la contraseña",
      control: contrasena,
      obligatorio: true,
      minimo: 8,
      maximo: 128,
      autocomplete: "new-password",
    },
  ],
  [
    (datos) =>
      datos.contrasena !== undefined &&
      datos.confirmarContrasena !== undefined &&
      datos.contrasena !== datos.confirmarContrasena
        ? { confirmarContrasena: "Las contraseñas no coinciden." }
        : null,
  ],
);

// ---------------------------------------------------------------- 6.4 Cliente (C2 y modal en F1)

export const FORMULARIO_CLIENTE = formulario("cliente", "6.4", [
  {
    campo: "nombreCompleto",
    etiqueta: "Nombre completo",
    control: texto,
    obligatorio: true,
    minimo: 3,
    maximo: 120,
    normalizar: ["recortar"],
    patron: PATRON_NOMBRE_COMPLETO,
    mensajePatron: "Usa solo letras, espacios, punto y apóstrofo.",
    placeholder: "María López Hernández",
  },
  campoTelefono(true, "Lo usaremos para avisarte cuando tu equipo esté listo."),
  // Correo opcional y único: vacío viaja como null (contratos.md, sección 1).
  campoCorreo({
    obligatorio: false,
    ayuda: "Opcional. Necesario si el cliente tendrá acceso al portal.",
    vacio: null,
  }),
  {
    campo: "direccion",
    etiqueta: "Dirección",
    control: area,
    obligatorio: false,
    maximo: 250,
    normalizar: ["recortar"],
    placeholder: "Calle Hidalgo 12, Centro",
  },
]);

// ---------------------------------------------------------------- 6.5 Equipo (C5 y modal en F1)

export const FORMULARIO_EQUIPO = formulario("equipo", "6.5", [
  {
    campo: "cliente",
    etiqueta: "Cliente",
    control: selector,
    conBusqueda: true,
    tipoValor: "id",
    obligatorio: true,
    placeholder: "Busca por nombre o teléfono",
  },
  {
    campo: "tipo",
    etiqueta: "Tipo de equipo",
    control: opciones,
    obligatorio: true,
    opciones: valoresDe(TIPOS_EQUIPO),
  },
  {
    campo: "marca",
    etiqueta: "Marca",
    control: texto,
    obligatorio: true,
    minimo: 2,
    maximo: 50,
    normalizar: ["recortar"],
    placeholder: "Samsung",
  },
  {
    campo: "modelo",
    etiqueta: "Modelo",
    control: texto,
    obligatorio: true,
    minimo: 1,
    maximo: 80,
    normalizar: ["recortar"],
    placeholder: "Galaxy A54",
  },
  {
    campo: "numeroSerie",
    etiqueta: "Número de serie o IMEI",
    control: texto,
    obligatorio: true,
    minimo: 4,
    maximo: 60,
    normalizar: ["recortar", "mayusculas"],
    patron: PATRON_NUMERO_SERIE,
    mensajePatron: "Usa solo letras, dígitos y guiones.",
    // Único por cliente, no en todo el taller (6.5): lo revisa el servidor y
    // responde 400 en este campo si el cliente ya tiene un equipo con esa serie.
    // La misma serie con otro cliente sí se permite.
    unicoPor: "cliente",
    placeholder: "R58T90ABCDE",
    ayuda: "Viene en la etiqueta del equipo o en Ajustes › Acerca del teléfono.",
  },
  {
    campo: "color",
    etiqueta: "Color",
    control: texto,
    obligatorio: false,
    maximo: 30,
    normalizar: ["recortar"],
    placeholder: "Negro",
  },
]);

// ---------------------------------------------------------------- 6.6 Servicio del catálogo (C8)

export const FORMULARIO_SERVICIO = formulario("servicio", "6.6", [
  {
    campo: "nombre",
    etiqueta: "Nombre del servicio",
    control: texto,
    obligatorio: true,
    minimo: 3,
    maximo: 120,
    normalizar: ["recortar"],
    placeholder: "Cambio de pantalla",
  },
  {
    campo: "tipoEquipo",
    etiqueta: "Tipo de equipo",
    control: opciones,
    obligatorio: true,
    opciones: valoresDe(TIPOS_EQUIPO),
  },
  {
    ...MONTO,
    campo: "precioRefaccion",
    etiqueta: "Precio de refacción",
    prefijo: "$",
    obligatorio: true,
    placeholder: "850.00",
    ayuda: "Usa 0 si el servicio no lleva refacción.",
  },
  {
    ...MONTO,
    campo: "precioManoObra",
    etiqueta: "Precio de mano de obra",
    prefijo: "$",
    obligatorio: true,
    placeholder: "400.00",
  },
  {
    campo: "activo",
    etiqueta: "Activo",
    control: casilla,
    interruptor: true,
    obligatorio: false,
    porDefecto: true,
    ayuda: "Los servicios inactivos no aparecen al cotizar.",
  },
]);

// ---------------------------------------------------------------- 6.7 Usuario (C10)

export const FORMULARIO_USUARIO = formulario(
  "usuario",
  "6.7",
  [
    {
      campo: "nombre",
      etiqueta: "Nombre(s)",
      control: texto,
      obligatorio: true,
      minimo: 2,
      maximo: 60,
      normalizar: ["recortar"],
      patron: PATRON_NOMBRE_PERSONA,
      mensajePatron: "Usa solo letras y espacios.",
      placeholder: "Ana",
    },
    {
      campo: "apellidos",
      etiqueta: "Apellidos",
      control: texto,
      obligatorio: true,
      minimo: 2,
      maximo: 80,
      normalizar: ["recortar"],
      patron: PATRON_NOMBRE_PERSONA,
      mensajePatron: "Usa solo letras y espacios.",
      placeholder: "Ramírez Soto",
    },
    {
      campo: "usuario",
      etiqueta: "Nombre de usuario",
      control: texto,
      obligatorio: true,
      soloAlCrear: true, // no editable después (técnico 8.5)
      minimo: 3,
      maximo: 30,
      normalizar: ["recortar", "minusculas"],
      patron: PATRON_USUARIO,
      mensajePatron: "Usa solo minúsculas, dígitos, punto y guion bajo.",
      placeholder: "ana.ramirez",
      ayuda: "Con esto inicia sesión.",
    },
    campoCorreo({
      obligatorio: true,
      placeholder: "ana@tecnofix.mx",
      ayuda: "Para recuperar la contraseña.",
    }),
    // Teléfono opcional del usuario: vacío viaja como "" (contrato: «10 dígitos o vacío»).
    campoTelefono(false),
    {
      campo: "rol",
      etiqueta: "Rol",
      control: selector,
      obligatorio: true,
      opciones: valoresDe(ROLES),
      ayuda: "Define qué puede ver y hacer.",
    },
    {
      campo: "especialidad",
      etiqueta: "Especialidad",
      control: selector,
      opciones: valoresDe(ESPECIALIDADES),
      obligatorioSi: (valores) => valores.rol === "tecnico",
      visibleSi: (valores) => valores.rol === "tecnico",
      vacio: null,
    },
    {
      campo: "cliente",
      etiqueta: "Cliente ligado",
      control: selector,
      conBusqueda: true,
      tipoValor: "id",
      obligatorio: false,
      visibleSi: (valores) => valores.rol === "cliente",
      vacio: null,
      placeholder: "Busca por nombre",
      ayuda: "Liga la cuenta a un cliente para que vea sus órdenes.",
    },
    campoNuevaContrasena({
      etiqueta: "Contraseña inicial",
      ayuda: "El usuario podrá cambiarla con «¿Olvidaste tu contraseña?».",
      soloAlCrear: true,
    }),
  ],
  [
    // Regla cruzada de 6.7 y técnico 6.1: la especialidad solo existe para técnicos
    // y el cliente ligado solo para clientes. Si no aplican, viajan como null.
    (datos) => {
      if (datos.rol && datos.rol !== "tecnico") datos.especialidad = null;
      if (datos.rol && datos.rol !== "cliente") datos.cliente = null;
      return null;
    },
  ],
);

// ---------------------------------------------------------------- 6.8 Nueva orden (F1)

const CAMPO_CATEGORIA_FALLA = {
  campo: "categoriaFalla",
  etiqueta: "Categoría de la falla",
  control: selector,
  obligatorio: true,
  opciones: valoresDe(CATEGORIAS_FALLA),
  ayuda: "Sirve para el reporte de fallas frecuentes.",
};

const CAMPO_TECNICO = {
  campo: "tecnico",
  etiqueta: "Técnico asignado",
  control: selector,
  tipoValor: "id",
  obligatorio: false,
  vacio: null,
  placeholder: "Sin asignar",
};

const CAMPO_PRIORIDAD = {
  campo: "prioridad",
  etiqueta: "Prioridad",
  control: opciones,
  obligatorio: true,
  opciones: valoresDe(PRIORIDADES),
  porDefecto: "normal",
};

const CAMPO_FECHA_ESTIMADA = {
  campo: "fechaEntregaEstimada",
  etiqueta: "Fecha estimada de entrega",
  control: fecha,
  obligatorio: true,
  minimo: "hoy",
};

export const FORMULARIO_NUEVA_ORDEN = formulario("nuevaOrden", "6.8", [
  {
    campo: "equipo",
    etiqueta: "Equipo",
    control: selector,
    tipoValor: "id",
    obligatorio: true,
    placeholder: "Selecciona el equipo",
  },
  {
    campo: "fallaReportada",
    etiqueta: "Falla que reporta el cliente",
    control: area,
    obligatorio: true,
    minimo: 10,
    maximo: 500,
    normalizar: ["recortar"],
    placeholder: "No carga y se calienta al conectarlo.",
    ayuda: "Escribe lo que dice el cliente, con sus palabras.",
  },
  CAMPO_CATEGORIA_FALLA,
  {
    campo: "accesorios",
    etiqueta: "Accesorios recibidos",
    control: casilla,
    multiple: true,
    tipoValor: "ids",
    obligatorio: false,
    ayuda: "Marca todo lo que deja el cliente.",
  },
  {
    campo: "otrosAccesorios",
    etiqueta: "Otros accesorios",
    control: texto,
    obligatorio: false,
    maximo: 200,
    normalizar: ["recortar"],
    placeholder: "Funda morada",
  },
  CAMPO_PRIORIDAD,
  {
    ...CAMPO_FECHA_ESTIMADA,
    ayuda: "Se la decimos al cliente; se puede cambiar después.",
  },
  {
    ...CAMPO_TECNICO,
    ayuda: "Puedes asignarlo después.",
  },
]);

// ---------------------------------------------------------------- 6.9 Editar orden (M1)

export const FORMULARIO_EDITAR_ORDEN = formulario("editarOrden", "6.9", [
  CAMPO_TECNICO,
  CAMPO_PRIORIDAD,
  CAMPO_FECHA_ESTIMADA,
]);

// ---------------------------------------------------------------- 6.10 Iniciar diagnóstico (M2)

export const FORMULARIO_INICIAR_DIAGNOSTICO = formulario("iniciarDiagnostico", "6.10", [
  {
    campo: "comentario",
    etiqueta: "Comentario",
    control: area,
    obligatorio: false,
    maximo: 500,
    normalizar: ["recortar"],
    placeholder: "Empiezo revisión de puerto de carga.",
    ayuda: "Queda en el historial de la orden.",
  },
]);

// ---------------------------------------------------------------- 6.11 Enviar cotización (M3)

export const FORMULARIO_COTIZAR = formulario("cotizar", "6.11", [
  {
    campo: "diagnosticoTecnico",
    etiqueta: "Diagnóstico",
    control: area,
    obligatorio: true,
    minimo: 10,
    maximo: 1000,
    normalizar: ["recortar"],
    placeholder: "Puerto de carga dañado por humedad. Requiere cambio.",
    ayuda: "El cliente lo leerá: escríbelo claro y sin tecnicismos.",
  },
  {
    campo: "servicio",
    etiqueta: "Servicio del catálogo",
    control: selector,
    conBusqueda: true,
    tipoValor: "id",
    obligatorio: false,
    vacio: null,
    placeholder: "Selecciona un servicio",
  },
  { ...MONTO, campo: "costoRefaccion", etiqueta: "Refacción", prefijo: "$", obligatorio: true, placeholder: "850.00" },
  { ...MONTO, campo: "costoManoObra", etiqueta: "Mano de obra", prefijo: "$", obligatorio: true, placeholder: "400.00" },
  {
    ...MONTO,
    campo: "cargoDiagnostico",
    etiqueta: "Cargo por diagnóstico",
    prefijo: "$",
    obligatorio: true,
    placeholder: "150.00",
    ayuda: "Se cobra aunque el cliente rechace la reparación.",
  },
]);

// ---------------------------------------------------------------- 6.12 Marcar sin reparación (M4)

export const FORMULARIO_SIN_REPARACION = formulario("marcarSinReparacion", "6.12", [
  {
    campo: "comentario",
    etiqueta: "Motivo",
    control: area,
    obligatorio: true,
    minimo: 10,
    maximo: 500,
    normalizar: ["recortar"],
    placeholder: "La placa está dañada y no hay refacción disponible.",
    ayuda: "El cliente verá este motivo.",
  },
]);

// ---------------------------------------------------------------- 6.13 Terminar reparación (M5)

export const FORMULARIO_TERMINAR = formulario("terminar", "6.13", [
  {
    campo: "notasReparacion",
    etiqueta: "Qué se hizo",
    control: area,
    obligatorio: true,
    minimo: 10,
    maximo: 1000,
    normalizar: ["recortar"],
    placeholder: "Se cambió el puerto de carga y se probó con 2 cargadores.",
  },
  {
    ...MONTO,
    campo: "costoFinal",
    etiqueta: "Costo final",
    prefijo: "$",
    obligatorio: true,
    ayuda: "Si cambia respecto a la cotización, explícalo en las notas.",
  },
]);

// ---------------------------------------------------------------- 6.14 Entrega (M6) y devolución (M7)

export const FORMULARIO_COBRO = formulario("cobro", "6.14", [
  {
    campo: "metodoPago",
    etiqueta: "Método de pago",
    control: opciones,
    obligatorio: true,
    opciones: valoresDe(METODOS_PAGO),
  },
]);

// ---------------------------------------------------------------- 6.15 Orden de garantía (M8)

export const FORMULARIO_GARANTIA = formulario("garantia", "6.15", [
  {
    campo: "fallaReportada",
    etiqueta: "Falla que reporta el cliente",
    control: area,
    obligatorio: true,
    minimo: 10,
    maximo: 500,
    normalizar: ["recortar"],
    placeholder: "La pantalla volvió a parpadear.",
    ayuda: "Se crea una orden nueva ligada a la original, sin costo de diagnóstico.",
  },
  { ...CAMPO_CATEGORIA_FALLA, ayuda: undefined },
]);

// ---------------------------------------------------------------- 6.16 Evidencia (M9)

export const FORMULARIO_EVIDENCIA = formulario("evidencia", "6.16", [
  {
    campo: "imagen",
    etiqueta: "Foto",
    control: archivo,
    obligatorio: true,
    maximo: MAXIMO_BYTES_EVIDENCIA, // bytes
    formatos: FORMATOS_EVIDENCIA,
    accept: FORMATOS_EVIDENCIA.join(","),
    ayuda: "Toma la foto con buena luz, mostrando golpes o daños.",
  },
  {
    campo: "momento",
    etiqueta: "Momento",
    control: opciones,
    obligatorio: true,
    opciones: valoresDe(MOMENTOS_EVIDENCIA),
  },
]);

// ---------------------------------------------------------------- 6.17 Rechazar cotización (F8)

export const FORMULARIO_RECHAZAR = formulario("rechazar", "6.17", [
  {
    campo: "comentario",
    etiqueta: "¿Por qué la rechazas?",
    control: area,
    obligatorio: false,
    maximo: 500,
    normalizar: ["recortar"],
    placeholder: "Me parece caro, prefiero no repararlo.",
    ayuda: "Opcional. Nos ayuda a mejorar.",
  },
]);

// ---------------------------------------------------------------- 6.18 Calificar servicio (F9)

export const FORMULARIO_CALIFICAR = formulario("calificar", "6.18", [
  {
    campo: "puntuacion",
    etiqueta: "¿Cómo calificas el servicio?",
    control: opciones,
    estrellas: true,
    tipoValor: "entero",
    obligatorio: true,
    minimo: 1,
    maximo: 5,
    ayuda: "1 = muy malo, 5 = excelente.",
  },
  {
    campo: "comentario",
    etiqueta: "Comentario",
    control: area,
    obligatorio: false,
    maximo: 500,
    normalizar: ["recortar"],
    placeholder: "Muy rápidos y amables.",
  },
]);

// ---------------------------------------------------------------- 6.19 Filtros de órdenes (F2)

export const FORMULARIO_FILTROS_ORDENES = formulario(
  "filtrosOrdenes",
  "6.19",
  [
    {
      campo: "q",
      etiqueta: "Buscar",
      control: texto,
      busqueda: true,
      obligatorio: false,
      maximo: 100,
      normalizar: ["recortar"],
      placeholder: "Folio, cliente o número de serie",
    },
    {
      campo: "estado",
      etiqueta: "Estado",
      control: casilla,
      multiple: true,
      tipoValor: "opcion",
      opciones: valoresDe(ESTADOS_ORDEN),
      obligatorio: false,
      vacio: [],
    },
    { ...CAMPO_TECNICO, etiqueta: "Técnico", placeholder: "Todos" },
    {
      campo: "prioridad",
      etiqueta: "Prioridad",
      control: selector,
      obligatorio: false,
      opciones: valoresDe(PRIORIDADES),
      vacio: null,
      placeholder: "Todas",
    },
    { campo: "desde", etiqueta: "Recibidas desde", control: fecha, obligatorio: false, maximo: "hoy" },
    { campo: "hasta", etiqueta: "Recibidas hasta", control: fecha, obligatorio: false, maximo: "hoy" },
  ],
  [reglaHastaNoAnteriorADesde],
);

// ---------------------------------------------------------------- 6.20 Periodo de reportes (D2)

export const FORMULARIO_PERIODO_REPORTES = formulario(
  "periodoReportes",
  "6.20",
  [
    {
      campo: "desde",
      etiqueta: "Desde",
      control: fecha,
      obligatorio: true,
      maximo: "hoy",
      porDefecto: ({ hoy }) => primerDiaDelMes(hoy),
    },
    {
      campo: "hasta",
      etiqueta: "Hasta",
      control: fecha,
      obligatorio: true,
      maximo: "hoy",
      porDefecto: ({ hoy }) => hoy,
    },
  ],
  [
    reglaHastaNoAnteriorADesde,
    (datos) =>
      datos.desde &&
      datos.hasta &&
      diasEntre(datos.desde, datos.hasta) + 1 > RANGO_MAXIMO_DIAS_REPORTES
        ? { hasta: `El rango no puede ser mayor a ${RANGO_MAXIMO_DIAS_REPORTES} días.` }
        : null,
  ],
);

/** Todos los formularios, por sección del documento. */
export const FORMULARIOS = Object.freeze({
  "6.1": FORMULARIO_INICIAR_SESION,
  "6.2": FORMULARIO_RECUPERAR,
  "6.3": FORMULARIO_NUEVA_CONTRASENA,
  "6.4": FORMULARIO_CLIENTE,
  "6.5": FORMULARIO_EQUIPO,
  "6.6": FORMULARIO_SERVICIO,
  "6.7": FORMULARIO_USUARIO,
  "6.8": FORMULARIO_NUEVA_ORDEN,
  "6.9": FORMULARIO_EDITAR_ORDEN,
  "6.10": FORMULARIO_INICIAR_DIAGNOSTICO,
  "6.11": FORMULARIO_COTIZAR,
  "6.12": FORMULARIO_SIN_REPARACION,
  "6.13": FORMULARIO_TERMINAR,
  "6.14": FORMULARIO_COBRO,
  "6.15": FORMULARIO_GARANTIA,
  "6.16": FORMULARIO_EVIDENCIA,
  "6.17": FORMULARIO_RECHAZAR,
  "6.18": FORMULARIO_CALIFICAR,
  "6.19": FORMULARIO_FILTROS_ORDENES,
  "6.20": FORMULARIO_PERIODO_REPORTES,
});

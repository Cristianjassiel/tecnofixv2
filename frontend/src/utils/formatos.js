// Formatos de presentación de TecnoFix Dolores.
// Dueño: front-diseno-ui. Fuente: documento del proyecto del frontend, sección 5.3,
// y los textos de las listas de valores del contrato (docs/api/openapi.yaml).
//
// Ninguna pantalla formatea por su cuenta: todo pasa por aquí.
//
// Fechas:
// - Las de solo fecha («AAAA-MM-DD», por ejemplo fechaEntregaEstimada) son fechas
//   de calendario: se muestran tal cual, sin convertir de zona.
// - Las de fecha y hora (ISO 8601 con zona) se muestran en la hora de México.
//
// Valores vacíos (null, undefined o cadena vacía) se muestran como «—».

export const ZONA_HORARIA = "America/Mexico_City";
export const LOCALIDAD = "es-MX";
export const SIN_DATO = "—";

const PATRON_SOLO_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

function estaVacio(valor) {
  return valor === null || valor === undefined || valor === "";
}

// Convierte el valor de la API en un Date y dice qué zona usar para mostrarlo.
function interpretarFecha(valor) {
  if (valor instanceof Date) {
    return { fecha: valor, zona: ZONA_HORARIA };
  }
  const texto = String(valor);
  const soloFecha = PATRON_SOLO_FECHA.exec(texto);
  if (soloFecha) {
    const [, anio, mes, dia] = soloFecha;
    return { fecha: new Date(Date.UTC(Number(anio), Number(mes) - 1, Number(dia))), zona: "UTC" };
  }
  return { fecha: new Date(texto), zona: ZONA_HORARIA };
}

function partesDeFecha(valor, opciones) {
  const { fecha, zona } = interpretarFecha(valor);
  if (Number.isNaN(fecha.getTime())) return null;
  const partes = new Intl.DateTimeFormat(LOCALIDAD, { timeZone: zona, ...opciones }).formatToParts(fecha);
  return Object.fromEntries(partes.map((parte) => [parte.type, parte.value]));
}

// ---------- Dinero ----------

const formatoDinero = new Intl.NumberFormat(LOCALIDAD, { style: "currency", currency: "MXN" });

/** 1250 o "1250.00" → «$1,250.00». */
export function formatearDinero(valor) {
  if (estaVacio(valor)) return SIN_DATO;
  const numero = Number(valor);
  if (Number.isNaN(numero)) return SIN_DATO;
  return formatoDinero.format(numero);
}

// ---------- Fechas ----------

/** «2026-12-03» o «2026-12-03T10:15:00-06:00» → «3 de diciembre de 2026». */
export function formatearFecha(valor) {
  if (estaVacio(valor)) return SIN_DATO;
  const { fecha, zona } = interpretarFecha(valor);
  if (Number.isNaN(fecha.getTime())) return SIN_DATO;
  return new Intl.DateTimeFormat(LOCALIDAD, {
    timeZone: zona,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(fecha);
}

/** Fecha corta para tablas: «03/12/2026». */
export function formatearFechaCorta(valor) {
  if (estaVacio(valor)) return SIN_DATO;
  const partes = partesDeFecha(valor, { day: "2-digit", month: "2-digit", year: "numeric" });
  if (!partes) return SIN_DATO;
  return `${partes.day}/${partes.month}/${partes.year}`;
}

/** Fecha y hora en 24 h, en hora de México: «03/12/2026 10:15». */
export function formatearFechaHora(valor) {
  if (estaVacio(valor)) return SIN_DATO;
  const partes = partesDeFecha(valor, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  if (!partes) return SIN_DATO;
  return `${partes.day}/${partes.month}/${partes.year} ${partes.hour}:${partes.minute}`;
}

const formatoRelativo = new Intl.RelativeTimeFormat(LOCALIDAD, { numeric: "always" });
const SEGUNDO = 1000;
const MINUTO = 60 * SEGUNDO;
const HORA = 60 * MINUTO;
const DIA = 24 * HORA;

/**
 * Tiempo relativo: «hace un momento», «hace 5 minutos», «hace 2 horas», «hace 3 días».
 * A partir de 7 días se muestra la fecha corta. También sirve para fechas futuras
 * («dentro de 2 días»).
 */
export function formatearRelativo(valor, ahora = new Date()) {
  if (estaVacio(valor)) return SIN_DATO;
  const { fecha } = interpretarFecha(valor);
  if (Number.isNaN(fecha.getTime())) return SIN_DATO;
  const diferencia = fecha.getTime() - new Date(ahora).getTime();
  const distancia = Math.abs(diferencia);
  const signo = diferencia < 0 ? -1 : 1;
  if (distancia < MINUTO) return diferencia <= 0 ? "hace un momento" : "en un momento";
  if (distancia < HORA) return formatoRelativo.format(signo * Math.floor(distancia / MINUTO), "minute");
  if (distancia < DIA) return formatoRelativo.format(signo * Math.floor(distancia / HORA), "hour");
  if (distancia < 7 * DIA) return formatoRelativo.format(signo * Math.floor(distancia / DIA), "day");
  return formatearFechaCorta(valor);
}

/**
 * Fecha de hoy (o de la fecha dada) en hora de México con formato «AAAA-MM-DD»,
 * para mandarla a la API (por ejemplo, el enlace de «recibidasHoy», 8.1).
 */
export function fechaIsoEnMexico(fecha = new Date()) {
  const partes = partesDeFecha(fecha, { day: "2-digit", month: "2-digit", year: "numeric" });
  return `${partes.year}-${partes.month}-${partes.day}`;
}

// ---------- Folio y teléfono ----------

/** 1004 → «#1004». */
export function formatearFolio(folio) {
  if (estaVacio(folio)) return SIN_DATO;
  return `#${folio}`;
}

/** «4181234567» → «418 123 4567». Si no son 10 dígitos, se muestra como viene. */
export function formatearTelefono(telefono) {
  if (estaVacio(telefono)) return SIN_DATO;
  const digitos = String(telefono).replace(/\D/g, "");
  if (digitos.length !== 10) return String(telefono);
  return `${digitos.slice(0, 3)} ${digitos.slice(3, 6)} ${digitos.slice(6)}`;
}

// ---------- Números de indicadores ----------

const formatoEntero = new Intl.NumberFormat(LOCALIDAD, { maximumFractionDigits: 0 });
const formatoUnDecimal = new Intl.NumberFormat(LOCALIDAD, {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const formatoVariacion = new Intl.NumberFormat(LOCALIDAD, { maximumFractionDigits: 1 });

/**
 * Porcentaje de variación con signo y flecha: 12 → «▲ +12 %», -5 → «▼ −5 %», 0 → «= 0 %».
 * Si subir es bueno o malo lo decide quien lo muestra (dashboard, 8.1).
 */
export function formatearVariacion(porcentaje) {
  if (estaVacio(porcentaje)) return SIN_DATO;
  const numero = Number(porcentaje);
  if (Number.isNaN(numero)) return SIN_DATO;
  const absoluto = formatoVariacion.format(Math.abs(numero));
  if (absoluto === "0") return "= 0 %";
  if (numero > 0) return `▲ +${absoluto} %`;
  return `▼ −${absoluto} %`;
}

/** 3.4 → «3.4 días». Siempre con un decimal. */
export function formatearDias(dias) {
  if (estaVacio(dias)) return SIN_DATO;
  const numero = Number(dias);
  if (Number.isNaN(numero)) return SIN_DATO;
  return `${formatoUnDecimal.format(numero)} días`;
}

/** Calificación promedio: 4.6 → «4.6 de 5». */
export function formatearCalificacion(promedio) {
  if (estaVacio(promedio)) return SIN_DATO;
  const numero = Number(promedio);
  if (Number.isNaN(numero)) return SIN_DATO;
  return `${formatoUnDecimal.format(numero)} de 5`;
}

/** Número entero con separador de miles: 1250 → «1,250». */
export function formatearEntero(numero) {
  if (estaVacio(numero)) return SIN_DATO;
  const valor = Number(numero);
  if (Number.isNaN(valor)) return SIN_DATO;
  return formatoEntero.format(valor);
}

/**
 * Valor de un indicador del dashboard según su unidad (UnidadEnum del contrato):
 * «ordenes», «mxn», «dias» o «estrellas».
 */
export function formatearIndicador(valor, unidad) {
  switch (unidad) {
    case "mxn":
      return formatearDinero(valor);
    case "dias":
      return formatearDias(valor);
    case "estrellas":
      return formatearCalificacion(valor);
    default:
      return formatearEntero(valor);
  }
}

/** Tamaño de archivo: 5242880 → «5 MB», 1572864 → «1.5 MB», 2048 → «2 KB». */
export function formatearTamanoArchivo(bytes) {
  if (estaVacio(bytes)) return SIN_DATO;
  const numero = Number(bytes);
  if (Number.isNaN(numero)) return SIN_DATO;
  if (numero < 1024 * 1024) return `${formatoEntero.format(Math.max(1, Math.round(numero / 1024)))} KB`;
  return `${formatoVariacion.format(numero / (1024 * 1024))} MB`;
}

// ---------- Textos de las listas de valores ----------
// La API manda el valor y el frontend decide el texto. Salen del contrato,
// salvo los estados de la orden, que usan las etiquetas amables de 2.3.

export const ETIQUETAS_ESTADO_ORDEN = Object.freeze({
  recibido: "Recibido",
  diagnostico: "En diagnóstico",
  revision: "Esperando aprobación",
  arreglando: "En reparación",
  terminado: "Listo para entregar",
  entregado: "Entregado",
  rechazado: "Rechazado",
  devuelto: "Devuelto sin reparar",
});

export const ETIQUETAS_TIPO_EQUIPO = Object.freeze({
  celular: "Celular",
  laptop: "Laptop",
  tablet: "Tablet",
});

export const ETIQUETAS_CATEGORIA_FALLA = Object.freeze({
  pantalla: "Pantalla",
  bateria: "Batería",
  carga: "Carga",
  software: "Software",
  teclado: "Teclado",
  humedad: "Humedad",
  audio: "Audio",
  camara: "Cámara",
  otro: "Otro",
});

export const ETIQUETAS_METODO_PAGO = Object.freeze({
  efectivo: "Efectivo",
  tarjeta: "Tarjeta",
  transferencia: "Transferencia",
});

export const ETIQUETAS_ROL = Object.freeze({
  cliente: "Cliente",
  recepcionista: "Recepcionista",
  tecnico: "Técnico",
  administrador: "Administrador",
});

export const ETIQUETAS_ESPECIALIDAD = Object.freeze({
  celulares: "Celulares",
  laptops_tablets: "Laptops y tablets",
  general: "General",
});

export const ETIQUETAS_MOMENTO_EVIDENCIA = Object.freeze({
  recepcion: "Recepción",
  entrega: "Entrega",
});

export const ETIQUETAS_PRIORIDAD = Object.freeze({
  normal: "Normal",
  urgente: "Urgente",
});

export const ETIQUETAS_ACCION_AUDITORIA = Object.freeze({
  login_correcto: "Inicio de sesión correcto",
  login_fallido: "Inicio de sesión fallido",
  cuenta_bloqueada: "Cuenta bloqueada",
  logout: "Cierre de sesión",
  recuperacion_solicitada: "Recuperación de contraseña solicitada",
  contrasena_cambiada: "Contraseña cambiada",
  usuario_creado: "Usuario creado",
  usuario_editado: "Usuario editado",
  usuario_activado: "Usuario activado",
  usuario_desactivado: "Usuario desactivado",
  precio_cambiado: "Precio cambiado",
  servicio_activado: "Servicio activado",
  servicio_desactivado: "Servicio desactivado",
  reporte_exportado: "Reporte exportado",
});

export const ETIQUETAS_UNIDAD = Object.freeze({
  ordenes: "Órdenes",
  mxn: "Pesos mexicanos",
  dias: "Días",
  estrellas: "Estrellas",
});

function etiquetaDe(tabla, valor) {
  if (estaVacio(valor)) return SIN_DATO;
  return tabla[valor] ?? String(valor);
}

export const etiquetaEstadoOrden = (valor) => etiquetaDe(ETIQUETAS_ESTADO_ORDEN, valor);
export const etiquetaTipoEquipo = (valor) => etiquetaDe(ETIQUETAS_TIPO_EQUIPO, valor);
export const etiquetaCategoriaFalla = (valor) => etiquetaDe(ETIQUETAS_CATEGORIA_FALLA, valor);
export const etiquetaMetodoPago = (valor) => etiquetaDe(ETIQUETAS_METODO_PAGO, valor);
export const etiquetaRol = (valor) => etiquetaDe(ETIQUETAS_ROL, valor);
export const etiquetaEspecialidad = (valor) => etiquetaDe(ETIQUETAS_ESPECIALIDAD, valor);
export const etiquetaMomentoEvidencia = (valor) => etiquetaDe(ETIQUETAS_MOMENTO_EVIDENCIA, valor);
export const etiquetaPrioridad = (valor) => etiquetaDe(ETIQUETAS_PRIORIDAD, valor);
export const etiquetaAccionAuditoria = (valor) => etiquetaDe(ETIQUETAS_ACCION_AUDITORIA, valor);
export const etiquetaUnidad = (valor) => etiquetaDe(ETIQUETAS_UNIDAD, valor);

/** «Activo» o «Inactivo». */
export function etiquetaActivo(activo) {
  return activo ? "Activo" : "Inactivo";
}

/** «Sí» o «No» (por ejemplo, «Acceso al portal» en 7.1). */
export function etiquetaSiNo(valor) {
  return valor ? "Sí" : "No";
}

/**
 * Convierte una tabla de etiquetas en opciones para selectores y grupos:
 * [{ valor: "celular", etiqueta: "Celular" }, …], en el orden del contrato.
 */
export function opcionesDe(tabla) {
  return Object.entries(tabla).map(([valor, etiqueta]) => ({ valor, etiqueta }));
}

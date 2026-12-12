// Fechas del dominio, siempre en hora de México. Dueño: front-arquitecto.
//
// «Hoy» se calcula en America/Mexico_City, no en la zona del navegador
// (documento del frontend 1.1 y 8.1; punto B14 aceptado). Aquí solo hay
// cálculos; el formato de presentación es de Diseño UI (utils/formatos.js).

export const ZONA_HORARIA = "America/Mexico_City";

const formatoDeFecha = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA_HORARIA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const formatoDePartes = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA_HORARIA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
  timeZoneName: "longOffset",
});

const PATRON_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Fecha «AAAA-MM-DD» en hora de México del instante dado (por defecto, ahora). */
export function fechaEnMexico(instante = new Date()) {
  return formatoDeFecha.format(new Date(instante));
}

/** Hoy en hora de México, «AAAA-MM-DD». */
export function hoyEnMexico(ahora = new Date()) {
  return fechaEnMexico(ahora);
}

/** Fecha y hora ISO 8601 con la zona de México: «2026-12-03T10:15:00-06:00». */
export function aIsoMexico(instante = new Date()) {
  const partes = Object.fromEntries(
    formatoDePartes.formatToParts(new Date(instante)).map((p) => [p.type, p.value]),
  );
  const desfase = partes.timeZoneName === "GMT" ? "+00:00" : partes.timeZoneName.slice(3);
  return `${partes.year}-${partes.month}-${partes.day}T${partes.hour}:${partes.minute}:${partes.second}${desfase}`;
}

/** ¿Es un texto «AAAA-MM-DD» de una fecha que existe? */
export function esFechaValida(texto) {
  if (typeof texto !== "string") return false;
  const partes = PATRON_FECHA.exec(texto);
  if (!partes) return false;
  const [, anio, mes, dia] = partes.map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    fecha.getUTCFullYear() === anio &&
    fecha.getUTCMonth() === mes - 1 &&
    fecha.getUTCDate() === dia
  );
}

function aUtc(texto) {
  const [anio, mes, dia] = texto.split("-").map(Number);
  return Date.UTC(anio, mes - 1, dia);
}

function deUtc(milisegundos) {
  return new Date(milisegundos).toISOString().slice(0, 10);
}

/** Suma días a una fecha «AAAA-MM-DD». */
export function sumarDias(texto, dias) {
  return deUtc(aUtc(texto) + dias * 86_400_000);
}

/** Días de «desde» a «hasta» (positivo si «hasta» es posterior). */
export function diasEntre(desde, hasta) {
  return Math.round((aUtc(hasta) - aUtc(desde)) / 86_400_000);
}

/** Primer día del mes de una fecha «AAAA-MM-DD». */
export function primerDiaDelMes(texto) {
  return `${texto.slice(0, 7)}-01`;
}

/** Primer día del año de una fecha «AAAA-MM-DD». */
export function primerDiaDelAnio(texto) {
  return `${texto.slice(0, 4)}-01-01`;
}

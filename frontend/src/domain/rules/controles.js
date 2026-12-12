// Controles, normalizadores, patrones y mensajes de los formularios.
// Dueño: front-arquitecto.
//
// Las tablas de formularios (documento del frontend, sección 6) usan estos
// controles. «archivo» se agregó por el documento del frontend (sección 9): lleva
// su máximo en bytes y los formatos aceptados.

/** Controles de la columna «control» de la sección 6. */
export const CONTROLES = Object.freeze({
  texto: "texto",
  contrasena: "contrasena",
  correo: "correo",
  area: "area",
  numero: "numero",
  fecha: "fecha",
  opciones: "opciones", // pocas opciones a la vista (radios o estrellas)
  selector: "selector", // lista desplegable, con o sin búsqueda
  casilla: "casilla", // una casilla (interruptor) o un grupo de casillas
  archivo: "archivo", // con «maximo» en bytes y «formatos» aceptados
});

/** Tamaño máximo de una foto de evidencia: 5 MB = 5 242 880 bytes (decisión A4). */
export const MAXIMO_BYTES_EVIDENCIA = 5 * 1024 * 1024;

/** Formatos aceptados de una foto de evidencia (6.16). */
export const FORMATOS_EVIDENCIA = Object.freeze(["image/jpeg", "image/png"]);

// ---------------------------------------------------------------- Normalizadores

/** Normalizadores de la sección 6. «recortar» va siempre en los textos. */
export const NORMALIZADORES = Object.freeze({
  recortar: (valor) => (typeof valor === "string" ? valor.trim() : valor),
  minusculas: (valor) => (typeof valor === "string" ? valor.toLowerCase() : valor),
  mayusculas: (valor) => (typeof valor === "string" ? valor.toUpperCase() : valor),
  /** Teléfono: acepta espacios, guiones y paréntesis y deja solo los dígitos. */
  soloDigitos: (valor) => (typeof valor === "string" ? valor.replace(/\D/g, "") : valor),
});

/** Aplica una lista de normalizadores, en orden. */
export function normalizar(valor, nombres = []) {
  return nombres.reduce((actual, nombre) => {
    const normalizador = NORMALIZADORES[nombre];
    if (!normalizador) throw new Error(`Normalizador desconocido: ${nombre}`);
    return normalizador(actual);
  }, valor);
}

// ---------------------------------------------------------------- Patrones (del contrato)

/** Cliente.nombreCompleto: letras, acentos, ü, ñ, espacios, punto y apóstrofo. */
export const PATRON_NOMBRE_COMPLETO = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ .']+$/;
/** Usuario.nombre y apellidos: letras, acentos, ü, ñ y espacios. */
export const PATRON_NOMBRE_PERSONA = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]+$/;
/** Usuario.usuario: minúsculas, dígitos, punto y guion bajo. */
export const PATRON_USUARIO = /^[a-z0-9._]+$/;
/** Equipo.numeroSerie: letras, dígitos y guiones. */
export const PATRON_NUMERO_SERIE = /^[A-Za-z0-9-]+$/;
/** Teléfono de México: 10 dígitos. */
export const PATRON_TELEFONO = /^\d{10}$/;
/** Correo: forma básica nombre@dominio.ext. El backend valida además que sea único. */
export const PATRON_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ---------------------------------------------------------------- Mensajes genéricos

/** Mensajes genéricos. Donde la sección 6 pide otro, el campo lo declara. */
export const MENSAJES = Object.freeze({
  obligatorio: () => "Este campo es obligatorio.",
  minimoTexto: (n) => `Escribe al menos ${n} caracteres.`,
  maximoTexto: (n) => `Escribe como máximo ${n} caracteres.`,
  longitudExacta: (n) => `Escribe exactamente ${n} caracteres.`,
  telefono: () => "Escribe un teléfono de 10 dígitos.",
  correo: () => "Escribe un correo válido, por ejemplo nombre@correo.com.",
  numero: () => "Escribe un número válido.",
  entero: () => "Escribe un número entero.",
  minimoNumero: (n) => `El valor mínimo es ${n}.`,
  maximoNumero: (n) => `El valor máximo es ${n}.`,
  decimales: (n) => `Usa como máximo ${n} decimales.`,
  fecha: () => "Escribe una fecha válida.",
  fechaNoAnteriorAHoy: () => "La fecha no puede ser anterior a hoy.",
  fechaNoPosteriorAHoy: () => "La fecha no puede ser posterior a hoy.",
  opcion: () => "Elige una opción válida.",
  archivoFormato: () => "Solo se aceptan fotos JPG o PNG.",
  archivoTamano: (bytes) =>
    `La foto pesa más de ${Math.round(bytes / (1024 * 1024))} MB. Elige una más ligera.`,
  noSoloNumeros: () => "La contraseña no puede tener solo números.",
});

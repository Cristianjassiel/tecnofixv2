// Motor de validación de los formularios. Dueño: front-arquitecto.
//
// Recibe la definición de un formulario (formularios.js) y los valores que
// capturó la pantalla, y devuelve:
//   { valido, errores: { campo: mensaje }, datos: { campo: valorNormalizado } }
// «datos» ya está listo para mandarse a la API: textos normalizados, números
// como número, ids como entero y los vacíos opcionales como pide el contrato
// ("" en texto libre, null en opciones y referencias; contratos.md, sección 1).
//
// Definición de un campo (todas las claves salen de las columnas de la sección 6):
//   campo, etiqueta, control, obligatorio, minimo, maximo, placeholder, ayuda,
//   y además:
//   - normalizar: nombres de NORMALIZADORES, en orden.
//   - patron y mensajePatron; mensajeLongitud (reemplaza los de longitud).
//   - tipoValor: «texto», «decimal», «entero», «id», «ids», «opcion», «booleano»,
//     «fecha» o «archivo» (por defecto, según el control).
//   - opciones: valores válidos («opcion»). decimales: máximo de decimales.
//   - noSoloNumeros: la contraseña no puede tener solo números.
//   - minimo/maximo en «fecha»: "hoy". En «archivo»: «maximo» en bytes y «formatos».
//   - vacio: valor cuando el campo opcional queda vacío. porDefecto: valor inicial.
//   - obligatorioSi(valores) y visibleSi(valores): reglas cruzadas de presencia.
//   - soloAlCrear: el campo no existe al editar (por ejemplo, usuario y contraseña).

import { CONTROLES, MENSAJES, PATRON_CORREO, normalizar } from "./controles.js";
import { esFechaValida, hoyEnMexico } from "./fechas.js";

const TIPO_POR_CONTROL = {
  [CONTROLES.texto]: "texto",
  [CONTROLES.contrasena]: "texto",
  [CONTROLES.correo]: "texto",
  [CONTROLES.area]: "texto",
  [CONTROLES.numero]: "decimal",
  [CONTROLES.fecha]: "fecha",
  [CONTROLES.opciones]: "opcion",
  [CONTROLES.selector]: "opcion",
  [CONTROLES.casilla]: "booleano",
  [CONTROLES.archivo]: "archivo",
};

/** Tipo de valor de un campo. */
export function tipoDeValor(definicion) {
  return definicion.tipoValor ?? TIPO_POR_CONTROL[definicion.control] ?? "texto";
}

/** ¿El valor cuenta como vacío? */
export function esVacio(valor) {
  return (
    valor === undefined ||
    valor === null ||
    valor === "" ||
    (Array.isArray(valor) && valor.length === 0)
  );
}

function valorVacio(definicion) {
  if ("vacio" in definicion) return definicion.vacio;
  const tipo = tipoDeValor(definicion);
  if (tipo === "texto") return "";
  if (tipo === "ids") return [];
  return null;
}

/** ¿El campo aplica con estos valores y en este modo? */
export function esAplicable(definicion, valores = {}, { modo = "crear" } = {}) {
  if (definicion.soloAlCrear && modo !== "crear") return false;
  if (definicion.visibleSi && !definicion.visibleSi(valores)) return false;
  return true;
}

/** ¿El campo es obligatorio con estos valores? */
export function esObligatorio(definicion, valores = {}) {
  return Boolean(definicion.obligatorio || definicion.obligatorioSi?.(valores));
}

function contarDecimales(texto) {
  const punto = texto.indexOf(".");
  return punto === -1 ? 0 : texto.length - punto - 1;
}

function leerNumero(valor) {
  if (typeof valor === "number") {
    return Number.isFinite(valor) ? { numero: valor, texto: String(valor) } : null;
  }
  if (typeof valor !== "string") return null;
  const texto = valor.trim();
  if (!/^-?\d+(\.\d+)?$/.test(texto)) return null;
  return { numero: Number(texto), texto };
}

function leerEntero(valor) {
  const leido = leerNumero(valor);
  if (!leido || !Number.isInteger(leido.numero)) return null;
  return leido.numero;
}

/**
 * Valida un campo. Devuelve { valor, error } con el valor ya normalizado.
 * No decide si el campo aplica: eso lo hace validarFormulario.
 */
export function validarCampo(definicion, valorCrudo, contexto = {}) {
  const valores = contexto.valores ?? {};
  const hoy = contexto.hoy ?? hoyEnMexico();
  const tipo = tipoDeValor(definicion);
  let valor = valorCrudo;

  if (tipo === "texto" && typeof valor === "string") {
    valor = normalizar(valor, definicion.normalizar ?? []);
  }

  if (esVacio(valor)) {
    if (esObligatorio(definicion, valores)) {
      return { valor: valorVacio(definicion), error: MENSAJES.obligatorio() };
    }
    return { valor: tipo === "booleano" ? (definicion.porDefecto ?? false) : valorVacio(definicion), error: null };
  }

  switch (tipo) {
    case "texto": {
      if (typeof valor !== "string") return { valor, error: MENSAJES.opcion() };
      const { minimo, maximo } = definicion;
      if (minimo !== undefined && valor.length < minimo) {
        return {
          valor,
          error:
            definicion.mensajeLongitud ??
            (minimo === maximo ? MENSAJES.longitudExacta(minimo) : MENSAJES.minimoTexto(minimo)),
        };
      }
      if (maximo !== undefined && valor.length > maximo) {
        return {
          valor,
          error:
            definicion.mensajeLongitud ??
            (minimo === maximo ? MENSAJES.longitudExacta(maximo) : MENSAJES.maximoTexto(maximo)),
        };
      }
      if (definicion.control === CONTROLES.correo && !PATRON_CORREO.test(valor)) {
        return { valor, error: MENSAJES.correo() };
      }
      if (definicion.patron && !definicion.patron.test(valor)) {
        return { valor, error: definicion.mensajePatron ?? MENSAJES.opcion() };
      }
      if (definicion.noSoloNumeros && /^\d+$/.test(valor)) {
        return { valor, error: MENSAJES.noSoloNumeros() };
      }
      return { valor, error: null };
    }

    case "decimal":
    case "entero": {
      const leido = leerNumero(valor);
      if (!leido) return { valor, error: MENSAJES.numero() };
      if (tipo === "entero" && !Number.isInteger(leido.numero)) {
        return { valor, error: MENSAJES.entero() };
      }
      if (
        definicion.decimales !== undefined &&
        contarDecimales(leido.texto) > definicion.decimales
      ) {
        return { valor, error: MENSAJES.decimales(definicion.decimales) };
      }
      if (definicion.minimo !== undefined && leido.numero < definicion.minimo) {
        return { valor: leido.numero, error: MENSAJES.minimoNumero(definicion.minimo) };
      }
      if (definicion.maximo !== undefined && leido.numero > definicion.maximo) {
        return { valor: leido.numero, error: MENSAJES.maximoNumero(definicion.maximo) };
      }
      return { valor: leido.numero, error: null };
    }

    case "id": {
      const entero = leerEntero(valor);
      if (entero === null || entero < 1) return { valor, error: MENSAJES.opcion() };
      return { valor: entero, error: null };
    }

    case "ids": {
      const lista = Array.isArray(valor) ? valor : [valor];
      const enteros = lista.map(leerEntero);
      if (enteros.some((entero) => entero === null || entero < 1)) {
        return { valor, error: MENSAJES.opcion() };
      }
      return { valor: [...new Set(enteros)], error: null };
    }

    case "opcion": {
      const opciones = definicion.opciones ?? [];
      const lista = definicion.multiple ? (Array.isArray(valor) ? valor : [valor]) : [valor];
      if (lista.some((elemento) => !opciones.includes(elemento))) {
        return { valor, error: MENSAJES.opcion() };
      }
      return { valor: definicion.multiple ? [...new Set(lista)] : valor, error: null };
    }

    case "booleano": {
      if (valor === true || valor === "true") return { valor: true, error: null };
      if (valor === false || valor === "false") return { valor: false, error: null };
      return { valor, error: MENSAJES.opcion() };
    }

    case "fecha": {
      if (!esFechaValida(valor)) return { valor, error: MENSAJES.fecha() };
      if (definicion.minimo === "hoy" && valor < hoy) {
        return { valor, error: MENSAJES.fechaNoAnteriorAHoy() };
      }
      if (definicion.maximo === "hoy" && valor > hoy) {
        return { valor, error: MENSAJES.fechaNoPosteriorAHoy() };
      }
      return { valor, error: null };
    }

    case "archivo": {
      if (typeof valor !== "object" || typeof valor.size !== "number") {
        return { valor, error: MENSAJES.obligatorio() };
      }
      if (definicion.formatos && !definicion.formatos.includes(valor.type)) {
        return { valor, error: MENSAJES.archivoFormato() };
      }
      if (definicion.maximo !== undefined && valor.size > definicion.maximo) {
        return { valor, error: MENSAJES.archivoTamano(definicion.maximo) };
      }
      return { valor, error: null };
    }

    default:
      throw new Error(`Tipo de valor desconocido: ${tipo}`);
  }
}

/**
 * Valida un formulario completo.
 * @param {{campos: Object[], reglasCruzadas?: Function[]}} formulario
 * @param {Object} valores  Lo que capturó la pantalla.
 * @param {{modo?: "crear"|"editar", hoy?: string, parcial?: boolean}} [contexto]
 *   - modo: «editar» quita los campos soloAlCrear.
 *   - hoy: fecha de hoy «AAAA-MM-DD» (por defecto, hoy en México).
 *   - parcial: solo valida los campos que vienen en «valores» (edición con PATCH).
 */
export function validarFormulario(formulario, valores = {}, contexto = {}) {
  const modo = contexto.modo ?? "crear";
  const hoy = contexto.hoy ?? hoyEnMexico();
  const errores = {};
  const datos = {};

  for (const definicion of formulario.campos) {
    if (!esAplicable(definicion, valores, { modo })) continue;
    if (contexto.parcial && !(definicion.campo in valores)) continue;
    const { valor, error } = validarCampo(definicion, valores[definicion.campo], {
      valores,
      hoy,
    });
    if (error) errores[definicion.campo] = error;
    else datos[definicion.campo] = valor;
  }

  for (const regla of formulario.reglasCruzadas ?? []) {
    const resultado = regla(datos, { modo, hoy, valores });
    for (const [campo, mensaje] of Object.entries(resultado ?? {})) {
      if (!errores[campo]) errores[campo] = mensaje;
      delete datos[campo];
    }
  }

  return { valido: Object.keys(errores).length === 0, errores, datos };
}

/** Valores iniciales de un formulario (porDefecto de cada campo). */
export function valoresIniciales(formulario, contexto = {}) {
  const hoy = contexto.hoy ?? hoyEnMexico();
  const valores = {};
  for (const definicion of formulario.campos) {
    const porDefecto =
      typeof definicion.porDefecto === "function"
        ? definicion.porDefecto({ hoy })
        : definicion.porDefecto;
    valores[definicion.campo] = porDefecto ?? (tipoDeValor(definicion) === "ids" ? [] : "");
  }
  return valores;
}

/** Busca la definición de un campo. */
export function campoDe(formulario, nombre) {
  return formulario.campos.find((definicion) => definicion.campo === nombre);
}

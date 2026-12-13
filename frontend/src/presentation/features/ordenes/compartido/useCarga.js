// Carga de datos con estado de carga, error y recarga. Dueño: front-flujo-ordenes.
//
// Las pantallas del flujo piden todo por los casos de uso y vuelven a pedirlo
// después de cada acción (ficha 10.2: nada se actualiza «a mano» en memoria).
//
//   const { estado, datos, error, recargar } = useCarga(() => ordenes.obtenerOrden(folio), [folio]);
//   estado: "cargando" | "listo" | "error"
//
// recargar() vuelve a pedir los datos sin quitar los que ya se ven (para que la
// pantalla no parpadee después de una acción) y devuelve una promesa.

import { useCallback, useEffect, useRef, useState } from "react";

export const ESTADOS_DE_CARGA = Object.freeze({
  cargando: "cargando",
  listo: "listo",
  error: "error",
});

export function useCarga(cargar, dependencias = []) {
  const [estado, setEstado] = useState(ESTADOS_DE_CARGA.cargando);
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const consulta = useRef(0);
  const funcion = useRef(cargar);
  funcion.current = cargar;

  const ejecutar = useCallback(async ({ conservar = false } = {}) => {
    const numero = ++consulta.current;
    if (!conservar) {
      setEstado(ESTADOS_DE_CARGA.cargando);
      setError(null);
    }
    try {
      const resultado = await funcion.current();
      if (numero !== consulta.current) return resultado;
      setDatos(resultado);
      setError(null);
      setEstado(ESTADOS_DE_CARGA.listo);
      return resultado;
    } catch (fallo) {
      if (numero !== consulta.current) return undefined;
      setError(fallo);
      setEstado(ESTADOS_DE_CARGA.error);
      return undefined;
    }
  }, []);

  useEffect(() => {
    ejecutar();
    // Las dependencias las decide quien llama (por ejemplo, el folio o los filtros).
  }, dependencias);

  // Si la pantalla se desmonta, las respuestas que lleguen después se ignoran.
  useEffect(() => () => {
    consulta.current += 1;
  }, []);

  const recargar = useCallback(() => ejecutar({ conservar: true }), [ejecutar]);
  const reintentar = useCallback(() => ejecutar(), [ejecutar]);

  return { estado, datos, error, recargar, reintentar };
}

// Cuenta regresiva del bloqueo de P1. Dueño: front-autenticacion.
// Vive solo en P1 (ficha de autenticación) y solo en memoria: si la persona
// recarga, el siguiente intento vuelve a recibir el 429 con el tiempo que falta.

import { useEffect, useState } from "react";

import { segundosRestantes } from "./errores.js";

/**
 * Segundos que faltan hasta «hastaMs». Se actualiza cada segundo y deja de
 * contar al llegar a cero.
 * @param {number|null} hastaMs  Instante en milisegundos, o null si no hay espera.
 * @param {() => number} [reloj]
 */
export function useCuentaRegresiva(hastaMs, reloj = Date.now) {
  const [restantes, setRestantes] = useState(() => segundosRestantes(hastaMs, reloj()));

  useEffect(() => {
    setRestantes(segundosRestantes(hastaMs, reloj()));
    if (!hastaMs) return undefined;
    const intervalo = setInterval(() => {
      const faltan = segundosRestantes(hastaMs, reloj());
      setRestantes(faltan);
      if (faltan <= 0) clearInterval(intervalo);
    }, 1000);
    return () => clearInterval(intervalo);
  }, [hastaMs, reloj]);

  return restantes;
}

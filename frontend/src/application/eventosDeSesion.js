// Aviso de sesión vencida. Dueño: front-arquitecto.
//
// Cuando cualquier operación recibe 401 SESION_EXPIRADA (técnico 5.4), se avisa
// a quien esté suscrito. Autenticación se suscribe con
// casosDeUso.sesion.alExpirarSesion(funcion) y manda a /login conservando la
// ruta de regreso (documento del frontend, sección 9, Integrador API).
// Solo SESION_EXPIRADA dispara el aviso: CREDENCIALES_INVALIDAS (login) no.

export function crearEventosDeSesion() {
  const suscriptores = new Set();
  return {
    /** Suscribe una función. Devuelve la función para cancelar la suscripción. */
    suscribir(funcion) {
      suscriptores.add(funcion);
      return () => suscriptores.delete(funcion);
    },
    /** Avisa a todos los suscriptores. Un suscriptor que falla no detiene a los demás. */
    emitirSesionExpirada(error) {
      for (const funcion of suscriptores) {
        try {
          funcion(error);
        } catch (falla) {
          console.error("Falló un aviso de sesión vencida.", falla);
        }
      }
    },
  };
}

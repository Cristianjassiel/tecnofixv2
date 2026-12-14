// Registro en la consola de los 405. Dueño: front-integrador-api.
//
// Un 405 significa que la ruta no atiende ese método: es un error de
// programación del frontend, no del usuario (documento del frontend, sección 9).
// Se anota en la consola y el error sigue tal cual, con el mensaje de la API y
// sin reintento. Solo se anotan el método y la ruta, nunca los datos enviados.

const METODO_NO_PERMITIDO = 405;

/** Operación del cliente HTTP → método de la petición. */
const METODO_HTTP = Object.freeze({
  get: "GET",
  post: "POST",
  patch: "PATCH",
  eliminar: "DELETE",
  enviarFormulario: "POST",
  descargar: "GET",
});

/** Envuelve el cliente HTTP: mismas operaciones, con los 405 anotados. */
export function conRegistroDeMetodoNoPermitido(clienteHttp) {
  const operaciones = Object.entries(METODO_HTTP).map(([operacion, metodo]) => [
    operacion,
    async (ruta, ...resto) => {
      try {
        return await clienteHttp[operacion](ruta, ...resto);
      } catch (error) {
        if (error?.estadoHttp === METODO_NO_PERMITIDO) {
          console.error(`La API no atiende ${metodo} ${ruta} (405). Es un error de programación del frontend.`);
        }
        throw error;
      }
    },
  ]);
  return Object.freeze(Object.fromEntries(operaciones));
}

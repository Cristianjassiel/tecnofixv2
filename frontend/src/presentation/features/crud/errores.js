// Mensaje para la persona a partir de un error de la API. Dueño: front-crud.

export function mensajeError(error) {
  const codigo = error?.codigo ?? error?.status ?? error?.estadoHttp;
  if (codigo === 401 || codigo === "SESION_EXPIRADA") return "Tu sesión terminó. Vuelve a iniciar sesión.";
  if (codigo === 403 || codigo === "SIN_PERMISO") return "No tienes permiso para realizar esta operación.";
  if (codigo === 409 || codigo === "CONFLICTO") return error?.message ?? error?.mensaje ?? "No se puede completar porque el registro tiene información relacionada.";
  if (codigo === 400 || codigo === "VALIDACION") return error?.message ?? error?.mensaje ?? "Revisa los campos señalados.";
  return error?.message ?? error?.mensaje ?? "No se pudo completar la operación. Inténtalo de nuevo.";
}

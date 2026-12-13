// Une clases de Tailwind ignorando las vacías. Dueño: front-diseno-ui.
export function clases(...lista) {
  return lista.filter(Boolean).join(" ");
}

// Estados de la orden (2.3): ícono y clases de color de cada estado.
// Dueño: front-diseno-ui. Los textos están en src/utils/formatos.js.
// Las clases van escritas completas para que Tailwind las encuentre.

export const ESTILOS_ESTADO_ORDEN = Object.freeze({
  recibido: {
    icono: "move_to_inbox",
    insignia: "bg-estado-recibido-fondo text-estado-recibido-texto",
    marca: "bg-estado-recibido-fondo text-estado-recibido-texto border-estado-recibido-texto",
  },
  diagnostico: {
    icono: "troubleshoot",
    insignia: "bg-estado-diagnostico-fondo text-estado-diagnostico-texto",
    marca: "bg-estado-diagnostico-fondo text-estado-diagnostico-texto border-estado-diagnostico-texto",
  },
  revision: {
    icono: "request_quote",
    insignia: "bg-estado-revision-fondo text-estado-revision-texto",
    marca: "bg-estado-revision-fondo text-estado-revision-texto border-estado-revision-texto",
  },
  arreglando: {
    icono: "build",
    insignia: "bg-estado-arreglando-fondo text-estado-arreglando-texto",
    marca: "bg-estado-arreglando-fondo text-estado-arreglando-texto border-estado-arreglando-texto",
  },
  terminado: {
    icono: "task_alt",
    insignia: "bg-estado-terminado-fondo text-estado-terminado-texto",
    marca: "bg-estado-terminado-fondo text-estado-terminado-texto border-estado-terminado-texto",
  },
  entregado: {
    icono: "handshake",
    insignia: "bg-estado-entregado-fondo text-estado-entregado-texto",
    marca: "bg-estado-entregado-fondo text-estado-entregado-texto border-estado-entregado-texto",
  },
  rechazado: {
    icono: "cancel",
    insignia: "bg-estado-rechazado-fondo text-estado-rechazado-texto",
    marca: "bg-estado-rechazado-fondo text-estado-rechazado-texto border-estado-rechazado-texto",
  },
  devuelto: {
    icono: "assignment_return",
    insignia: "bg-estado-devuelto-fondo text-estado-devuelto-texto",
    marca: "bg-estado-devuelto-fondo text-estado-devuelto-texto border-estado-devuelto-texto",
  },
});

/** Respaldo para un valor que el frontend no conoce: neutral, con el valor como texto. */
export const ESTILO_ESTADO_DESCONOCIDO = Object.freeze({
  icono: "info",
  insignia: "bg-neutral-suave text-neutral-fuerte",
  marca: "bg-neutral-suave text-neutral-fuerte border-neutral-fuerte",
});

export function estiloEstadoOrden(estado) {
  return ESTILOS_ESTADO_ORDEN[estado] ?? ESTILO_ESTADO_DESCONOCIDO;
}

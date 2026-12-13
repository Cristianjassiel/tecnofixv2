// Línea de tiempo del historial de la orden (F3 y F7). Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/linea-de-tiempo.md
//
// eventos: EventoHistorial del contrato
//   { id, estadoAnterior, estadoNuevo, usuario: { id, nombre }, fecha, comentario }
// Se muestran en el orden recibido (la pantalla decide el orden).
// variante "personal": quién hizo el cambio y el estado anterior.
// variante "cliente": lenguaje sencillo, sin nombres del personal. «textoCliente(evento)»
// permite a la pantalla poner su frase («Tu equipo está en reparación»).

import { formatearFechaHora, formatearRelativo, etiquetaEstadoOrden } from "../../../../utils/formatos.js";
import { EstadoVacio } from "../EstadoVacio.jsx";
import Icono from "../Icono.jsx";
import { clases } from "../clases.js";
import BadgeEstado from "./BadgeEstado.jsx";
import { estiloEstadoOrden } from "./estadosOrden.js";

export default function LineaDeTiempo({ eventos = [], variante = "personal", textoCliente, ahora, className }) {
  if (!eventos.length) {
    return <EstadoVacio icono="history" titulo="Sin movimientos" mensaje="Aquí aparecerá cada cambio de la orden." nivelTitulo={3} />;
  }

  return (
    <ol className={clases("flex flex-col", className)}>
      {eventos.map((evento, indice) => {
        const estilo = estiloEstadoOrden(evento.estadoNuevo);
        const ultimo = indice === eventos.length - 1;
        return (
          <li key={evento.id ?? indice} className="relative flex gap-3 pb-6 last:pb-0">
            {!ultimo && <span aria-hidden="true" className="absolute top-10 bottom-0 left-4 w-0.5 -translate-x-1/2 bg-borde" />}
            <span
              aria-hidden="true"
              className={clases("relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border", estilo.marca)}
            >
              <Icono nombre={estilo.icono} tamano="sm" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1 pt-0.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                {variante === "cliente" && textoCliente ? (
                  <p className="font-semibold text-texto">{textoCliente(evento)}</p>
                ) : (
                  <BadgeEstado estado={evento.estadoNuevo} />
                )}
                {variante === "personal" && evento.estadoAnterior && (
                  <span className="text-sm text-texto-secundario">
                    <span className="sr-only">Antes: </span>
                    <span aria-hidden="true">desde </span>
                    {etiquetaEstadoOrden(evento.estadoAnterior)}
                  </span>
                )}
              </div>
              <p className="text-sm text-texto-secundario">
                <time dateTime={evento.fecha} title={formatearFechaHora(evento.fecha)}>
                  {formatearRelativo(evento.fecha, ahora)}
                </time>
                <span className="sr-only">, {formatearFechaHora(evento.fecha)}</span>
                {variante === "personal" && evento.usuario?.nombre && <> · {evento.usuario.nombre}</>}
              </p>
              {evento.comentario && (
                <p className="rounded-md bg-fondo px-3 py-2 text-sm whitespace-pre-line text-texto">{evento.comentario}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// Selector con búsqueda (cliente, equipo, servicio). Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/selector-con-busqueda.md
//
// Patrón «combobox» de WAI-ARIA 1.2 con lista emergente:
// - Escribir busca (con retraso) y abre la lista; flechas arriba y abajo recorren;
//   Enter elige; Escape cierra (y, si ya estaba cerrada, limpia lo escrito); Tab sale.
// - Escribir después de elegir quita la selección: el campo solo muestra lo elegido.
// - «buscar(texto)» puede ser asíncrona (casos de uso del arquitecto) y devuelve
//   [{ valor, etiqueta, detalle? }]. Sin «buscar», filtra «opciones» en memoria,
//   sin importar mayúsculas ni acentos.
// - «accionExtra» agrega al final de la lista una acción como «Nuevo cliente» (F1).
// valor: la opción elegida ({ valor, etiqueta, detalle? }) o null. alCambiar(opción | null).

import { useEffect, useId, useRef, useState } from "react";

import EnvolturaCampo, { CLASES_CONTROL, idsDescripcion } from "../EnvolturaCampo.jsx";
import { Puntos } from "../Cargando.jsx";
import Icono from "../Icono.jsx";
import { clases } from "../clases.js";

function normalizar(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

export default function SelectorConBusqueda({
  etiqueta,
  id,
  valor = null,
  alCambiar,
  buscar,
  opciones,
  retraso = 300,
  minimoCaracteres = 0,
  placeholder,
  obligatorio = false,
  ayuda,
  error,
  disabled = false,
  textoSinResultados = "No hay resultados.",
  accionExtra,
  className,
}) {
  const idGenerado = useId();
  const idCampo = id ?? idGenerado;
  const idLista = `${idCampo}-lista`;
  const [texto, setTexto] = useState(valor?.etiqueta ?? "");
  const [abierto, setAbierto] = useState(false);
  const [resultados, setResultados] = useState([]);
  const [activo, setActivo] = useState(-1);
  const [buscando, setBuscando] = useState(false);
  const [falloBusqueda, setFalloBusqueda] = useState(false);
  const consulta = useRef(0);
  const lista = useRef(null);
  const entrada = useRef(null);

  // Si la selección cambia desde fuera, el texto la refleja.
  useEffect(() => {
    if (!abierto) setTexto(valor?.etiqueta ?? "");
  }, [valor, abierto]);

  // Búsqueda con retraso.
  useEffect(() => {
    if (!abierto) return undefined;
    const termino = texto.trim();
    if (termino.length < minimoCaracteres) {
      setResultados([]);
      return undefined;
    }
    const numero = ++consulta.current;
    const temporizador = setTimeout(
      async () => {
        if (!buscar) {
          const buscado = normalizar(termino);
          setResultados(
            (opciones ?? []).filter((opcion) =>
              normalizar(`${opcion.etiqueta} ${opcion.detalle ?? ""}`).includes(buscado),
            ),
          );
          return;
        }
        setBuscando(true);
        setFalloBusqueda(false);
        try {
          const encontrados = await buscar(termino);
          if (numero === consulta.current) setResultados(encontrados ?? []);
        } catch {
          if (numero === consulta.current) {
            setResultados([]);
            setFalloBusqueda(true);
          }
        } finally {
          if (numero === consulta.current) setBuscando(false);
        }
      },
      buscar ? retraso : 0,
    );
    return () => clearTimeout(temporizador);
  }, [texto, abierto, buscar, opciones, retraso, minimoCaracteres]);

  useEffect(() => {
    setActivo(-1);
  }, [resultados]);

  useEffect(() => {
    if (activo < 0) return;
    lista.current?.querySelector(`[data-indice="${activo}"]`)?.scrollIntoView?.({ block: "nearest" });
  }, [activo]);

  const totalElementos = resultados.length + (accionExtra ? 1 : 0);
  const idActivo = activo >= 0 ? `${idCampo}-opcion-${activo}` : undefined;

  function elegir(opcion) {
    alCambiar?.(opcion);
    setTexto(opcion?.etiqueta ?? "");
    setAbierto(false);
  }

  function activar(indice) {
    if (indice < resultados.length) {
      elegir(resultados[indice]);
    } else if (accionExtra) {
      setAbierto(false);
      accionExtra.alActivar?.(texto.trim());
    }
  }

  function alTeclear(evento) {
    switch (evento.key) {
      case "ArrowDown":
        evento.preventDefault();
        if (!abierto) {
          setAbierto(true);
          return;
        }
        setActivo((actual) => (totalElementos ? (actual + 1) % totalElementos : -1));
        break;
      case "ArrowUp":
        evento.preventDefault();
        if (!abierto) return;
        setActivo((actual) => (totalElementos ? (actual <= 0 ? totalElementos - 1 : actual - 1) : -1));
        break;
      case "Enter":
        if (abierto && activo >= 0) {
          evento.preventDefault();
          activar(activo);
        }
        break;
      case "Escape":
        if (abierto) {
          evento.preventDefault();
          setAbierto(false);
          setTexto(valor?.etiqueta ?? "");
        } else if (texto) {
          evento.preventDefault();
          setTexto("");
          if (valor) alCambiar?.(null);
        }
        break;
      default:
        break;
    }
  }

  const mensajeEstado = !abierto
    ? ""
    : buscando
      ? "Buscando…"
      : falloBusqueda
        ? "No se pudo buscar. Intenta de nuevo."
        : texto.trim().length < minimoCaracteres
          ? `Escribe al menos ${minimoCaracteres} caracteres.`
          : resultados.length
            ? `${resultados.length} ${resultados.length === 1 ? "resultado" : "resultados"}.`
            : textoSinResultados;

  return (
    <EnvolturaCampo id={idCampo} etiqueta={etiqueta} obligatorio={obligatorio} ayuda={ayuda} error={error} className={className}>
      <div className="relative">
        <Icono
          nombre="search"
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texto-secundario"
        />
        <input
          ref={entrada}
          id={idCampo}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={abierto}
          aria-controls={idLista}
          aria-activedescendant={abierto ? idActivo : undefined}
          aria-required={obligatorio || undefined}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={idsDescripcion(idCampo, { ayuda, error })}
          disabled={disabled}
          value={texto}
          placeholder={placeholder}
          onChange={(evento) => {
            setTexto(evento.target.value);
            setAbierto(true);
            if (valor) alCambiar?.(null);
          }}
          onFocus={() => {
            if (!valor && minimoCaracteres === 0) setAbierto(true);
          }}
          onClick={() => setAbierto(true)}
          onBlur={() => {
            setAbierto(false);
            setTexto(valor?.etiqueta ?? "");
          }}
          onKeyDown={alTeclear}
          className={clases(CLASES_CONTROL, "min-h-(--alto-control) pr-11 pl-10")}
        />
        {valor && !disabled && (
          <button
            type="button"
            onMouseDown={(evento) => evento.preventDefault()}
            onClick={() => {
              alCambiar?.(null);
              setTexto("");
              entrada.current?.focus();
            }}
            className="absolute top-1/2 right-1 flex size-9 -translate-y-1/2 items-center justify-center rounded-md text-texto-secundario hover:bg-neutral-suave hover:text-texto"
          >
            <Icono nombre="close" />
            <span className="sr-only">Quitar {valor.etiqueta}</span>
          </button>
        )}

        <ul
          ref={lista}
          id={idLista}
          role="listbox"
          aria-label={etiqueta}
          hidden={!abierto}
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-lg border border-borde bg-superficie py-1 shadow-md animate-aparecer"
        >
          {resultados.map((opcion, indice) => {
            const seleccionada = valor?.valor === opcion.valor;
            return (
              <li
                key={opcion.valor}
                id={`${idCampo}-opcion-${indice}`}
                data-indice={indice}
                role="option"
                aria-selected={seleccionada}
                onMouseDown={(evento) => evento.preventDefault()}
                onClick={() => elegir(opcion)}
                onMouseMove={() => setActivo(indice)}
                className={clases(
                  "flex cursor-pointer items-start gap-2 px-3 py-2",
                  indice === activo ? "bg-primario-suave" : "hover:bg-fondo",
                )}
              >
                <Icono nombre="check" className={clases("mt-0.5 text-primario", !seleccionada && "invisible")} />
                <span className="flex min-w-0 flex-col">
                  <span className={clases("text-base text-texto", seleccionada && "font-semibold")}>{opcion.etiqueta}</span>
                  {opcion.detalle && <span className="text-sm text-texto-secundario">{opcion.detalle}</span>}
                </span>
              </li>
            );
          })}
          {mensajeEstado && !resultados.length && (
            <li role="presentation" className="flex items-center gap-2 px-3 py-2 text-sm text-texto-secundario">
              {buscando && <Puntos className="text-primario" />}
              {mensajeEstado}
            </li>
          )}
          {accionExtra && (
            <li
              id={`${idCampo}-opcion-${resultados.length}`}
              data-indice={resultados.length}
              role="option"
              aria-selected={false}
              onMouseDown={(evento) => evento.preventDefault()}
              onClick={() => activar(resultados.length)}
              onMouseMove={() => setActivo(resultados.length)}
              className={clases(
                "flex cursor-pointer items-center gap-2 border-t border-borde px-3 py-2 font-semibold text-primario",
                activo === resultados.length ? "bg-primario-suave" : "hover:bg-fondo",
              )}
            >
              <Icono nombre={accionExtra.icono ?? "add_circle"} />
              {accionExtra.etiqueta}
            </li>
          )}
        </ul>
        <span role="status" className="sr-only">
          {mensajeEstado}
        </span>
      </div>
    </EnvolturaCampo>
  );
}

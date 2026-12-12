// Notificaciones emergentes. Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/notificaciones.md
//
// Navegación monta <ProveedorNotificaciones> una sola vez, alrededor de la app.
// Las pantallas usan: const { notificar } = useNotificaciones();
//   notificar({ tipo: "exito", titulo: "Orden registrada", mensaje: "Folio #1004" })
//
// - Éxito e información se cierran solas a los 5 s; advertencia a los 8 s.
//   Los errores se quedan hasta que la persona los cierra.
// - El tiempo se detiene mientras el puntero o el foco están encima.
// - Abajo y a todo el ancho en pequeño; arriba a la derecha desde mediano.
// - No se imprimen.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import Boton from "./Boton.jsx";
import Icono from "./Icono.jsx";
import { clases } from "./clases.js";

const ContextoNotificaciones = createContext(null);

const ESTILOS = {
  exito: { clases: "border-exito", icono: "check_circle", color: "text-exito", duracion: 5000 },
  info: { clases: "border-info", icono: "info", color: "text-info", duracion: 5000 },
  advertencia: { clases: "border-advertencia", icono: "warning", color: "text-advertencia", duracion: 8000 },
  peligro: { clases: "border-peligro", icono: "error", color: "text-peligro", duracion: null },
};

let siguienteId = 1;

function Notificacion({ notificacion, alCerrar }) {
  const estilo = ESTILOS[notificacion.tipo] ?? ESTILOS.info;
  const duracion = notificacion.duracion === undefined ? estilo.duracion : notificacion.duracion;
  const temporizador = useRef(null);

  const iniciar = useCallback(() => {
    if (!duracion) return;
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => alCerrar(notificacion.id), duracion);
  }, [duracion, alCerrar, notificacion.id]);

  const detener = () => clearTimeout(temporizador.current);

  useEffect(() => {
    iniciar();
    return () => clearTimeout(temporizador.current);
  }, [iniciar]);

  return (
    <div
      role={notificacion.tipo === "peligro" ? "alert" : "status"}
      onMouseEnter={detener}
      onMouseLeave={iniciar}
      onFocus={detener}
      onBlur={iniciar}
      className={clases(
        "pointer-events-auto flex w-full items-start gap-3 rounded-lg border border-l-4 border-borde bg-superficie p-4 shadow-lg animate-subir",
        estilo.clases,
      )}
    >
      <Icono nombre={estilo.icono} relleno className={clases("mt-0.5", estilo.color)} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {notificacion.titulo && <p className="font-semibold text-texto">{notificacion.titulo}</p>}
        {notificacion.mensaje && <p className="text-sm text-texto-secundario">{notificacion.mensaje}</p>}
      </div>
      <Boton
        variante="fantasma"
        tamano="sm"
        soloIcono
        icono="close"
        etiqueta="Cerrar notificación"
        onClick={() => alCerrar(notificacion.id)}
        className="-mt-1 -mr-1 text-texto-secundario"
      />
    </div>
  );
}

export function ProveedorNotificaciones({ children }) {
  const [lista, setLista] = useState([]);

  const cerrar = useCallback((id) => {
    setLista((actual) => actual.filter((notificacion) => notificacion.id !== id));
  }, []);

  const notificar = useCallback((notificacion) => {
    const id = siguienteId++;
    setLista((actual) => [...actual.slice(-3), { tipo: "info", ...notificacion, id }]);
    return id;
  }, []);

  const valor = useMemo(() => ({ notificar, cerrar }), [notificar, cerrar]);

  return (
    <ContextoNotificaciones.Provider value={valor}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notificaciones"
        className={clases(
          "region-notificaciones no-imprimir pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col gap-2 p-3",
          "md:inset-x-auto md:top-0 md:right-0 md:bottom-auto md:w-96 md:p-4",
        )}
      >
        {lista.map((notificacion) => (
          <Notificacion key={notificacion.id} notificacion={notificacion} alCerrar={cerrar} />
        ))}
      </div>
    </ContextoNotificaciones.Provider>
  );
}

export function useNotificaciones() {
  const contexto = useContext(ContextoNotificaciones);
  if (!contexto) {
    throw new Error("useNotificaciones necesita estar dentro de <ProveedorNotificaciones>.");
  }
  return contexto;
}

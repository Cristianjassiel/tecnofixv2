// Piezas del ticket imprimible (F4, 2.7). Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/ticket.md
//
// Flujo de órdenes arma la pantalla F4 con estas piezas; el contenido (datos de
// la orden y del taller) lo pone esa pantalla. Los estilos de papel están en
// src/styles/impresion.css: tamaño carta, márgenes de 1.5 cm, blanco y negro.

import { DATOS_DEL_TALLER } from "../../../../composicion/configuracion.js";
import { formatearFolio, formatearTelefono } from "../../../../utils/formatos.js";
import Marca from "../Marca.jsx";
import { clases } from "../clases.js";

/** Hoja del ticket: en pantalla parece una hoja; en papel, ocupa la página. */
export function HojaTicket({ className, children }) {
  return <article className={clases("ticket-hoja", className)}>{children}</article>;
}

/**
 * Encabezado: marca y datos del taller a la izquierda, folio grande a la derecha.
 * datosTaller: por defecto DATOS_DEL_TALLER (src/composicion/configuracion.js,
 * del arquitecto). No se copian aquí: si el taller cambia sus datos, cambian allá.
 */
export function EncabezadoTicket({ folio, datosTaller = DATOS_DEL_TALLER, fechaRecepcion, children }) {
  return (
    <header className="ticket-encabezado">
      <div className="flex flex-col gap-2">
        <Marca />
        <DatosTallerTicket datos={datosTaller} />
      </div>
      <div className="flex flex-col items-end gap-1 text-right">
        <span className="ticket-seccion-titulo">Orden de servicio</span>
        <span className="ticket-folio">{formatearFolio(folio)}</span>
        {fechaRecepcion && <span className="text-sm">{fechaRecepcion}</span>}
        {children}
      </div>
    </header>
  );
}

/**
 * Bloque «Datos del taller», con la forma de DATOS_DEL_TALLER (sección 1.5):
 * { nombre, direccion (ya incluye ciudad y estado), telefono (10 dígitos),
 *   correo, horario }. Muestra nombre, dirección, teléfono formateado y horario;
 * el correo no va en el ticket. «ciudad» y «estado» sueltos son opcionales y
 * solo se muestran si se pasan en «datos».
 */
export function DatosTallerTicket({ datos = DATOS_DEL_TALLER }) {
  if (!datos) return null;
  const localidad = [datos.ciudad, datos.estado].filter(Boolean).join(", ");
  return (
    <address className="ticket-datos-taller not-italic">
      {datos.nombre && <span className="block font-semibold text-texto">{datos.nombre}</span>}
      {datos.direccion && <span className="block">{datos.direccion}</span>}
      {localidad && <span className="block">{localidad}</span>}
      {datos.telefono && <span className="block">Teléfono: {formatearTelefono(datos.telefono)}</span>}
      {datos.horario && <span className="block">{datos.horario}</span>}
    </address>
  );
}

/** Sección con título; no se parte entre dos hojas. */
export function SeccionTicket({ titulo, className, children }) {
  return (
    <section className={clases("ticket-seccion", className)}>
      {titulo && <h2 className="ticket-seccion-titulo">{titulo}</h2>}
      <div className="text-sm">{children}</div>
    </section>
  );
}

/** Lista de dato y valor en dos columnas (una en pantallas pequeñas). */
export function DatosTicket({ datos = [] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-1 md:grid-cols-[auto_1fr] print:grid-cols-[auto_1fr]">
      {datos.map(({ etiqueta, valor }) => (
        <div key={etiqueta} className="contents">
          <dt className="font-semibold">{etiqueta}</dt>
          <dd className="mb-1 md:mb-0 print:mb-0">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Espacio para firmas: del cliente y de quien recibe. */
export function FirmaTicket({ etiquetas = ["Firma del cliente", "Recibió (TecnoFix)"] }) {
  return (
    <div className="ticket-firma">
      {etiquetas.map((etiqueta) => (
        <div key={etiqueta}>
          <div className="ticket-firma-linea" />
          <p className="ticket-firma-etiqueta">{etiqueta}</p>
        </div>
      ))}
    </div>
  );
}

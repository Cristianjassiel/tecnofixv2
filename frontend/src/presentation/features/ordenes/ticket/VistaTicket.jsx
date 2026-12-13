// Contenido del ticket imprimible (F4, documento del frontend 4.7 y 2.7).
// Dueño: front-flujo-ordenes. Usa las piezas del ticket de Diseño UI y sus estilos
// de impresión (hoja carta, márgenes de 1.5 cm, blanco y negro).
//
// Lleva: datos del taller (DATOS_DEL_TALLER, por defecto en EncabezadoTicket),
// folio grande, fecha de recepción, cliente, equipo con número de serie,
// accesorios recibidos, falla reportada, fecha estimada, términos y firma. Si la
// orden está entregada o devuelta, agrega la sección «Entrega» (fecha, método de
// pago y monto).

import {
  DatosTicket,
  EncabezadoTicket,
  FirmaTicket,
  HojaTicket,
  SeccionTicket,
} from "../../../components/ui/index.js";
import {
  etiquetaCategoriaFalla,
  etiquetaMetodoPago,
  formatearDinero,
  formatearFecha,
  formatearFechaHora,
  formatearTelefono,
} from "../../../../utils/formatos.js";
import { descripcionDelEquipo } from "../compartido/presentacion.js";

const ESTADOS_CON_ENTREGA = ["entregado", "devuelto"];

/** ¿El ticket lleva la sección «Entrega»? (4.7, F4: orden entregada o devuelta). */
export function llevaSeccionEntrega(orden) {
  return ESTADOS_CON_ENTREGA.includes(orden?.estado);
}

/** Accesorios recibidos en una línea. */
export function textoDeAccesorios(orden) {
  const lista = (orden.accesorios ?? []).map((accesorio) => accesorio.nombre);
  if (orden.otrosAccesorios) lista.push(orden.otrosAccesorios);
  return lista.length ? lista.join(", ") : "Ninguno";
}

/** Términos del ticket. La garantía usa los días que manda la API (garantiaDias). */
export function terminosDelTicket(orden) {
  return [
    `Las reparaciones tienen garantía de ${orden.garantiaDias ?? 30} días a partir de la fecha de entrega.`,
    "Si no autorizas la reparación, al recoger tu equipo se cobra el cargo por diagnóstico.",
  ];
}

export default function VistaTicket({ orden }) {
  const entrega = llevaSeccionEntrega(orden);
  return (
    <HojaTicket>
      <EncabezadoTicket folio={orden.folio} fechaRecepcion={`Recibido el ${formatearFechaHora(orden.fechaRecepcion)}`} />

      <SeccionTicket titulo="Cliente">
        <DatosTicket
          datos={[
            { etiqueta: "Nombre", valor: orden.cliente?.nombreCompleto },
            { etiqueta: "Teléfono", valor: formatearTelefono(orden.cliente?.telefono) },
          ]}
        />
      </SeccionTicket>

      <SeccionTicket titulo="Equipo">
        <DatosTicket
          datos={[
            { etiqueta: "Equipo", valor: descripcionDelEquipo(orden.equipo) },
            { etiqueta: "Número de serie", valor: orden.equipo?.numeroSerie },
            ...(orden.equipo?.color ? [{ etiqueta: "Color", valor: orden.equipo.color }] : []),
            { etiqueta: "Accesorios recibidos", valor: textoDeAccesorios(orden) },
          ]}
        />
      </SeccionTicket>

      <SeccionTicket titulo="Falla reportada">
        <p className="whitespace-pre-line">{orden.fallaReportada}</p>
        <p className="mt-1">Categoría: {etiquetaCategoriaFalla(orden.categoriaFalla)}</p>
      </SeccionTicket>

      <SeccionTicket titulo="Fecha estimada de entrega">
        <p className="text-base font-semibold">{formatearFecha(orden.fechaEntregaEstimada)}</p>
      </SeccionTicket>

      {entrega && (
        <SeccionTicket titulo="Entrega">
          <DatosTicket
            datos={[
              { etiqueta: "Fecha", valor: formatearFechaHora(orden.fechaEntrega) },
              { etiqueta: "Método de pago", valor: etiquetaMetodoPago(orden.metodoPago) },
              { etiqueta: "Monto", valor: formatearDinero(orden.costoFinal) },
            ]}
          />
        </SeccionTicket>
      )}

      <SeccionTicket titulo="Términos">
        <ul className="list-disc pl-5">
          {terminosDelTicket(orden).map((termino) => (
            <li key={termino}>{termino}</li>
          ))}
        </ul>
      </SeccionTicket>

      <FirmaTicket />
    </HojaTicket>
  );
}

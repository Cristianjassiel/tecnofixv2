// Tabla de la lista de órdenes (F2), con las columnas de la tabla 7.5.
// Dueño: front-flujo-ordenes. Usa la Tabla de Diseño UI (en pequeño pasa a tarjetas
// con las columnas marcadas como «móvil»).

import { Link } from "react-router";

import { BadgeEstado, Icono, InsigniaPredefinida, Tabla } from "../../../components/ui/index.js";
import { formatearFechaCorta, formatearFolio } from "../../../../utils/formatos.js";
import { entregaVencida, nombreDelEquipo } from "../compartido/presentacion.js";

/** Fecha estimada: en «peligro» si ya pasó y la orden sigue abierta (7.5), con ícono y texto. */
export function FechaEstimada({ orden, hoy }) {
  const vencida = entregaVencida(orden, hoy);
  if (!vencida) return <span>{formatearFechaCorta(orden.fechaEntregaEstimada)}</span>;
  return (
    <span className="inline-flex items-center gap-1 font-semibold text-peligro">
      <Icono nombre="event_busy" tamano="sm" />
      <span>{formatearFechaCorta(orden.fechaEntregaEstimada)}</span>
      <span className="sr-only">(fecha vencida)</span>
    </span>
  );
}

export function columnasDeOrdenes(hoy) {
  return [
    {
      clave: "folio",
      titulo: "Folio",
      movil: true,
      ordenable: true,
      celda: (orden) => (
        <Link to={`/ordenes/${orden.folio}`} className="font-semibold text-primario underline-offset-2 hover:underline">
          {formatearFolio(orden.folio)}
        </Link>
      ),
    },
    { clave: "estado", titulo: "Estado", movil: true, celda: (orden) => <BadgeEstado estado={orden.estado} /> },
    { clave: "cliente", titulo: "Cliente", movil: true, celda: (orden) => orden.cliente?.nombreCompleto },
    { clave: "equipo", titulo: "Equipo", movil: true, celda: (orden) => nombreDelEquipo(orden.equipo) },
    {
      clave: "tecnico",
      titulo: "Técnico",
      celda: (orden) =>
        orden.tecnico?.nombre ?? <span className="text-texto-secundario">Sin asignar</span>,
    },
    {
      clave: "prioridad",
      titulo: "Prioridad",
      movil: true,
      ordenable: true,
      celda: (orden) =>
        orden.prioridad === "urgente" ? (
          <InsigniaPredefinida tipo="urgente" />
        ) : (
          <span className="text-texto-secundario">Normal</span>
        ),
    },
    {
      clave: "fechaRecepcion",
      titulo: "Recibida",
      ordenable: true,
      celda: (orden) => formatearFechaCorta(orden.fechaRecepcion),
    },
    {
      clave: "fechaEntregaEstimada",
      titulo: "Entrega estimada",
      ordenable: true,
      celda: (orden) => <FechaEstimada orden={orden} hoy={hoy} />,
    },
  ];
}

/** «-fechaRecepcion» → { campo: "fechaRecepcion", direccion: "desc" }. */
export function ordenDeTabla(orden) {
  if (!orden) return undefined;
  return orden.startsWith("-")
    ? { campo: orden.slice(1), direccion: "desc" }
    : { campo: orden, direccion: "asc" };
}

/** { campo, direccion } → «-campo» o «campo». */
export function ordenDeApi({ campo, direccion }) {
  return direccion === "desc" ? `-${campo}` : campo;
}

export default function TablaOrdenes({ ordenes = [], hoy, orden, alOrdenar, cargando = false, vacio }) {
  return (
    <Tabla
      titulo="Órdenes"
      columnas={columnasDeOrdenes(hoy)}
      filas={ordenes}
      claveFila={(fila) => fila.folio}
      orden={ordenDeTabla(orden)}
      alOrdenar={(nuevo) => alOrdenar?.(ordenDeApi(nuevo))}
      cargando={cargando}
      vacio={vacio}
    />
  );
}

// Secciones del detalle de la orden (F3). Dueño: front-flujo-ordenes.
// Solo muestran lo que manda la API (OrdenDetalle, técnico 9.4).

import { Link } from "react-router";

import {
  BadgeEstado,
  EstadoVacio,
  Estrellas,
  InsigniaPredefinida,
  LineaDeTiempo,
  Tarjeta,
} from "../../../components/ui/index.js";
import {
  etiquetaCategoriaFalla,
  etiquetaMetodoPago,
  etiquetaMomentoEvidencia,
  formatearDinero,
  formatearFecha,
  formatearFechaHora,
  formatearFolio,
  formatearTelefono,
} from "../../../../utils/formatos.js";
import { descripcionDelEquipo } from "../compartido/presentacion.js";
import { FechaEstimada } from "../lista/TablaOrdenes.jsx";

/** Lista de dato y valor. */
export function ListaDeDatos({ datos }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 md:grid-cols-2">
      {datos
        .filter((dato) => dato && !dato.oculto)
        .map(({ etiqueta, valor, ancho }) => (
          <div key={etiqueta} className={ancho ? "md:col-span-2" : undefined}>
            <dt className="text-sm text-texto-secundario">{etiqueta}</dt>
            <dd className="text-base whitespace-pre-line text-texto">{valor}</dd>
          </div>
        ))}
    </dl>
  );
}

/** Encabezado: folio, estado, prioridad, garantía y fecha estimada (4.7, F3). */
export function EncabezadoDetalle({ orden, hoy }) {
  return (
    <header className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-texto">Orden {formatearFolio(orden.folio)}</h1>
        <BadgeEstado estado={orden.estado} tamano="md" />
        {orden.prioridad === "urgente" && <InsigniaPredefinida tipo="urgente" tamano="md" />}
        {orden.esDeGarantia && <InsigniaPredefinida tipo="ordenGarantia" tamano="md" />}
        {orden.enGarantia && <InsigniaPredefinida tipo="enGarantia" tamano="md" />}
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-texto-secundario">
        <span>
          Entrega estimada: <FechaEstimada orden={orden} hoy={hoy} />
        </span>
        <span>
          Recibida el {formatearFechaHora(orden.fechaRecepcion)}
          {orden.recibidaPor?.nombre && <> por {orden.recibidaPor.nombre}</>}
        </span>
        {orden.esDeGarantia && orden.ordenOriginal && (
          <span>
            Garantía de la{" "}
            <Link to={`/ordenes/${orden.ordenOriginal}`} className="font-semibold text-primario underline">
              orden {formatearFolio(orden.ordenOriginal)}
            </Link>
          </span>
        )}
      </p>
    </header>
  );
}

export function SeccionClienteYEquipo({ orden }) {
  return (
    <Tarjeta titulo="Cliente y equipo">
      <ListaDeDatos
        datos={[
          { etiqueta: "Cliente", valor: orden.cliente?.nombreCompleto },
          { etiqueta: "Teléfono", valor: formatearTelefono(orden.cliente?.telefono) },
          { etiqueta: "Equipo", valor: descripcionDelEquipo(orden.equipo) },
          { etiqueta: "Número de serie o IMEI", valor: orden.equipo?.numeroSerie },
          { etiqueta: "Color", valor: orden.equipo?.color || "—" },
          { etiqueta: "Técnico asignado", valor: orden.tecnico?.nombre ?? "Sin asignar" },
        ]}
      />
    </Tarjeta>
  );
}

export function SeccionFalla({ orden }) {
  const accesorios = (orden.accesorios ?? []).map((accesorio) => accesorio.nombre).join(", ");
  return (
    <Tarjeta titulo="Falla reportada">
      <ListaDeDatos
        datos={[
          { etiqueta: "Lo que dice el cliente", valor: orden.fallaReportada, ancho: true },
          { etiqueta: "Categoría", valor: etiquetaCategoriaFalla(orden.categoriaFalla) },
          { etiqueta: "Accesorios recibidos", valor: accesorios || "Ninguno" },
          { etiqueta: "Otros accesorios", valor: orden.otrosAccesorios, oculto: !orden.otrosAccesorios },
        ]}
      />
    </Tarjeta>
  );
}

function EstadoDeCotizacion({ cotizacion }) {
  if (cotizacion.aprobada === null) return <InsigniaPredefinida tipo="cotizacionPendiente" />;
  return cotizacion.aprobada ? (
    <span className="font-semibold text-exito">Aprobada el {formatearFechaHora(cotizacion.fechaRespuesta)}</span>
  ) : (
    <span className="font-semibold text-peligro">Rechazada el {formatearFechaHora(cotizacion.fechaRespuesta)}</span>
  );
}

export function SeccionDiagnostico({ orden }) {
  const { cotizacion } = orden;
  return (
    <Tarjeta titulo="Diagnóstico y cotización">
      {!orden.diagnosticoTecnico && !cotizacion ? (
        <p className="text-sm text-texto-secundario">Todavía no hay diagnóstico.</p>
      ) : (
        <ListaDeDatos
          datos={[
            { etiqueta: "Diagnóstico", valor: orden.diagnosticoTecnico || "—", ancho: true },
            ...(cotizacion
              ? [
                  { etiqueta: "Servicio del catálogo", valor: cotizacion.servicio?.nombre ?? "Sin servicio del catálogo" },
                  { etiqueta: "Respuesta del cliente", valor: <EstadoDeCotizacion cotizacion={cotizacion} /> },
                  { etiqueta: "Refacción", valor: formatearDinero(cotizacion.costoRefaccion) },
                  { etiqueta: "Mano de obra", valor: formatearDinero(cotizacion.costoManoObra) },
                  { etiqueta: "Cargo por diagnóstico", valor: formatearDinero(cotizacion.cargoDiagnostico) },
                  { etiqueta: "Total", valor: <strong>{formatearDinero(cotizacion.total)}</strong> },
                  { etiqueta: "Cotizada el", valor: formatearFechaHora(cotizacion.fechaCreacion) },
                ]
              : []),
          ]}
        />
      )}
    </Tarjeta>
  );
}

export function SeccionReparacion({ orden }) {
  const hayAlgo = orden.notasReparacion || orden.costoFinal !== null || orden.fechaEntrega;
  return (
    <Tarjeta titulo="Reparación y cobro">
      {!hayAlgo ? (
        <p className="text-sm text-texto-secundario">Todavía no hay reparación ni cobro.</p>
      ) : (
        <ListaDeDatos
          datos={[
            { etiqueta: "Qué se hizo", valor: orden.notasReparacion, ancho: true, oculto: !orden.notasReparacion },
            { etiqueta: "Costo final", valor: formatearDinero(orden.costoFinal), oculto: orden.costoFinal === null },
            { etiqueta: "Método de pago", valor: etiquetaMetodoPago(orden.metodoPago), oculto: !orden.metodoPago },
            { etiqueta: "Entregada el", valor: formatearFechaHora(orden.fechaEntrega), oculto: !orden.fechaEntrega },
            {
              etiqueta: "Garantía",
              valor: orden.enGarantia ? `Vigente (${orden.garantiaDias} días desde la entrega)` : "Sin garantía vigente",
              oculto: !orden.fechaEntrega,
            },
          ]}
        />
      )}
    </Tarjeta>
  );
}

export function SeccionCalificacion({ calificacion }) {
  if (!calificacion) return null;
  return (
    <Tarjeta titulo="Calificación del cliente">
      <div className="flex flex-col gap-2">
        <Estrellas soloLectura valor={calificacion.puntuacion} tamano="md" />
        {calificacion.comentario && <p className="text-base text-texto">«{calificacion.comentario}»</p>}
        <p className="text-sm text-texto-secundario">{formatearFecha(calificacion.fecha)}</p>
      </div>
    </Tarjeta>
  );
}

export function SeccionEvidencias({ evidencias, acciones }) {
  return (
    <Tarjeta titulo="Evidencias" acciones={acciones}>
      {!evidencias.length ? (
        <EstadoVacio icono="photo_camera" titulo="Sin fotos todavía" mensaje="Las fotos de recepción y entrega aparecen aquí." nivelTitulo={3} />
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {evidencias.map((evidencia) => {
            const descripcion = `Foto de ${etiquetaMomentoEvidencia(evidencia.momento).toLowerCase()}, ${formatearFechaHora(evidencia.fecha)}`;
            return (
              <li key={evidencia.id} className="flex flex-col gap-1">
                <a href={evidencia.imagen} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-md border border-borde">
                  <img src={evidencia.imagen} alt={descripcion} loading="lazy" className="aspect-square w-full bg-fondo object-cover" />
                </a>
                <p className="text-xs text-texto-secundario">
                  {etiquetaMomentoEvidencia(evidencia.momento)} · {formatearFechaHora(evidencia.fecha)}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Tarjeta>
  );
}

export function SeccionHistorial({ eventos }) {
  return (
    <Tarjeta titulo="Historial">
      <LineaDeTiempo eventos={eventos} variante="personal" />
    </Tarjeta>
  );
}

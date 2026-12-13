// F7 — Seguimiento de mi orden. Ruta /mis-ordenes/:folio, permiso ordenes:ver.
// Dueño: front-flujo-ordenes. Documento del frontend 4.7 (F7).
//
// - Barra de pasos (BarraDeSeguimiento de Diseño UI): camino normal o, si la
//   orden se rechaza, Recibido → Diagnóstico → Rechazado → Devuelto.
// - Historial en lenguaje sencillo, la cotización si existe y los botones
//   «Revisar cotización» o «Calificar» según accionesPermitidas.
// - Un folio de otro cliente responde 404 en la API: se muestra «no encontrada».

import { Link, useLocation, useParams } from "react-router";

import {
  Aviso,
  BadgeEstado,
  BarraDeSeguimiento,
  Boton,
  EsqueletoLineas,
  EstadoError,
  Estrellas,
  LineaDeTiempo,
  Tarjeta,
} from "../../components/ui/index.js";
import { useCasosDeUso } from "../../../composicion/ProveedorDeCasosDeUso.jsx";
import { formatearFecha, formatearFolio } from "../../../utils/formatos.js";
import { esNoEncontrado, mensajeDeError } from "../ordenes/compartido/errores.js";
import { descripcionDelEquipo, folioDeRuta } from "../ordenes/compartido/presentacion.js";
import { useCarga } from "../ordenes/compartido/useCarga.js";
import { enlacesDelCliente } from "../ordenes/detalle/acciones.js";
import { OrdenNoEncontrada, cargarDetalleDelCliente } from "./cargar.js";
import DesgloseCotizacion from "./DesgloseCotizacion.jsx";
import { fraseDelHistorial } from "./textosCliente.js";

function RespuestaDeCotizacion({ cotizacion }) {
  if (cotizacion.aprobada === null) return <p className="text-sm font-semibold text-advertencia">Esperando tu respuesta.</p>;
  return cotizacion.aprobada ? (
    <p className="text-sm font-semibold text-exito">Aprobaste la reparación.</p>
  ) : (
    <p className="text-sm font-semibold text-peligro">Rechazaste la reparación.</p>
  );
}

/** Contenido de F7 con la orden ya cargada (también lo usan las pruebas). */
export function VistaSeguimiento({ orden, historial, aviso }) {
  const enlaces = enlacesDelCliente(orden.accionesPermitidas);
  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold text-texto">{descripcionDelEquipo(orden.equipo)}</h1>
        <p className="text-sm text-texto-secundario">Orden {formatearFolio(orden.folio)}</p>
        <BadgeEstado estado={orden.estado} tamano="md" />
      </header>

      {aviso && <Aviso variante="exito">{aviso}</Aviso>}

      {enlaces.length > 0 && (
        <div className="flex flex-col gap-2 md:flex-row">
          {enlaces.map((enlace) => (
            <Boton key={enlace.clave} como={Link} to={enlace.ruta(orden.folio)} icono={enlace.icono} tamano="lg">
              {enlace.etiqueta}
            </Boton>
          ))}
        </div>
      )}

      <Tarjeta titulo="Avance de tu orden">
        <BarraDeSeguimiento estado={orden.estado} />
      </Tarjeta>

      <Tarjeta titulo="Tu equipo">
        <dl className="flex flex-col gap-3">
          <div>
            <dt className="text-sm text-texto-secundario">Lo que nos dijiste</dt>
            <dd className="text-base whitespace-pre-line text-texto">{orden.fallaReportada}</dd>
          </div>
          <div>
            <dt className="text-sm text-texto-secundario">Fecha estimada de entrega</dt>
            <dd className="text-base text-texto">{formatearFecha(orden.fechaEntregaEstimada)}</dd>
          </div>
          {orden.diagnosticoTecnico && (
            <div>
              <dt className="text-sm text-texto-secundario">Lo que encontramos</dt>
              <dd className="text-base whitespace-pre-line text-texto">{orden.diagnosticoTecnico}</dd>
            </div>
          )}
        </dl>
      </Tarjeta>

      {orden.cotizacion && (
        <Tarjeta titulo="Cotización">
          <div className="flex flex-col gap-3">
            <DesgloseCotizacion cotizacion={orden.cotizacion} />
            <RespuestaDeCotizacion cotizacion={orden.cotizacion} />
          </div>
        </Tarjeta>
      )}

      {orden.calificacion && (
        <Tarjeta titulo="Tu calificación">
          <div className="flex flex-col gap-2">
            <Estrellas soloLectura valor={orden.calificacion.puntuacion} />
            {orden.calificacion.comentario && <p className="text-base text-texto">«{orden.calificacion.comentario}»</p>}
          </div>
        </Tarjeta>
      )}

      <Tarjeta titulo="Lo que ha pasado con tu equipo">
        <LineaDeTiempo eventos={historial} variante="cliente" textoCliente={fraseDelHistorial} />
      </Tarjeta>
    </div>
  );
}

export default function PaginaSeguimiento() {
  const { ordenes } = useCasosDeUso();
  const { folio: textoFolio } = useParams();
  const { state } = useLocation();
  const folio = folioDeRuta(textoFolio);
  const carga = useCarga(() => cargarDetalleDelCliente(ordenes, folio), [folio]);

  return (
    <div className="densidad-comoda mx-auto flex w-full max-w-2xl flex-col gap-5">
      <Boton como={Link} to="/mis-ordenes" variante="fantasma" icono="arrow_back" anchoAutomatico className="self-start">
        Mis órdenes
      </Boton>
      {carga.estado === "cargando" && (
        <Tarjeta>
          <EsqueletoLineas lineas={5} texto="Cargando tu orden…" />
        </Tarjeta>
      )}
      {carga.estado === "error" &&
        (esNoEncontrado(carga.error) ? (
          <OrdenNoEncontrada />
        ) : (
          <Tarjeta relleno={false}>
            <EstadoError mensaje={mensajeDeError(carga.error)} alReintentar={carga.reintentar} />
          </Tarjeta>
        ))}
      {carga.estado === "listo" && (
        <VistaSeguimiento orden={carga.datos.orden} historial={carga.datos.historial} aviso={state?.aviso} />
      )}
    </div>
  );
}

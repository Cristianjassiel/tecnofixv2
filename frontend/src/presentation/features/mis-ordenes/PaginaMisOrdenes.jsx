// F6 — Mis órdenes. Ruta /mis-ordenes, permiso ordenes:ver.
// Dueño: front-flujo-ordenes. Documento del frontend 4.7 (F6).
//
// Primero móvil (360 px): tarjetas, no tabla. La API ya devuelve solo las
// órdenes del cliente. Si hay una cotización por revisar, la tarjeta lo dice en
// un aviso destacado.

import { useState } from "react";
import { Link } from "react-router";

import {
  Aviso,
  BadgeEstado,
  Boton,
  EsqueletoLineas,
  EstadoError,
  EstadoVacio,
  ICONOS_TIPO_EQUIPO,
  Icono,
  Paginacion,
  Tarjeta,
  iconoDe,
} from "../../components/ui/index.js";
import { useCasosDeUso } from "../../../composicion/ProveedorDeCasosDeUso.jsx";
import { formatearFecha, formatearFolio } from "../../../utils/formatos.js";
import { mensajeDeError } from "../ordenes/compartido/errores.js";
import { nombreDelEquipo } from "../ordenes/compartido/presentacion.js";
import { useCarga } from "../ordenes/compartido/useCarga.js";
import { AVISO_COTIZACION_POR_REVISAR, tieneCotizacionPorRevisar } from "./textosCliente.js";

const POR_PAGINA = 20;

export function TarjetaMiOrden({ orden }) {
  const porRevisar = tieneCotizacionPorRevisar(orden);
  return (
    <article className="flex flex-col gap-3 rounded-lg border border-borde bg-superficie p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primario-suave text-primario">
          <Icono nombre={iconoDe(ICONOS_TIPO_EQUIPO, orden.equipo?.tipo, "devices")} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="text-lg font-semibold text-texto">
            <Link to={`/mis-ordenes/${orden.folio}`} className="hover:underline">
              {nombreDelEquipo(orden.equipo)}
            </Link>
          </h2>
          <p className="text-sm text-texto-secundario">
            Orden {formatearFolio(orden.folio)} · Recibida el {formatearFecha(orden.fechaRecepcion)}
          </p>
          <BadgeEstado estado={orden.estado} />
        </div>
      </div>
      {porRevisar && (
        <Aviso
          variante="advertencia"
          icono="request_quote"
          titulo={AVISO_COTIZACION_POR_REVISAR}
          accion={
            <Boton como={Link} to={`/mis-ordenes/${orden.folio}/cotizacion`} icono="request_quote">
              Revisar cotización
            </Boton>
          }
        >
          Decide si quieres que reparemos tu equipo.
        </Aviso>
      )}
      <Boton como={Link} to={`/mis-ordenes/${orden.folio}`} variante="secundario" iconoFinal="chevron_right">
        Ver seguimiento
      </Boton>
    </article>
  );
}

export function ListaMisOrdenes({ ordenes }) {
  if (!ordenes.length) {
    return (
      <Tarjeta relleno={false}>
        <EstadoVacio
          icono="inventory_2"
          titulo="Aún no tienes órdenes"
          mensaje="Cuando dejes un equipo en el taller, aquí podrás seguir su reparación."
        />
      </Tarjeta>
    );
  }
  return (
    <ul className="flex flex-col gap-4">
      {ordenes.map((orden) => (
        <li key={orden.folio}>
          <TarjetaMiOrden orden={orden} />
        </li>
      ))}
    </ul>
  );
}

export default function PaginaMisOrdenes() {
  const { ordenes } = useCasosDeUso();
  const [pagina, setPagina] = useState(1);
  const lista = useCarga(() => ordenes.listarOrdenes({ pagina, porPagina: POR_PAGINA }), [pagina]);

  return (
    <div className="densidad-comoda mx-auto flex w-full max-w-2xl flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-texto">Mis órdenes</h1>
        <p className="text-sm text-texto-secundario">Aquí ves en qué va cada uno de tus equipos.</p>
      </header>

      {lista.estado === "cargando" && (
        <Tarjeta>
          <EsqueletoLineas lineas={4} texto="Cargando tus órdenes…" />
        </Tarjeta>
      )}
      {lista.estado === "error" && (
        <Tarjeta relleno={false}>
          <EstadoError mensaje={mensajeDeError(lista.error)} alReintentar={lista.reintentar} />
        </Tarjeta>
      )}
      {lista.estado === "listo" && (
        <>
          <ListaMisOrdenes ordenes={lista.datos.items} />
          <Paginacion total={lista.datos.total} pagina={lista.datos.pagina} porPagina={lista.datos.porPagina} alCambiar={setPagina} />
        </>
      )}
    </div>
  );
}

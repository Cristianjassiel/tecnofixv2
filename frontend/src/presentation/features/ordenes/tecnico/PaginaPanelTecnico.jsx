// F5 — Panel del técnico. Ruta /tecnico, permiso ordenes:diagnosticar.
// Dueño: front-flujo-ordenes. Documento del frontend 4.7 (F5).
//
// Arriba, sus indicadores del dashboard (vienen calculados de la API). Abajo, sus
// órdenes en columnas por estado, con las urgentes arriba y marcadas. En pantallas
// pequeñas las columnas pasan a pestañas (Kanban de Diseño UI).

import { Link } from "react-router";

import {
  BadgeEstado,
  EstadoError,
  EsqueletoLineas,
  ICONOS_INDICADOR,
  Icono,
  InsigniaPredefinida,
  Kanban,
  Tarjeta,
  TarjetaIndicador,
  iconoDe,
} from "../../../components/ui/index.js";
import { useCasosDeUso } from "../../../../composicion/ProveedorDeCasosDeUso.jsx";
import { hoyEnMexico } from "../../../../domain/rules/fechas.js";
import { formatearFolio, formatearIndicador, formatearVariacion } from "../../../../utils/formatos.js";
import { mensajeDeError } from "../compartido/errores.js";
import { nombreDelEquipo } from "../compartido/presentacion.js";
import { useCarga } from "../compartido/useCarga.js";
import { FechaEstimada } from "../lista/TablaOrdenes.jsx";
import { agruparParaElTecnico } from "./agrupar.js";

/** Máximo que deja pedir la API por página (técnico 5.3). */
const POR_PAGINA = 100;

/** Tarjeta de una orden en el tablero. Las urgentes llevan borde e insignia. */
export function TarjetaOrdenDelTecnico({ orden, hoy }) {
  const urgente = orden.prioridad === "urgente";
  return (
    <Link
      to={`/ordenes/${orden.folio}`}
      className={
        "flex flex-col gap-2 rounded-lg border bg-superficie p-3 shadow-sm transition-colors hover:border-primario hover:bg-primario-suave " +
        (urgente ? "border-l-4 border-peligro" : "border-borde")
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-texto">{formatearFolio(orden.folio)}</span>
        {urgente && <InsigniaPredefinida tipo="urgente" />}
      </div>
      <p className="text-base text-texto">{nombreDelEquipo(orden.equipo)}</p>
      <p className="text-sm text-texto-secundario">{orden.cliente?.nombreCompleto}</p>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <BadgeEstado estado={orden.estado} />
        <span className="text-texto-secundario">
          <Icono nombre="schedule" tamano="sm" className="mr-1 align-middle" />
          <FechaEstimada orden={orden} hoy={hoy} />
        </span>
      </div>
    </Link>
  );
}

/** Indicador del dashboard: «Sin datos» si el valor es null (8.1); variación solo si viene. */
export function IndicadorDelTecnico({ indicador }) {
  const sinDatos = indicador.valor === null || indicador.valor === undefined;
  return (
    <TarjetaIndicador
      etiqueta={indicador.etiqueta}
      icono={iconoDe(ICONOS_INDICADOR, indicador.id, "assignment")}
      valor={sinDatos ? "Sin datos" : formatearIndicador(indicador.valor, indicador.unidad)}
      variacion={
        !sinDatos && indicador.variacion !== null && indicador.variacion !== undefined
          ? formatearVariacion(indicador.variacion * 100)
          : undefined
      }
    />
  );
}

export function VistaPanelTecnico({ ordenes, hoy }) {
  return (
    <Kanban
      etiqueta="Mis órdenes por estado"
      columnas={agruparParaElTecnico(ordenes)}
      claveElemento={(orden) => orden.folio}
      renderElemento={(orden) => <TarjetaOrdenDelTecnico orden={orden} hoy={hoy} />}
    />
  );
}

export default function PaginaPanelTecnico() {
  const { ordenes, dashboard } = useCasosDeUso();
  const lista = useCarga(() => ordenes.listarOrdenes({ porPagina: POR_PAGINA, orden: "fechaEntregaEstimada" }), []);
  const resumen = useCarga(() => dashboard.obtenerResumen(), []);
  const hoy = hoyEnMexico();

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-texto">Mi panel</h1>
        <p className="text-sm text-texto-secundario">Tus órdenes asignadas. Las urgentes van arriba de cada columna.</p>
      </header>

      <section aria-label="Mis indicadores">
        {resumen.estado === "cargando" && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((numero) => (
              <TarjetaIndicador key={numero} etiqueta="Indicador" cargando />
            ))}
          </div>
        )}
        {resumen.estado === "error" && (
          <Tarjeta relleno={false}>
            <EstadoError
              titulo="No se pudieron cargar tus indicadores"
              mensaje={mensajeDeError(resumen.error)}
              alReintentar={resumen.reintentar}
              nivelTitulo={2}
            />
          </Tarjeta>
        )}
        {resumen.estado === "listo" && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {resumen.datos.indicadores.map((indicador) => (
              <IndicadorDelTecnico key={indicador.id} indicador={indicador} />
            ))}
          </div>
        )}
      </section>

      <section aria-label="Mis órdenes">
        {lista.estado === "cargando" && (
          <Tarjeta>
            <EsqueletoLineas lineas={5} texto="Cargando tus órdenes…" />
          </Tarjeta>
        )}
        {lista.estado === "error" && (
          <Tarjeta relleno={false}>
            <EstadoError mensaje={mensajeDeError(lista.error)} alReintentar={lista.reintentar} />
          </Tarjeta>
        )}
        {lista.estado === "listo" && <VistaPanelTecnico ordenes={lista.datos.items} hoy={hoy} />}
      </section>
    </div>
  );
}

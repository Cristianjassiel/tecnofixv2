// F2 — Órdenes (búsqueda avanzada). Ruta /ordenes, permiso ordenes:ver.
// Dueño: front-flujo-ordenes. Documento del frontend 4.7 (F2), 6.19 y 7.5.
//
// - Los filtros viven en la dirección (lista/filtros.js): sobreviven a la recarga
//   y los enlaces del dashboard abren la lista ya filtrada.
// - Un folio exacto + Enter abre el detalle (si la orden existe).
// - Carga, vacío y error con los componentes de Diseño UI.

import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

import {
  Boton,
  EstadoError,
  EstadoVacio,
  FiltroChip,
  GrupoChips,
  Paginacion,
  Tarjeta,
  BarraBusqueda,
} from "../../../components/ui/index.js";
import { useCasosDeUso } from "../../../../composicion/ProveedorDeCasosDeUso.jsx";
import { CODIGOS_ERROR, esErrorApi } from "../../../../domain/entidades/errores.js";
import { hoyEnMexico } from "../../../../domain/rules/fechas.js";
import { formatearEntero } from "../../../../utils/formatos.js";
import { mensajeDeError } from "../compartido/errores.js";
import { useCarga } from "../compartido/useCarga.js";
import { useSesion } from "../../autenticacion/sesion/ProveedorDeSesion.jsx";
import PanelFiltros from "./PanelFiltros.jsx";
import TablaOrdenes from "./TablaOrdenes.jsx";
import {
  ATAJOS,
  FILTROS_VACIOS,
  alternarAtajo,
  cambiarFiltros,
  escribirFiltros,
  filtrosParaLaApi,
  folioExacto,
  hayFiltros,
  leerFiltros,
} from "./filtros.js";

export default function PaginaOrdenes() {
  const { ordenes, usuarios } = useCasosDeUso();
  const navegar = useNavigate();
  const [parametros, setParametros] = useSearchParams();
  const clave = parametros.toString();
  // Los filtros se leen de nuevo solo cuando cambia la dirección.
  const filtros = useMemo(() => leerFiltros(new URLSearchParams(clave)), [clave]);
  const [panelAbierto, setPanelAbierto] = useState(false);
  const [versionBusqueda, setVersionBusqueda] = useState(0);
  const hoy = hoyEnMexico();

  const lista = useCarga(() => ordenes.listarOrdenes(filtrosParaLaApi(filtros)), [clave]);

  // El filtro de técnico solo va si la sesión tiene tecnicos:ver (permisos.md,
  // GET /api/tecnicos/). Sin ese permiso ni se pide la lista.
  const verTecnicos = useSesion().puede("tecnicos:ver");
  const tecnicos = useCarga(
    async () => (verTecnicos ? (await usuarios.listarTecnicos({ porPagina: 100 })).items : null),
    [verTecnicos],
  );

  function irA(nuevos) {
    setParametros(escribirFiltros(nuevos));
  }

  function limpiar() {
    setVersionBusqueda((version) => version + 1);
    irA({ ...FILTROS_VACIOS, orden: filtros.orden });
  }

  async function alPresionarEnter(texto) {
    const folio = folioExacto(texto);
    if (!folio) return;
    try {
      await ordenes.obtenerOrden(folio);
      navegar(`/ordenes/${folio}`);
    } catch {
      // No existe (o no es visible): se queda la búsqueda normal.
    }
  }

  const datos = lista.datos;
  const conFiltros = hayFiltros(filtros);
  const paginaInexistente =
    lista.estado === "error" && esErrorApi(lista.error) && lista.error.codigo === CODIGOS_ERROR.NO_ENCONTRADO;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-texto">Órdenes</h1>
        <p className="text-sm text-texto-secundario">Busca por folio, cliente o número de serie. Con un folio y Enter, abres la orden.</p>
      </header>

      <Tarjeta relleno className="flex flex-col gap-4 p-4 md:p-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          <BarraBusqueda
            key={versionBusqueda}
            etiqueta="Buscar órdenes"
            placeholder="Folio, cliente o número de serie"
            valorInicial={filtros.q}
            alBuscar={(texto) => irA(cambiarFiltros(filtros, { q: texto }))}
            alPresionarEnter={alPresionarEnter}
            className="flex-1"
          />
          <Boton
            variante="secundario"
            icono="filter_list"
            iconoFinal={panelAbierto ? "expand_less" : "expand_more"}
            aria-expanded={panelAbierto}
            aria-controls="panel-filtros-ordenes"
            onClick={() => setPanelAbierto((abierto) => !abierto)}
          >
            Más filtros
          </Boton>
        </div>

        <GrupoChips etiqueta="Filtros rápidos">
          {ATAJOS.map((atajo) => (
            <FiltroChip
              key={atajo.clave}
              icono={atajo.icono}
              activo={atajo.activo(filtros)}
              alCambiar={() => irA(alternarAtajo(filtros, atajo.clave))}
            >
              {atajo.etiqueta}
            </FiltroChip>
          ))}
        </GrupoChips>

        <div id="panel-filtros-ordenes" hidden={!panelAbierto} className="border-t border-borde pt-4">
          {panelAbierto && (
            <PanelFiltros
              filtros={filtros}
              verTecnicos={verTecnicos}
              tecnicos={tecnicos.datos ?? []}
              errorTecnicos={tecnicos.estado === "error"}
              alAplicar={(cambios) => irA(cambiarFiltros(filtros, cambios))}
              alLimpiar={limpiar}
            />
          )}
        </div>
      </Tarjeta>

      {lista.estado === "error" && !paginaInexistente && (
        <Tarjeta relleno={false}>
          <EstadoError mensaje={mensajeDeError(lista.error)} alReintentar={lista.reintentar} />
        </Tarjeta>
      )}

      {paginaInexistente && (
        <Tarjeta relleno={false}>
          <EstadoVacio
            icono="search_off"
            titulo="Esa página ya no existe"
            mensaje="La lista cambió y tiene menos páginas."
            accion={
              <Boton variante="secundario" onClick={() => irA({ ...filtros, pagina: 1 })}>
                Ir a la primera página
              </Boton>
            }
          />
        </Tarjeta>
      )}

      {lista.estado !== "error" && (
        <section aria-labelledby="titulo-resultados" className="flex flex-col gap-3">
          <h2 id="titulo-resultados" className="text-sm font-semibold text-texto-secundario" aria-live="polite">
            {lista.estado === "cargando" || !datos
              ? "Buscando órdenes…"
              : `${formatearEntero(datos.total)} ${datos.total === 1 ? "orden" : "órdenes"}`}
          </h2>
          <TablaOrdenes
            ordenes={datos?.items ?? []}
            hoy={hoy}
            orden={filtros.orden}
            alOrdenar={(orden) => irA(cambiarFiltros(filtros, { orden }))}
            cargando={lista.estado === "cargando"}
            vacio={
              conFiltros ? (
                <EstadoVacio
                  icono="search_off"
                  titulo="No hay órdenes con estos filtros"
                  mensaje="Prueba con otra búsqueda o quita algún filtro."
                  accion={
                    <Boton variante="secundario" onClick={limpiar}>
                      Limpiar filtros
                    </Boton>
                  }
                />
              ) : (
                <EstadoVacio
                  icono="receipt_long"
                  titulo="Todavía no hay órdenes"
                  mensaje="Cuando recepción registre una orden, aparecerá aquí."
                />
              )
            }
          />
          {datos && (
            <Paginacion
              total={datos.total}
              pagina={datos.pagina}
              porPagina={datos.porPagina}
              alCambiar={(pagina) => irA({ ...filtros, pagina })}
            />
          )}
        </section>
      )}
    </div>
  );
}

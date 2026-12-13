// F3 — Detalle de la orden. Ruta /ordenes/:folio, permiso ordenes:ver.
// Dueño: front-flujo-ordenes. Documento del frontend 4.7 (F3) y ficha 10.2.
//
// - Los botones salen solo de orden.accionesPermitidas (detalle/acciones.js).
// - Cada acción se abre como modal (M1–M9).
// - Tras cualquier acción se vuelve a pedir la orden, su historial y sus
//   evidencias: el estado nuevo lo dice la API, no se cambia en memoria.
// - Un 409 (o 403/404 al actuar) muestra el mensaje de la API y recarga.

import { useState } from "react";
import { Link, useParams } from "react-router";

import { Aviso, Boton, EsqueletoLineas, EstadoError, Tarjeta } from "../../../components/ui/index.js";
import { useCasosDeUso } from "../../../../composicion/ProveedorDeCasosDeUso.jsx";
import { crearErrorApi, CODIGOS_ERROR } from "../../../../domain/entidades/errores.js";
import { hoyEnMexico } from "../../../../domain/rules/fechas.js";
import { esNoEncontrado, mensajeDeError } from "../compartido/errores.js";
import OrdenNoEncontrada from "../compartido/OrdenNoEncontrada.jsx";
import { folioDeRuta } from "../compartido/presentacion.js";
import { useCarga } from "../compartido/useCarga.js";
import { ModalDeAccion } from "../modales/ModalesDeOrden.jsx";
import BarraDeAcciones from "./BarraDeAcciones.jsx";
import {
  EncabezadoDetalle,
  SeccionCalificacion,
  SeccionClienteYEquipo,
  SeccionDiagnostico,
  SeccionEvidencias,
  SeccionFalla,
  SeccionHistorial,
  SeccionReparacion,
} from "./SeccionesDetalle.jsx";

/** Pide la orden con su historial y sus evidencias. */
export async function cargarDetalle(ordenes, folio) {
  if (!folio) throw crearErrorApi(CODIGOS_ERROR.NO_ENCONTRADO);
  const [orden, historial, evidencias] = await Promise.all([
    ordenes.obtenerOrden(folio),
    ordenes.listarHistorial(folio, { porPagina: 100 }),
    ordenes.listarEvidencias(folio, { porPagina: 100 }),
  ]);
  return { orden, historial: historial.items, evidencias: evidencias.items };
}

/** Contenido del detalle con los datos ya cargados (también lo usan las pruebas). */
export function VistaDetalleOrden({ orden, historial, evidencias, hoy, aviso, alElegirAccion }) {
  const puedeSubirEvidencia = orden.accionesPermitidas?.includes("subirEvidencia");
  return (
    <div className="flex flex-col gap-6">
      <EncabezadoDetalle orden={orden} hoy={hoy} />
      <BarraDeAcciones folio={orden.folio} accionesPermitidas={orden.accionesPermitidas} alElegir={alElegirAccion} />
      {aviso && (
        <Aviso
          variante={aviso.tipo}
          titulo={aviso.tipo === "peligro" ? "La orden cambió" : undefined}
          accion={
            aviso.enlace && (
              <Link to={aviso.enlace.ruta} className="font-semibold underline">
                {aviso.enlace.texto}
              </Link>
            )
          }
        >
          {aviso.texto}
        </Aviso>
      )}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <SeccionClienteYEquipo orden={orden} />
          <SeccionFalla orden={orden} />
          <SeccionDiagnostico orden={orden} />
          <SeccionReparacion orden={orden} />
          <SeccionCalificacion calificacion={orden.calificacion} />
          <SeccionEvidencias
            evidencias={evidencias}
            acciones={
              puedeSubirEvidencia ? (
                <Boton variante="secundario" tamano="sm" icono="add_a_photo" onClick={() => alElegirAccion?.("subirEvidencia")}>
                  Subir evidencia
                </Boton>
              ) : null
            }
          />
        </div>
        <div className="flex flex-col gap-6">
          <SeccionHistorial eventos={historial} />
        </div>
      </div>
    </div>
  );
}

export default function PaginaDetalleOrden() {
  const { ordenes } = useCasosDeUso();
  const { folio: textoFolio } = useParams();
  const folio = folioDeRuta(textoFolio);
  const carga = useCarga(() => cargarDetalle(ordenes, folio), [folio]);
  const [accionAbierta, setAccionAbierta] = useState(null);
  const [aviso, setAviso] = useState(null);

  function alTerminar(avisoDeExito) {
    setAccionAbierta(null);
    setAviso({ tipo: "exito", ...avisoDeExito, folio });
    carga.recargar();
  }

  function alCambiarLaOrden(error) {
    setAccionAbierta(null);
    setAviso({ tipo: "peligro", texto: `${mensajeDeError(error)} Se actualizó la información de la orden.`, folio });
    carga.recargar();
  }

  const volver = (
    <Boton como={Link} to="/ordenes" variante="fantasma" icono="arrow_back" anchoAutomatico className="no-imprimir self-start">
      Órdenes
    </Boton>
  );

  if (carga.estado === "cargando" && !carga.datos) {
    return (
      <div className="flex flex-col gap-6">
        {volver}
        <Tarjeta>
          <EsqueletoLineas lineas={6} texto="Cargando la orden…" />
        </Tarjeta>
      </div>
    );
  }

  if (carga.estado === "error" && !carga.datos) {
    return (
      <div className="flex flex-col gap-6">
        {volver}
        {esNoEncontrado(carga.error) ? (
          <OrdenNoEncontrada />
        ) : (
          <Tarjeta relleno={false}>
            <EstadoError mensaje={mensajeDeError(carga.error)} alReintentar={carga.reintentar} />
          </Tarjeta>
        )}
      </div>
    );
  }

  const { orden, historial, evidencias } = carga.datos;

  return (
    <div className="flex flex-col gap-6">
      {volver}
      {carga.estado === "error" && (
        <Aviso variante="peligro" titulo="No se pudo actualizar la orden">
          {mensajeDeError(carga.error)}{" "}
          <button type="button" className="font-semibold underline" onClick={carga.reintentar}>
            Reintentar
          </button>
        </Aviso>
      )}
      <VistaDetalleOrden
        orden={orden}
        historial={historial}
        evidencias={evidencias}
        hoy={hoyEnMexico()}
        aviso={aviso?.folio === folio ? aviso : null}
        alElegirAccion={(accion) => {
          setAviso(null);
          setAccionAbierta(accion);
        }}
      />
      <ModalDeAccion
        key={accionAbierta ?? "ninguna"}
        accion={accionAbierta}
        orden={orden}
        alCerrar={() => setAccionAbierta(null)}
        alTerminar={alTerminar}
        alCambiarLaOrden={alCambiarLaOrden}
      />
    </div>
  );
}

// F4 — Ticket imprimible. Ruta /ordenes/:folio/ticket, permiso ordenes:ver.
// Dueño: front-flujo-ordenes.
//
// En pantalla: barra con «Imprimir» y «Volver a la orden». En papel: solo la hoja
// (la barra lleva «no-imprimir» y los botones se ocultan solos, impresion.css).
// Después de registrar una orden en F1, se llega aquí directo.

import { Link, useLocation, useParams } from "react-router";

import { Aviso, Boton, EsqueletoLineas, EstadoError, Tarjeta } from "../../../components/ui/index.js";
import { useCasosDeUso } from "../../../../composicion/ProveedorDeCasosDeUso.jsx";
import { crearErrorApi, CODIGOS_ERROR } from "../../../../domain/entidades/errores.js";
import { formatearFolio } from "../../../../utils/formatos.js";
import { esNoEncontrado, mensajeDeError } from "../compartido/errores.js";
import { folioDeRuta } from "../compartido/presentacion.js";
import { useCarga } from "../compartido/useCarga.js";
import OrdenNoEncontrada from "../compartido/OrdenNoEncontrada.jsx";
import VistaTicket from "./VistaTicket.jsx";

export default function PaginaTicket() {
  const { ordenes } = useCasosDeUso();
  const { folio: textoFolio } = useParams();
  const { state } = useLocation();
  const folio = folioDeRuta(textoFolio);
  const carga = useCarga(
    () => (folio ? ordenes.obtenerOrden(folio) : Promise.reject(crearErrorApi(CODIGOS_ERROR.NO_ENCONTRADO))),
    [folio],
  );

  if (carga.estado === "cargando") {
    return (
      <Tarjeta>
        <EsqueletoLineas lineas={8} texto="Preparando el ticket…" />
      </Tarjeta>
    );
  }

  if (carga.estado === "error") {
    return esNoEncontrado(carga.error) ? (
      <OrdenNoEncontrada />
    ) : (
      <Tarjeta relleno={false}>
        <EstadoError mensaje={mensajeDeError(carga.error)} alReintentar={carga.reintentar} />
      </Tarjeta>
    );
  }

  const orden = carga.datos;

  return (
    <div className="flex flex-col gap-4">
      <div className="no-imprimir flex flex-col gap-3">
        {state?.recienCreada && (
          <Aviso variante="exito" titulo={`Orden ${formatearFolio(orden.folio)} registrada`}>
            Imprime el ticket y pide al cliente que lo firme.
          </Aviso>
        )}
        <div role="toolbar" aria-label="Acciones del ticket" className="flex flex-col gap-2 md:flex-row md:justify-between">
          <Boton como={Link} to={`/ordenes/${orden.folio}`} variante="fantasma" icono="arrow_back">
            Volver a la orden
          </Boton>
          <Boton icono="print" onClick={() => window.print()}>
            Imprimir
          </Boton>
        </div>
      </div>
      <VistaTicket orden={orden} />
    </div>
  );
}

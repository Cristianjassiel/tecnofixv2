// Información relacionada de los detalles C3 (cliente) y C6 (equipo).
// Dueño: front-crud. Documento del frontend, secciones 4.5 y 7.
//
// Cada lista pide su propia página al servidor y tiene su carga, su vacío y su
// error, para que una falla no tape el resto del detalle. El historial muestra
// solo lo que devuelve la API: el técnico recibe únicamente sus órdenes.

import { useEffect, useState } from "react";
import { Link } from "react-router";

import { puede } from "../../../domain/auth/permisos.js";
import { BadgeEstado, EstadoError, EstadoVacio, Paginacion, Tabla } from "../../components/ui/index.js";
import { SIN_DATO, etiquetaTipoEquipo, formatearFechaCorta, formatearFolio } from "../../../utils/formatos.js";
import { mensajeError } from "./errores.js";

export const RELACIONADOS_POR_PAGINA = 5;
const CLASES_ENLACE = "font-semibold text-primario underline-offset-2 hover:underline";

/** Nombre del cliente, con enlace a su detalle si la sesión puede verlo (7.2). */
export function EnlaceCliente({ cliente, sesion }) {
  if (!cliente) return SIN_DATO;
  if (!puede(sesion?.permisos, "clientes:ver")) return cliente.nombreCompleto;
  return <Link to={`/clientes/${cliente.id}`} className={CLASES_ENLACE}>{cliente.nombreCompleto}</Link>;
}

/** Lista paginada. «pedir({ pagina, porPagina })» es el caso de uso ya ligado al registro. */
export function ListaRelacionada({ titulo, pedir, columnas, claveFila, tituloVacio, mensajeVacio }) {
  const [pagina, setPagina] = useState(1);
  const [intento, setIntento] = useState(0);
  const [respuesta, setRespuesta] = useState(null);
  const [error, setError] = useState("");

  // «pedir» cambia en cada dibujo; quien usa la lista le pone key por registro.
  useEffect(() => {
    let vigente = true;
    setRespuesta(null);
    setError("");
    pedir({ pagina, porPagina: RELACIONADOS_POR_PAGINA })
      .then((datos) => { if (vigente) setRespuesta(datos); })
      .catch((e) => { if (vigente) setError(mensajeError(e)); });
    return () => { vigente = false; };
  }, [pagina, intento]);

  return (
    <section aria-label={titulo} className="flex flex-col gap-3">
      <h3 className="text-base font-semibold text-texto">{titulo}</h3>
      {error
        ? <EstadoError nivelTitulo={4} mensaje={error} alReintentar={() => setIntento((actual) => actual + 1)} />
        : <Tabla titulo={titulo} columnas={columnas} filas={respuesta?.items ?? []} claveFila={claveFila} cargando={!respuesta} vacio={<EstadoVacio nivelTitulo={4} titulo={tituloVacio} mensaje={mensajeVacio} />} />}
      {respuesta && <Paginacion total={respuesta.total} pagina={pagina} porPagina={RELACIONADOS_POR_PAGINA} alCambiar={setPagina} />}
    </section>
  );
}

const nombreDeEquipo = (equipo) => `${etiquetaTipoEquipo(equipo.tipo)} ${equipo.marca} ${equipo.modelo}`;

function HistorialDeOrdenes({ pedir, sesion, columnaPropia, mensajeVacio }) {
  const verOrdenes = puede(sesion?.permisos, "ordenes:ver");
  const columnas = [
    { clave: "folio", titulo: "Folio", movil: true, celda: (orden) => verOrdenes ? <Link to={`/ordenes/${orden.folio}`} className={CLASES_ENLACE}>{formatearFolio(orden.folio)}</Link> : formatearFolio(orden.folio) },
    { clave: "estado", titulo: "Estado", movil: true, celda: (orden) => <BadgeEstado estado={orden.estado} /> },
    columnaPropia,
    { clave: "fechaRecepcion", titulo: "Recibida", movil: true, celda: (orden) => formatearFechaCorta(orden.fechaRecepcion) },
  ];
  return <ListaRelacionada titulo="Historial de órdenes" pedir={pedir} columnas={columnas} claveFila={(orden) => orden.folio} tituloVacio="No hay órdenes para mostrar" mensajeVacio={mensajeVacio} />;
}

/** C3: equipos del cliente y sus órdenes. */
export function RelacionadosDeCliente({ cliente, casos, sesion }) {
  const columnasEquipo = [
    { clave: "equipo", titulo: "Equipo", movil: true, celda: (equipo) => <Link to={`/equipos/${equipo.id}`} className={CLASES_ENLACE}>{nombreDeEquipo(equipo)}</Link> },
    { clave: "numeroSerie", titulo: "Número de serie", movil: true },
    { clave: "numeroOrdenes", titulo: "Órdenes", movil: true },
  ];
  return <>
    {puede(sesion?.permisos, "equipos:ver") && <ListaRelacionada titulo="Equipos del cliente" pedir={(paginacion) => casos.equipos.listarEquipos({ cliente: cliente.id, ...paginacion })} columnas={columnasEquipo} tituloVacio="Este cliente no tiene equipos" mensajeVacio="Cuando registres un equipo a su nombre, aparecerá aquí." />}
    <HistorialDeOrdenes pedir={(paginacion) => casos.clientes.listarOrdenesDeCliente(cliente.id, paginacion)} sesion={sesion} columnaPropia={{ clave: "equipo", titulo: "Equipo", movil: true, celda: (orden) => nombreDeEquipo(orden.equipo) }} mensajeVacio="Aquí aparecen las órdenes de este cliente que puedes consultar." />
  </>;
}

/** C6: órdenes del equipo. */
export function RelacionadosDeEquipo({ equipo, casos, sesion }) {
  return <HistorialDeOrdenes pedir={(paginacion) => casos.equipos.listarOrdenesDeEquipo(equipo.id, paginacion)} sesion={sesion} columnaPropia={{ clave: "tecnico", titulo: "Técnico", movil: true, celda: (orden) => orden.tecnico?.nombre ?? "Sin asignar" }} mensajeVacio="Aquí aparecen las órdenes de este equipo que puedes consultar." />;
}

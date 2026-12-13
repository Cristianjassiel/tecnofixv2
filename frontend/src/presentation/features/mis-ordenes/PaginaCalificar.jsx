// F9 — Calificar servicio. Ruta /mis-ordenes/:folio/calificar, permiso ordenes:calificar.
// Dueño: front-flujo-ordenes. Documento del frontend 4.7 (F9) y tabla 6.18.
//
// - Cinco estrellas grandes (44 px, Estrellas de Diseño UI), comentario opcional
//   y «Enviar calificación». El formulario aparece solo si «calificar» viene en
//   accionesPermitidas.
// - Si ya calificó, muestra su calificación en solo lectura.
// - Al enviar, vuelve a pedir la orden. Un 409 (ya calificada) muestra el mensaje
//   de la API y recarga: entonces se ve en solo lectura.

import { useState } from "react";
import { Link, useParams } from "react-router";

import {
  AccionesFormulario,
  Aviso,
  Boton,
  EsqueletoLineas,
  EstadoError,
  Estrellas,
  Formulario,
  Tarjeta,
} from "../../components/ui/index.js";
import { useCasosDeUso } from "../../../composicion/ProveedorDeCasosDeUso.jsx";
import { FORMULARIO_CALIFICAR } from "../../../domain/rules/formularios.js";
import { campoDe } from "../../../domain/rules/validar.js";
import { formatearFecha, formatearFolio } from "../../../utils/formatos.js";
import CampoDeRegla from "../ordenes/compartido/CampoDeRegla.jsx";
import { DESTINOS_DE_ERROR, clasificarError, esNoEncontrado, mensajeDeError } from "../ordenes/compartido/errores.js";
import { descripcionDelEquipo, folioDeRuta } from "../ordenes/compartido/presentacion.js";
import { useCarga } from "../ordenes/compartido/useCarga.js";
import { useFormularioDeRegla } from "../ordenes/compartido/useFormularioDeRegla.js";
import { OrdenNoEncontrada, cargarOrdenDelCliente } from "./cargar.js";

export const MENSAJE_GRACIAS = "¡Gracias por calificar nuestro servicio!";

/** Calificación ya enviada, en solo lectura. */
export function CalificacionEnviada({ calificacion }) {
  return (
    <Tarjeta titulo="Tu calificación">
      <div className="flex flex-col gap-2">
        <Estrellas soloLectura valor={calificacion.puntuacion} />
        {calificacion.comentario && <p className="text-base text-texto">«{calificacion.comentario}»</p>}
        <p className="text-sm text-texto-secundario">Calificaste el {formatearFecha(calificacion.fecha)}.</p>
      </div>
    </Tarjeta>
  );
}

/** Qué muestra F9 para esta orden: «leer», «calificar» o «noDisponible». */
export function modoDeCalificacion(orden) {
  if (orden?.calificacion) return "leer";
  if (orden?.accionesPermitidas?.includes("calificar")) return "calificar";
  return "noDisponible";
}

export function FormularioCalificar({ orden, alTerminar, alCambiarLaOrden }) {
  const { ordenes } = useCasosDeUso();
  const forma = useFormularioDeRegla(FORMULARIO_CALIFICAR, { puntuacion: "", comentario: "" });
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    const { valido, datos } = forma.validar();
    if (!valido || enviando) return;
    setEnviando(true);
    try {
      await ordenes.calificarOrden(orden.folio, datos);
      alTerminar();
    } catch (error) {
      setEnviando(false);
      const destino = clasificarError(error);
      if (destino === DESTINOS_DE_ERROR.campos) forma.ponerErroresDelServidor(error.errores, error.mensaje);
      else if (destino === DESTINOS_DE_ERROR.recargar) alCambiarLaOrden(error);
      else forma.setErrorGeneral(mensajeDeError(error));
    }
  }

  return (
    <Tarjeta>
      <Formulario alEnviar={enviar} errores={forma.errores} errorGeneral={forma.errorGeneral} tituloError="No se pudo enviar">
        <CampoDeRegla forma={forma} definicion={campoDe(FORMULARIO_CALIFICAR, "puntuacion")} />
        <CampoDeRegla forma={forma} definicion={campoDe(FORMULARIO_CALIFICAR, "comentario")} />
        <AccionesFormulario>
          <Boton type="submit" tamano="lg" icono="star" cargando={enviando} textoCargando="Enviando…">
            Enviar calificación
          </Boton>
        </AccionesFormulario>
      </Formulario>
    </Tarjeta>
  );
}

export default function PaginaCalificar() {
  const { ordenes } = useCasosDeUso();
  const { folio: textoFolio } = useParams();
  const folio = folioDeRuta(textoFolio);
  const carga = useCarga(() => cargarOrdenDelCliente(ordenes, folio), [folio]);
  const [aviso, setAviso] = useState(null);

  const orden = carga.datos;
  const modo = orden ? modoDeCalificacion(orden) : null;

  return (
    <div className="densidad-comoda mx-auto flex w-full max-w-2xl flex-col gap-5">
      <Boton
        como={Link}
        to={folio ? `/mis-ordenes/${folio}` : "/mis-ordenes"}
        variante="fantasma"
        icono="arrow_back"
        anchoAutomatico
        className="self-start"
      >
        Volver al seguimiento
      </Boton>

      {carga.estado === "cargando" && !orden && (
        <Tarjeta>
          <EsqueletoLineas lineas={4} texto="Cargando tu orden…" />
        </Tarjeta>
      )}
      {carga.estado === "error" &&
        !orden &&
        (esNoEncontrado(carga.error) ? (
          <OrdenNoEncontrada />
        ) : (
          <Tarjeta relleno={false}>
            <EstadoError mensaje={mensajeDeError(carga.error)} alReintentar={carga.reintentar} />
          </Tarjeta>
        ))}

      {orden && (
        <>
          <header className="flex flex-col gap-1">
            <h1 className="text-2xl font-bold text-texto">Califica el servicio</h1>
            <p className="text-sm text-texto-secundario">
              {descripcionDelEquipo(orden.equipo)} · Orden {formatearFolio(orden.folio)}
            </p>
          </header>
          {aviso && <Aviso variante={aviso.tipo}>{aviso.texto}</Aviso>}
          {modo === "leer" && <CalificacionEnviada calificacion={orden.calificacion} />}
          {modo === "calificar" && (
            <FormularioCalificar
              orden={orden}
              alTerminar={() => {
                setAviso({ tipo: "exito", texto: MENSAJE_GRACIAS });
                carga.recargar();
              }}
              alCambiarLaOrden={(error) => {
                setAviso({ tipo: "peligro", texto: mensajeDeError(error) });
                carga.recargar();
              }}
            />
          )}
          {modo === "noDisponible" && (
            <Aviso variante="info" titulo="Todavía no puedes calificar esta orden">
              Podrás hacerlo cuando recojas tu equipo.
            </Aviso>
          )}
        </>
      )}
    </div>
  );
}

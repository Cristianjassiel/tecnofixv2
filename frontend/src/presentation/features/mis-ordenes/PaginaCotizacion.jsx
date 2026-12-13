// F8 — Revisar cotización. Ruta /mis-ordenes/:folio/cotizacion, permiso ordenes:aprobar.
// Dueño: front-flujo-ordenes. Documento del frontend 4.7 (F8) y tabla 6.17.
//
// - Diagnóstico en texto claro y desglose (el total viene de la API).
// - «Aprobar reparación» (primario) y «Rechazar» (contorno, pide confirmación y
//   un comentario opcional). Cada botón aparece solo si su acción viene en
//   accionesPermitidas.
// - Explica que, si rechaza, se cobra el cargo de diagnóstico al recoger el equipo.
// - Al terminar, va al seguimiento (F7), que vuelve a pedir la orden.
// - Un 409 muestra el mensaje de la API y recarga la orden.

import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import {
  AreaTexto,
  Aviso,
  Boton,
  ConfirmarAccion,
  EsqueletoLineas,
  EstadoError,
  Tarjeta,
} from "../../components/ui/index.js";
import { useCasosDeUso } from "../../../composicion/ProveedorDeCasosDeUso.jsx";
import { FORMULARIO_RECHAZAR } from "../../../domain/rules/formularios.js";
import { campoDe } from "../../../domain/rules/validar.js";
import { formatearDinero, formatearFolio } from "../../../utils/formatos.js";
import { DESTINOS_DE_ERROR, clasificarError, esNoEncontrado, mensajeDeError } from "../ordenes/compartido/errores.js";
import { descripcionDelEquipo, folioDeRuta } from "../ordenes/compartido/presentacion.js";
import { useCarga } from "../ordenes/compartido/useCarga.js";
import { useFormularioDeRegla } from "../ordenes/compartido/useFormularioDeRegla.js";
import { OrdenNoEncontrada, cargarOrdenDelCliente } from "./cargar.js";
import DesgloseCotizacion from "./DesgloseCotizacion.jsx";

export const MENSAJES_COTIZACION = Object.freeze({
  aprobada: "Aprobaste la reparación. Te avisaremos cuando tu equipo esté listo.",
  rechazada: "Rechazaste la reparación. Puedes pasar por tu equipo; al recogerlo se cobra el cargo por diagnóstico.",
});

/** Texto que explica el cargo de diagnóstico si rechaza (4.7, F8). */
export function textoDelCargoPorDiagnostico(cotizacion) {
  return `Si rechazas la reparación, al recoger tu equipo se cobra el cargo por diagnóstico de ${formatearDinero(cotizacion?.cargoDiagnostico ?? 0)}.`;
}

/** Contenido de F8 con la orden cargada (también lo usan las pruebas). */
export function VistaCotizacion({ orden, enviando, aviso, alAprobar, alRechazar }) {
  const permitidas = orden.accionesPermitidas ?? [];
  const puedeAprobar = permitidas.includes("aprobar");
  const puedeRechazar = permitidas.includes("rechazar");
  const { cotizacion } = orden;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-texto">Revisa tu cotización</h1>
        <p className="text-sm text-texto-secundario">
          {descripcionDelEquipo(orden.equipo)} · Orden {formatearFolio(orden.folio)}
        </p>
      </header>

      {aviso && (
        <Aviso variante="peligro" titulo="Tu orden cambió">
          {aviso}
        </Aviso>
      )}

      <Tarjeta titulo="Lo que encontramos">
        <p className="text-base whitespace-pre-line text-texto">{orden.diagnosticoTecnico || "—"}</p>
      </Tarjeta>

      {cotizacion ? (
        <Tarjeta titulo="Cuánto cuesta">
          <div className="flex flex-col gap-4">
            <DesgloseCotizacion cotizacion={cotizacion} />
            <Aviso variante="info" titulo="Si decides no reparar">
              {textoDelCargoPorDiagnostico(cotizacion)}
            </Aviso>
          </div>
        </Tarjeta>
      ) : (
        <Aviso variante="info">Esta orden todavía no tiene cotización.</Aviso>
      )}

      {puedeAprobar || puedeRechazar ? (
        <div className="flex flex-col gap-3 md:flex-row-reverse md:justify-start">
          {puedeAprobar && (
            <Boton tamano="lg" icono="check_circle" cargando={enviando === "aprobar"} disabled={Boolean(enviando)} onClick={alAprobar}>
              Aprobar reparación
            </Boton>
          )}
          {puedeRechazar && (
            <Boton tamano="lg" variante="secundario" icono="cancel" disabled={Boolean(enviando)} onClick={alRechazar}>
              Rechazar
            </Boton>
          )}
        </div>
      ) : (
        <Aviso variante="info" titulo="No hay nada por responder">
          Esta cotización ya no espera tu respuesta.{" "}
          <Link to={`/mis-ordenes/${orden.folio}`} className="font-semibold underline">
            Ver el seguimiento de tu orden
          </Link>
        </Aviso>
      )}
    </div>
  );
}

export default function PaginaCotizacion() {
  const { ordenes } = useCasosDeUso();
  const navegar = useNavigate();
  const { folio: textoFolio } = useParams();
  const folio = folioDeRuta(textoFolio);
  const carga = useCarga(() => cargarOrdenDelCliente(ordenes, folio), [folio]);
  const [enviando, setEnviando] = useState(null); // "aprobar" | "rechazar" | null
  const [aviso, setAviso] = useState(null);
  const [confirmando, setConfirmando] = useState(false);
  const forma = useFormularioDeRegla(FORMULARIO_RECHAZAR, { comentario: "" });

  function alCambiarLaOrden(error) {
    setConfirmando(false);
    setAviso(`${mensajeDeError(error)} Ya actualizamos la información.`);
    carga.recargar();
  }

  async function aprobar() {
    setAviso(null);
    setEnviando("aprobar");
    try {
      await ordenes.aprobarCotizacion(folio);
      navegar(`/mis-ordenes/${folio}`, { state: { aviso: MENSAJES_COTIZACION.aprobada } });
    } catch (error) {
      setEnviando(null);
      if (clasificarError(error) === DESTINOS_DE_ERROR.recargar) alCambiarLaOrden(error);
      else setAviso(mensajeDeError(error));
    }
  }

  async function rechazar() {
    const { valido, datos } = forma.validar();
    if (!valido) return;
    setEnviando("rechazar");
    try {
      await ordenes.rechazarCotizacion(folio, datos);
      navegar(`/mis-ordenes/${folio}`, { state: { aviso: MENSAJES_COTIZACION.rechazada } });
    } catch (error) {
      setEnviando(null);
      const destino = clasificarError(error);
      if (destino === DESTINOS_DE_ERROR.campos) forma.ponerErroresDelServidor(error.errores, error.mensaje);
      else if (destino === DESTINOS_DE_ERROR.recargar) alCambiarLaOrden(error);
      else forma.setErrorGeneral(mensajeDeError(error));
    }
  }

  const comentario = campoDe(FORMULARIO_RECHAZAR, "comentario");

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
      {carga.estado === "cargando" && !carga.datos && (
        <Tarjeta>
          <EsqueletoLineas lineas={5} texto="Cargando tu cotización…" />
        </Tarjeta>
      )}
      {carga.estado === "error" &&
        !carga.datos &&
        (esNoEncontrado(carga.error) ? (
          <OrdenNoEncontrada />
        ) : (
          <Tarjeta relleno={false}>
            <EstadoError mensaje={mensajeDeError(carga.error)} alReintentar={carga.reintentar} />
          </Tarjeta>
        ))}
      {carga.datos && (
        <VistaCotizacion
          orden={carga.datos}
          enviando={enviando}
          aviso={aviso}
          alAprobar={aprobar}
          alRechazar={() => {
            setAviso(null);
            forma.reiniciar({ comentario: "" });
            setConfirmando(true);
          }}
        />
      )}

      <ConfirmarAccion
        abierto={confirmando}
        titulo="¿Rechazar la reparación?"
        mensaje={carga.datos ? textoDelCargoPorDiagnostico(carga.datos.cotizacion) : undefined}
        textoConfirmar="Rechazar reparación"
        textoCancelar="Volver"
        cargando={enviando === "rechazar"}
        alConfirmar={rechazar}
        alCancelar={() => setConfirmando(false)}
      >
        {forma.errorGeneral && <Aviso variante="peligro">{forma.errorGeneral}</Aviso>}
        <AreaTexto
          etiqueta={comentario.etiqueta}
          ayuda={comentario.ayuda}
          placeholder={comentario.placeholder}
          maxLength={comentario.maximo}
          value={forma.valores.comentario}
          error={forma.errores.comentario}
          onChange={(evento) => forma.cambiar("comentario", evento.target.value)}
          onBlur={() => forma.salir("comentario")}
        />
      </ConfirmarAccion>
    </div>
  );
}

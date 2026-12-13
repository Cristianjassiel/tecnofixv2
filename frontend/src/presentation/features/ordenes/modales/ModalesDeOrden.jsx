// Modales de acción sobre la orden (M1–M9, documento del frontend 4.3 y 6.9–6.16).
// Dueño: front-flujo-ordenes.
//
// Todos siguen las reglas de formularios y de foco de Diseño UI (ModalDeFormulario):
// validan al salir del campo y al enviar, deshabilitan el botón mientras envían y
// llevan el foco al primer error. Al terminar, F3 vuelve a pedir la orden.
//
// Props comunes de cada modal:
//   orden               OrdenDetalle de la API.
//   alCerrar()          Cancelar o cerrar.
//   alTerminar(aviso)   Éxito. aviso = { texto, enlace?: { ruta, texto } }.
//   alCambiarLaOrden(e) 409, 403 o 404: F3 muestra el mensaje de la API y recarga.

import { useMemo, useState } from "react";

import { Aviso, FilaCampos, SelectorConBusqueda } from "../../../components/ui/index.js";
import { useCasosDeUso } from "../../../../composicion/ProveedorDeCasosDeUso.jsx";
import { campoDe } from "../../../../domain/rules/validar.js";
import { formatearDinero, formatearFolio } from "../../../../utils/formatos.js";
import CampoDeRegla from "../compartido/CampoDeRegla.jsx";
import ModalDeFormulario, { useEnvioDeFormulario } from "../compartido/ModalDeFormulario.jsx";
import { OPCIONES, opcionDeTecnico } from "../compartido/presentacion.js";
import { useCarga } from "../compartido/useCarga.js";
import { useSesion } from "../../autenticacion/sesion/ProveedorDeSesion.jsx";
import { useFormularioDeRegla } from "../compartido/useFormularioDeRegla.js";
import { ENVIOS, camposQueCambiaron, montoComoTexto, totalDeReferencia } from "./envios.js";

/** Estado y envío de un modal de acción. */
function useModalDeAccion(accion, { orden, alTerminar, alCambiarLaOrden, avisoDeExito, queValidar }) {
  const casosDeUso = useCasosDeUso();
  const envio = ENVIOS[accion];
  // Los valores iniciales se toman una vez, al abrir.
  const [iniciales] = useState(() => envio.iniciales(orden));
  const forma = useFormularioDeRegla(envio.formulario, iniciales);
  const { enviando, enviar } = useEnvioDeFormulario({
    forma,
    ejecutar: (datos) => envio.ejecutar(casosDeUso, orden.folio, datos),
    alTerminar: (resultado) => alTerminar(avisoDeExito(resultado)),
    alCambiarLaOrden,
    queValidar: queValidar ? () => queValidar(iniciales, forma.valores) : undefined,
  });
  const definicion = (campo) => campoDe(envio.formulario, campo);
  return { casosDeUso, forma, enviando, enviar, definicion };
}

/** Monto en solo lectura arriba del formulario (6.14). */
function MontoACobrar({ etiqueta, monto, children }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-borde bg-fondo px-4 py-3">
      <p className="text-sm text-texto-secundario">{etiqueta}</p>
      <p className="text-2xl font-bold text-texto tabular-nums">{formatearDinero(monto)}</p>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------- M1 Editar orden

export function ModalEditarOrden({ orden, alCerrar, alTerminar, alCambiarLaOrden }) {
  const { forma, enviando, enviar, definicion, casosDeUso } = useModalDeAccion("editar", {
    orden,
    alTerminar,
    alCambiarLaOrden,
    avisoDeExito: () => ({ texto: "Orden actualizada." }),
    queValidar: (iniciales, valores) => {
      const cambiados = camposQueCambiaron(iniciales, valores);
      return cambiados ? { soloEstos: cambiados } : null;
    },
  });
  // El selector de técnico solo va si la sesión tiene tecnicos:ver (permisos.md).
  const verTecnicos = useSesion().puede("tecnicos:ver");
  const tecnicos = useCarga(
    () => (verTecnicos ? casosDeUso.usuarios.listarTecnicos({ porPagina: 100 }) : Promise.resolve(null)),
    [verTecnicos],
  );

  return (
    <ModalDeFormulario
      abierto
      alCerrar={alCerrar}
      titulo={`Editar orden ${formatearFolio(orden.folio)}`}
      descripcion={verTecnicos ? "Cambia el técnico, la prioridad o la fecha estimada." : "Cambia la prioridad o la fecha estimada."}
      forma={forma}
      enviando={enviando}
      alEnviar={enviar}
      textoEnviar="Guardar cambios"
    >
      {verTecnicos && (
        <CampoDeRegla
          forma={forma}
          definicion={definicion("tecnico")}
          opciones={(tecnicos.datos?.items ?? []).map(opcionDeTecnico)}
          ayuda={tecnicos.estado === "error" ? "No se pudo cargar la lista de técnicos." : undefined}
        />
      )}
      <CampoDeRegla forma={forma} definicion={definicion("prioridad")} opciones={OPCIONES.prioridad} />
      <CampoDeRegla forma={forma} definicion={definicion("fechaEntregaEstimada")} />
    </ModalDeFormulario>
  );
}

// ---------------------------------------------------------------- M2 Iniciar diagnóstico

export function ModalIniciarDiagnostico({ orden, alCerrar, alTerminar, alCambiarLaOrden }) {
  const { forma, enviando, enviar, definicion } = useModalDeAccion("iniciarDiagnostico", {
    orden,
    alTerminar,
    alCambiarLaOrden,
    avisoDeExito: () => ({ texto: "Diagnóstico iniciado." }),
  });
  return (
    <ModalDeFormulario
      abierto
      alCerrar={alCerrar}
      titulo="Iniciar diagnóstico"
      descripcion={`La orden ${formatearFolio(orden.folio)} pasa a «En diagnóstico».`}
      forma={forma}
      enviando={enviando}
      alEnviar={enviar}
      textoEnviar="Iniciar diagnóstico"
      conNotaDeObligatorios={false}
    >
      <CampoDeRegla forma={forma} definicion={definicion("comentario")} />
    </ModalDeFormulario>
  );
}

// ---------------------------------------------------------------- M3 Enviar cotización

export function ModalCotizar({ orden, alCerrar, alTerminar, alCambiarLaOrden }) {
  const { forma, enviando, enviar, definicion, casosDeUso } = useModalDeAccion("cotizar", {
    orden,
    alTerminar,
    alCambiarLaOrden,
    avisoDeExito: () => ({ texto: "Cotización enviada. El cliente ya puede revisarla." }),
  });
  const [servicioElegido, setServicioElegido] = useState(null);
  const tipoEquipo = orden.equipo?.tipo;

  // 6.11: solo servicios activos del tipo de equipo de la orden.
  const buscarServicios = useMemo(
    () => async (texto) => {
      const pagina = await casosDeUso.catalogo.listarServicios({
        tipoEquipo,
        activo: true,
        q: texto || undefined,
        porPagina: 20,
      });
      return pagina.items.map((servicio) => ({
        valor: servicio.id,
        etiqueta: servicio.nombre,
        detalle: `Refacción ${formatearDinero(servicio.precioRefaccion)} · Mano de obra ${formatearDinero(servicio.precioManoObra)}`,
        servicio,
      }));
    },
    [casosDeUso, tipoEquipo],
  );

  function elegirServicio(opcion) {
    setServicioElegido(opcion);
    forma.cambiar("servicio", opcion ? String(opcion.valor) : "");
    if (opcion?.servicio) {
      // Al elegirlo, precarga refacción y mano de obra; se pueden ajustar (6.11).
      forma.cambiar("costoRefaccion", montoComoTexto(opcion.servicio.precioRefaccion));
      forma.cambiar("costoManoObra", montoComoTexto(opcion.servicio.precioManoObra));
    }
  }

  const total = totalDeReferencia(forma.valores);
  const servicio = definicion("servicio");

  return (
    <ModalDeFormulario
      abierto
      alCerrar={alCerrar}
      titulo="Enviar cotización"
      descripcion={`Orden ${formatearFolio(orden.folio)}. El cliente verá el diagnóstico y el desglose.`}
      tamano="lg"
      forma={forma}
      enviando={enviando}
      alEnviar={enviar}
      textoEnviar="Enviar cotización"
      textoEnviando="Enviando…"
    >
      <CampoDeRegla forma={forma} definicion={definicion("diagnosticoTecnico")} />
      <SelectorConBusqueda
        etiqueta={servicio.etiqueta}
        placeholder={servicio.placeholder}
        valor={servicioElegido}
        alCambiar={elegirServicio}
        buscar={buscarServicios}
        error={forma.errores.servicio}
        textoSinResultados="No hay servicios activos para este tipo de equipo."
      />
      <FilaCampos columnas={3}>
        <CampoDeRegla forma={forma} definicion={definicion("costoRefaccion")} />
        <CampoDeRegla forma={forma} definicion={definicion("costoManoObra")} />
        <CampoDeRegla forma={forma} definicion={definicion("cargoDiagnostico")} />
      </FilaCampos>
      {orden.esDeGarantia && (
        <Aviso variante="info" titulo="Orden de garantía">
          No lleva cargo por diagnóstico.
        </Aviso>
      )}
      <div className="flex flex-col gap-0.5 rounded-lg border border-borde bg-fondo px-4 py-3" aria-live="polite">
        <p className="text-sm text-texto-secundario">Total de referencia</p>
        <p className="text-xl font-bold text-texto tabular-nums">{formatearDinero(total)}</p>
        <p className="text-xs text-texto-secundario">Suma de los tres montos. El total oficial lo calcula el sistema al enviar.</p>
      </div>
    </ModalDeFormulario>
  );
}

// ---------------------------------------------------------------- M4 Marcar sin reparación

export function ModalSinReparacion({ orden, alCerrar, alTerminar, alCambiarLaOrden }) {
  const { forma, enviando, enviar, definicion } = useModalDeAccion("marcarSinReparacion", {
    orden,
    alTerminar,
    alCambiarLaOrden,
    avisoDeExito: () => ({ texto: "La orden quedó sin reparación. Recepción registrará la devolución." }),
  });
  return (
    <ModalDeFormulario
      abierto
      alCerrar={alCerrar}
      titulo="Marcar sin reparación"
      descripcion={`La orden ${formatearFolio(orden.folio)} pasa a «Rechazado» y el equipo se devuelve al cliente.`}
      forma={forma}
      enviando={enviando}
      alEnviar={enviar}
      textoEnviar="Marcar sin reparación"
      varianteEnviar="peligro"
    >
      <CampoDeRegla forma={forma} definicion={definicion("comentario")} />
    </ModalDeFormulario>
  );
}

// ---------------------------------------------------------------- M5 Terminar reparación

export function ModalTerminar({ orden, alCerrar, alTerminar, alCambiarLaOrden }) {
  const { forma, enviando, enviar, definicion } = useModalDeAccion("terminar", {
    orden,
    alTerminar,
    alCambiarLaOrden,
    avisoDeExito: () => ({ texto: "Reparación terminada. La orden está lista para entregar." }),
  });
  return (
    <ModalDeFormulario
      abierto
      alCerrar={alCerrar}
      titulo="Terminar reparación"
      descripcion={`Orden ${formatearFolio(orden.folio)}.`}
      forma={forma}
      enviando={enviando}
      alEnviar={enviar}
      textoEnviar="Terminar reparación"
    >
      {orden.cotizacion && (
        <p className="text-sm text-texto-secundario">
          Total de la cotización aprobada: <strong className="text-texto">{formatearDinero(orden.cotizacion.total)}</strong>
        </p>
      )}
      <CampoDeRegla forma={forma} definicion={definicion("notasReparacion")} />
      <CampoDeRegla forma={forma} definicion={definicion("costoFinal")} />
    </ModalDeFormulario>
  );
}

// ---------------------------------------------------------------- M6 Entrega y cobro

export function ModalEntregar({ orden, alCerrar, alTerminar, alCambiarLaOrden }) {
  const { forma, enviando, enviar, definicion } = useModalDeAccion("entregar", {
    orden,
    alTerminar,
    alCambiarLaOrden,
    avisoDeExito: () => ({
      texto: "Entrega registrada.",
      enlace: { ruta: `/ordenes/${orden.folio}/ticket`, texto: "Ver ticket con la entrega" },
    }),
  });
  return (
    <ModalDeFormulario
      abierto
      alCerrar={alCerrar}
      titulo="Entrega y cobro"
      descripcion={`Orden ${formatearFolio(orden.folio)}.`}
      forma={forma}
      enviando={enviando}
      alEnviar={enviar}
      textoEnviar="Registrar entrega"
    >
      <MontoACobrar etiqueta="Monto a cobrar" monto={orden.costoFinal}>
        <p className="text-sm font-medium text-exito">Garantía de {orden.garantiaDias} días a partir de hoy.</p>
      </MontoACobrar>
      <CampoDeRegla forma={forma} definicion={definicion("metodoPago")} opciones={OPCIONES.metodoPago} />
    </ModalDeFormulario>
  );
}

// ---------------------------------------------------------------- M7 Devolución sin reparar

export function ModalDevolver({ orden, alCerrar, alTerminar, alCambiarLaOrden }) {
  const { forma, enviando, enviar, definicion } = useModalDeAccion("devolver", {
    orden,
    alTerminar,
    alCambiarLaOrden,
    avisoDeExito: () => ({
      texto: "Devolución registrada.",
      enlace: { ruta: `/ordenes/${orden.folio}/ticket`, texto: "Ver ticket con la entrega" },
    }),
  });
  return (
    <ModalDeFormulario
      abierto
      alCerrar={alCerrar}
      titulo="Devolución sin reparar"
      descripcion={`Orden ${formatearFolio(orden.folio)}. El equipo se devuelve sin reparar.`}
      forma={forma}
      enviando={enviando}
      alEnviar={enviar}
      textoEnviar="Registrar devolución"
    >
      <MontoACobrar etiqueta="Cargo por diagnóstico a cobrar" monto={orden.cotizacion?.cargoDiagnostico ?? 0} />
      <CampoDeRegla forma={forma} definicion={definicion("metodoPago")} opciones={OPCIONES.metodoPago} />
    </ModalDeFormulario>
  );
}

// ---------------------------------------------------------------- M8 Orden de garantía

export function ModalGarantia({ orden, alCerrar, alTerminar, alCambiarLaOrden }) {
  const { forma, enviando, enviar, definicion } = useModalDeAccion("registrarGarantia", {
    orden,
    alTerminar,
    alCambiarLaOrden,
    avisoDeExito: (nueva) => ({
      texto: `Se creó la orden de garantía ${formatearFolio(nueva?.folio)}. Asígnale técnico desde su detalle.`,
      enlace: nueva?.folio ? { ruta: `/ordenes/${nueva.folio}`, texto: `Ver orden ${formatearFolio(nueva.folio)}` } : undefined,
    }),
  });
  return (
    <ModalDeFormulario
      abierto
      alCerrar={alCerrar}
      titulo="Orden de garantía"
      descripcion={`Nueva orden ligada a la ${formatearFolio(orden.folio)}.`}
      forma={forma}
      enviando={enviando}
      alEnviar={enviar}
      textoEnviar="Crear orden de garantía"
    >
      <CampoDeRegla forma={forma} definicion={definicion("fallaReportada")} />
      <CampoDeRegla forma={forma} definicion={definicion("categoriaFalla")} opciones={OPCIONES.categoriaFalla} />
    </ModalDeFormulario>
  );
}

// ---------------------------------------------------------------- M9 Subir evidencia

export function ModalEvidencia({ orden, alCerrar, alTerminar, alCambiarLaOrden }) {
  const { forma, enviando, enviar, definicion } = useModalDeAccion("subirEvidencia", {
    orden,
    alTerminar,
    alCambiarLaOrden,
    avisoDeExito: () => ({ texto: "Evidencia guardada." }),
  });
  return (
    <ModalDeFormulario
      abierto
      alCerrar={alCerrar}
      titulo="Subir evidencia"
      descripcion={`Foto del equipo de la orden ${formatearFolio(orden.folio)}.`}
      forma={forma}
      enviando={enviando}
      alEnviar={enviar}
      textoEnviar="Guardar foto"
      textoEnviando="Subiendo…"
    >
      <CampoDeRegla forma={forma} definicion={definicion("imagen")} captura="environment" />
      <CampoDeRegla forma={forma} definicion={definicion("momento")} opciones={OPCIONES.momento} />
    </ModalDeFormulario>
  );
}

/** Modal de cada acción de accionesPermitidas. */
export const MODAL_POR_ACCION = Object.freeze({
  editar: ModalEditarOrden,
  iniciarDiagnostico: ModalIniciarDiagnostico,
  cotizar: ModalCotizar,
  marcarSinReparacion: ModalSinReparacion,
  terminar: ModalTerminar,
  entregar: ModalEntregar,
  devolver: ModalDevolver,
  registrarGarantia: ModalGarantia,
  subirEvidencia: ModalEvidencia,
});

/** Abre el modal de la acción elegida (o nada). Se monta al abrir: cada vez empieza limpio. */
export function ModalDeAccion({ accion, ...props }) {
  const Componente = accion ? MODAL_POR_ACCION[accion] : null;
  return Componente ? <Componente {...props} /> : null;
}

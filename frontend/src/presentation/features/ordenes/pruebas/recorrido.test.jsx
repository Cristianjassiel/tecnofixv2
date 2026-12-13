// Guion de punta a punta de la sección 12, con datos simulados.
// Dueño: front-flujo-ordenes.
//
// Cada paso usa lo mismo que la pantalla: la regla de la sección 6 que valida el
// formulario, el envío del modal (modales/envios.js) y las vistas que se dibujan.
//
// Paso 1, pendiente: «cliente y equipo nuevos» se registran desde F1 con los
// formularios reutilizables de front-crud, que aún no están en main. Aquí el
// equipo nuevo se crea con el caso de uso (lo que hará ese formulario) y el
// cliente es el de María, porque en el paso 3 ella, con su cuenta del portal,
// tiene que ver la orden.

import { describe, expect, it } from "vitest";

import { FORMULARIO_CALIFICAR, FORMULARIO_NUEVA_ORDEN, FORMULARIO_RECHAZAR } from "../../../../domain/rules/formularios.js";
import { validarFormulario, valoresIniciales } from "../../../../domain/rules/validar.js";
import { CODIGOS_ERROR } from "../../../../domain/entidades/errores.js";
import { DATOS_DEL_TALLER } from "../../../../composicion/configuracion.js";
import { TarjetaMiOrden } from "../../mis-ordenes/PaginaMisOrdenes.jsx";
import { VistaCotizacion } from "../../mis-ordenes/PaginaCotizacion.jsx";
import { VistaSeguimiento } from "../../mis-ordenes/PaginaSeguimiento.jsx";
import { modoDeCalificacion } from "../../mis-ordenes/PaginaCalificar.jsx";
import { DESTINOS_DE_ERROR, clasificarError } from "../compartido/errores.js";
import BarraDeAcciones from "../detalle/BarraDeAcciones.jsx";
import { ENVIOS, montoComoTexto } from "../modales/envios.js";
import { opcionDeCliente } from "../nueva/PaginaNuevaOrden.jsx";
import { VistaPanelTecnico } from "../tecnico/PaginaPanelTecnico.jsx";
import VistaTicket from "../ticket/VistaTicket.jsx";
import { accionesDibujadas, capturar, crearEntorno, entrar, renderizar, textoDe } from "./ayudas.jsx";

const HOY = "2026-12-09";

/** Paso 1 (ana): equipo nuevo de María y la orden desde F1, asignada a luis. */
async function registrarOrden(entorno, { falla, serie }) {
  const { casosDeUso } = entorno;
  await entrar(entorno, "ana");
  const [maria] = (await casosDeUso.clientes.listarClientes({ q: "María López" })).items;
  expect(opcionDeCliente(maria)).toMatchObject({ valor: maria.id, etiqueta: maria.nombreCompleto });
  // Lo que hará el formulario reutilizable de equipo de front-crud (pendiente):
  const equipo = await casosDeUso.equipos.crearEquipo({
    cliente: maria.id,
    tipo: "celular",
    marca: "Motorola",
    modelo: "Moto G54",
    numeroSerie: serie,
    color: "Azul",
  });
  const luis = (await casosDeUso.usuarios.listarTecnicos()).items.find((tecnico) => tecnico.nombre.startsWith("Luis"));
  const [cargador] = await casosDeUso.catalogo.listarAccesorios();
  const valores = {
    ...valoresIniciales(FORMULARIO_NUEVA_ORDEN),
    equipo: String(equipo.id),
    fallaReportada: falla,
    categoriaFalla: "carga",
    accesorios: [cargador.id],
    otrosAccesorios: "Funda morada",
    fechaEntregaEstimada: "2026-12-12",
    tecnico: String(luis.id),
  };
  const { valido, datos, errores } = validarFormulario(FORMULARIO_NUEVA_ORDEN, valores, { hoy: HOY });
  expect(errores).toEqual({});
  expect(valido).toBe(true);
  return casosDeUso.ordenes.crearOrden(datos);
}

/** Paso 2 (luis): iniciar diagnóstico y cotizar con un servicio del catálogo. */
async function diagnosticarYCotizar(entorno, folio) {
  const { casosDeUso } = entorno;
  await entrar(entorno, "luis");
  let orden = await casosDeUso.ordenes.obtenerOrden(folio);
  expect(accionesDibujadas(renderizar(<BarraDeAcciones folio={folio} accionesPermitidas={orden.accionesPermitidas} />))).toContain(
    "iniciarDiagnostico",
  );
  await ENVIOS.iniciarDiagnostico.ejecutar(casosDeUso, folio, { comentario: "Empiezo revisión de puerto de carga." });
  orden = await casosDeUso.ordenes.obtenerOrden(folio);
  expect(orden.estado).toBe("diagnostico");
  const [servicio] = (await casosDeUso.catalogo.listarServicios({ tipoEquipo: "celular", activo: true, q: "carga" })).items;
  const { datos } = validarFormulario(
    ENVIOS.cotizar.formulario,
    {
      ...ENVIOS.cotizar.iniciales(orden),
      diagnosticoTecnico: "Puerto de carga dañado por humedad. Requiere cambio.",
      servicio: String(servicio.id),
      costoRefaccion: montoComoTexto(servicio.precioRefaccion),
      costoManoObra: montoComoTexto(servicio.precioManoObra),
      cargoDiagnostico: "150.00",
    },
    { hoy: HOY },
  );
  await ENVIOS.cotizar.ejecutar(casosDeUso, folio, datos);
  orden = await casosDeUso.ordenes.obtenerOrden(folio);
  expect(orden.estado).toBe("revision");
  expect(orden.cotizacion.servicio.id).toBe(servicio.id);
  return orden;
}

describe("guion de la sección 12 con datos simulados", () => {
  it("pasos 1 a 6: de la recepción a la calificación de 5 estrellas", async () => {
    const entorno = crearEntorno();
    const { casosDeUso } = entorno;

    // 1. ana registra la orden e imprime el ticket (sin sección «Entrega»).
    const creada = await registrarOrden(entorno, { falla: "No carga y se calienta al conectarlo.", serie: "ZY54-GUION-1" });
    const folio = creada.folio;
    let ticket = textoDe(renderizar(<VistaTicket orden={creada} />));
    expect(ticket).toContain(`#${folio}`);
    expect(DATOS_DEL_TALLER.direccion).toBeTruthy();
    expect(ticket).toContain(DATOS_DEL_TALLER.nombre);
    expect(ticket).toContain(DATOS_DEL_TALLER.direccion);
    expect(ticket).toContain("ZY54-GUION-1");
    expect(ticket).toContain("Funda morada");
    expect(ticket).toContain("No carga y se calienta al conectarlo.");
    expect(ticket).toContain("12 de diciembre de 2026");
    expect(ticket).toContain("garantía de 30 días");
    expect(ticket).toContain("Firma del cliente");
    expect(ticket).not.toContain("Método de pago");

    // 2. luis inicia el diagnóstico y cotiza con un servicio del catálogo.
    await diagnosticarYCotizar(entorno, folio);
    const panel = textoDe(renderizar(<VistaPanelTecnico ordenes={(await casosDeUso.ordenes.listarOrdenes({ porPagina: 100 })).items} hoy={HOY} />));
    expect(panel).toContain("Esperando al cliente");
    expect(panel).toContain(`#${folio}`);

    // 3. maria ve el aviso, revisa la cotización y la aprueba.
    await entrar(entorno, "maria");
    const mias = (await casosDeUso.ordenes.listarOrdenes({ porPagina: 100 })).items;
    const tarjeta = textoDe(renderizar(<TarjetaMiOrden orden={mias.find((orden) => orden.folio === folio)} />));
    expect(tarjeta).toContain("Tienes una cotización por revisar");
    let orden = await casosDeUso.ordenes.obtenerOrden(folio);
    const cotizacion = textoDe(renderizar(<VistaCotizacion orden={orden} />));
    expect(cotizacion).toContain("Aprobar reparación");
    expect(cotizacion).toContain("Rechazar");
    expect(cotizacion).toContain("se cobra el cargo por diagnóstico de $150.00");
    await casosDeUso.ordenes.aprobarCotizacion(folio);
    orden = await casosDeUso.ordenes.obtenerOrden(folio);
    expect(orden.estado).toBe("arreglando");
    expect(textoDe(renderizar(<VistaCotizacion orden={orden} />))).not.toContain("Aprobar reparación");

    // 4. luis termina la reparación (costo final precargado con el total).
    await entrar(entorno, "luis");
    orden = await casosDeUso.ordenes.obtenerOrden(folio);
    const terminar = validarFormulario(
      ENVIOS.terminar.formulario,
      { ...ENVIOS.terminar.iniciales(orden), notasReparacion: "Se cambió el puerto de carga y se probó con 2 cargadores." },
      { hoy: HOY },
    );
    await ENVIOS.terminar.ejecutar(casosDeUso, folio, terminar.datos);

    // 5. ana registra la entrega y el cobro; el ticket muestra «Entrega».
    await entrar(entorno, "ana");
    orden = await casosDeUso.ordenes.obtenerOrden(folio);
    expect(orden.estado).toBe("terminado");
    await ENVIOS.entregar.ejecutar(casosDeUso, folio, { metodoPago: "efectivo" });
    orden = await casosDeUso.ordenes.obtenerOrden(folio);
    ticket = textoDe(renderizar(<VistaTicket orden={orden} />));
    expect(ticket).toContain("Entrega");
    expect(ticket).toContain("Método de pago Efectivo");
    expect(ticket).toContain(`Monto $${orden.costoFinal.toLocaleString("en-US", { minimumFractionDigits: 2 })}`);

    // 6. maria califica con 5 estrellas; después se ve en solo lectura.
    await entrar(entorno, "maria");
    orden = await casosDeUso.ordenes.obtenerOrden(folio);
    expect(modoDeCalificacion(orden)).toBe("calificar");
    const calificar = validarFormulario(FORMULARIO_CALIFICAR, { puntuacion: 5, comentario: "Muy rápidos y amables." });
    expect(calificar.datos).toEqual({ puntuacion: 5, comentario: "Muy rápidos y amables." });
    await casosDeUso.ordenes.calificarOrden(folio, calificar.datos);
    orden = await casosDeUso.ordenes.obtenerOrden(folio);
    expect(modoDeCalificacion(orden)).toBe("leer");
    // Calificar otra vez: 409, se muestra el mensaje y se recarga.
    const error = await capturar(casosDeUso.ordenes.calificarOrden(folio, calificar.datos));
    expect(error.codigo).toBe(CODIGOS_ERROR.CONFLICTO);
    expect(clasificarError(error)).toBe(DESTINOS_DE_ERROR.recargar);

    const htmlSeguimiento = renderizar(
      <VistaSeguimiento orden={orden} historial={(await casosDeUso.ordenes.listarHistorial(folio)).items} />,
    );
    const seguimiento = textoDe(htmlSeguimiento);
    expect(seguimiento).toContain("Te entregamos tu equipo");
    expect(seguimiento).toContain("paso 6 de 6, completado");
    expect(htmlSeguimiento).toContain('aria-label="Calificación: 5 de 5 estrellas"');
    expect(seguimiento).not.toContain("Revisar cotización");
  });

  it("paso 7: maria rechaza y ana registra la devolución con el cobro del diagnóstico", async () => {
    const entorno = crearEntorno();
    const { casosDeUso } = entorno;
    const { folio } = await registrarOrden(entorno, { falla: "La pantalla parpadea y se apaga sola.", serie: "ZY54-GUION-7" });
    await diagnosticarYCotizar(entorno, folio);

    await entrar(entorno, "maria");
    const rechazo = validarFormulario(FORMULARIO_RECHAZAR, { comentario: "Me parece caro, prefiero no repararlo." });
    await casosDeUso.ordenes.rechazarCotizacion(folio, rechazo.datos);
    const orden = await casosDeUso.ordenes.obtenerOrden(folio);
    const historial = (await casosDeUso.ordenes.listarHistorial(folio)).items;
    const seguimiento = textoDe(renderizar(<VistaSeguimiento orden={orden} historial={historial} />));
    // Barra del camino de rechazo: Recibido → Diagnóstico → Rechazado → Devuelto.
    expect(seguimiento).toContain("Rechazado En este paso , paso 3 de 4, en curso");
    expect(seguimiento).toContain("Devuelto , paso 4 de 4, pendiente");
    expect(seguimiento).not.toContain("de 6");
    expect(seguimiento).toContain("Rechazaste la reparación.");

    await entrar(entorno, "ana");
    const rechazada = await casosDeUso.ordenes.obtenerOrden(folio);
    expect(rechazada.accionesPermitidas).toContain("devolver");
    await ENVIOS.devolver.ejecutar(casosDeUso, folio, { metodoPago: "efectivo" });
    const devuelta = await casosDeUso.ordenes.obtenerOrden(folio);
    expect(devuelta.estado).toBe("devuelto");
    const ticket = textoDe(renderizar(<VistaTicket orden={devuelta} />));
    expect(ticket).toContain("Entrega");
    expect(ticket).toContain("Monto $150.00");
  });
});

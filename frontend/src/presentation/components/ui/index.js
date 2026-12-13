// Punto de entrada de los componentes compartidos. Dueño: front-diseno-ui.
// Fichas: docs/frontend/componentes/README.md
//
//   import { Boton, CampoTexto, BadgeEstado } from "../../components/ui";

// Base
export { default as Icono } from "./Icono.jsx";
export { default as Boton, clasesBoton } from "./Boton.jsx";
export { default as CampoTexto } from "./CampoTexto.jsx";
export { default as AreaTexto } from "./AreaTexto.jsx";
export { default as Selector } from "./Selector.jsx";
export { Casilla, Interruptor, GrupoCasillas } from "./Casilla.jsx";
export { default as GrupoOpciones } from "./GrupoOpciones.jsx";
export { default as EnvolturaCampo, CLASES_CONTROL, MensajeError, TextoAyuda, MarcaObligatorio } from "./EnvolturaCampo.jsx";
export { Formulario, NotaObligatorios, AccionesFormulario, FilaCampos } from "./Formulario.jsx";
export { Tarjeta, TarjetaIndicador } from "./Tarjeta.jsx";
export { default as Insignia, InsigniaPredefinida, InsigniaActivo, InsigniaRol, INSIGNIAS, clasesInsignia } from "./Insignia.jsx";
export { default as Aviso } from "./Aviso.jsx";
export { default as Modal } from "./Modal.jsx";
export { default as ConfirmarAccion } from "./ConfirmarAccion.jsx";
export { ProveedorNotificaciones, useNotificaciones } from "./Notificaciones.jsx";
export { default as Tabla } from "./Tabla.jsx";
export { default as Paginacion } from "./Paginacion.jsx";
export { default as BotonFlotante } from "./BotonFlotante.jsx";
export { default as BarraBusqueda } from "./BarraBusqueda.jsx";
export { IndicadorCarga, Esqueleto, EsqueletoLineas, Puntos } from "./Cargando.jsx";
export { EstadoVacio, EstadoError } from "./EstadoVacio.jsx";
export { default as Pestanas } from "./Pestanas.jsx";
export { FiltroChip, GrupoChips } from "./FiltroChip.jsx";
export { default as Marca } from "./Marca.jsx";
export { ElementoMenu, GrupoMenu, PanelLateral, clasesElementoMenu } from "./Menu.jsx";
export { leerColoresDeGraficas, prefiereMovimientoReducido, ESTADOS_ORDEN } from "./coloresGraficas.js";
export { ICONOS_TIPO_EQUIPO, ICONOS_ROL, ICONOS_ACCION_AUDITORIA, ICONOS_INDICADOR, iconoDe } from "./iconos.js";
export { clases } from "./clases.js";

// Taller (sección 9)
export { default as BadgeEstado } from "./taller/BadgeEstado.jsx";
export { default as CampoArchivo } from "./taller/CampoArchivo.jsx";
export { default as Estrellas } from "./taller/Estrellas.jsx";
export { default as LineaDeTiempo } from "./taller/LineaDeTiempo.jsx";
export { default as BarraDeSeguimiento, pasosDeSeguimiento } from "./taller/BarraDeSeguimiento.jsx";
export { default as Kanban } from "./taller/Kanban.jsx";
export { default as SelectorConBusqueda } from "./taller/SelectorConBusqueda.jsx";
export { HojaTicket, EncabezadoTicket, DatosTallerTicket, SeccionTicket, DatosTicket, FirmaTicket } from "./taller/Ticket.jsx";
export { ESTILOS_ESTADO_ORDEN, estiloEstadoOrden } from "./taller/estadosOrden.js";

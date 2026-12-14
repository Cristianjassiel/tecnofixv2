import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useCasosDeUso } from "../../../composicion/ProveedorDeCasosDeUso.jsx";
import { puede } from "../../../domain/auth/permisos.js";
import { ROLES, TIPOS_EQUIPO } from "../../../domain/entidades/opciones.js";
import {
  FORMULARIO_CLIENTE,
  FORMULARIO_EQUIPO,
  FORMULARIO_SERVICIO,
  FORMULARIO_USUARIO,
} from "../../../domain/rules/formularios.js";
import { esAplicable, validarFormulario, valoresIniciales } from "../../../domain/rules/validar.js";
import {
  Aviso,
  Boton,
  CampoTexto,
  Casilla,
  ConfirmarAccion,
  EstadoVacio,
  Formulario,
  InsigniaActivo,
  InsigniaRol,
  Interruptor,
  Modal,
  Paginacion,
  Selector,
  SelectorConBusqueda,
  Tabla,
} from "../../components/ui/index.js";
import {
  ETIQUETAS_ESPECIALIDAD,
  ETIQUETAS_ROL,
  ETIQUETAS_TIPO_EQUIPO,
  SIN_DATO,
  etiquetaActivo,
  etiquetaEspecialidad,
  etiquetaRol,
  etiquetaSiNo,
  etiquetaTipoEquipo,
  formatearDinero,
  formatearFechaCorta,
  formatearTelefono,
} from "../../../utils/formatos.js";
import { mensajeError } from "./errores.js";
import { EnlaceCliente, RelacionadosDeCliente, RelacionadosDeEquipo } from "./SeccionesDetalle.jsx";

const POR_PAGINA = 20;
const CLIENTES_POR_BUSQUEDA = 10;
const ETIQUETAS_POR_VALOR = { ...ETIQUETAS_ROL, ...ETIQUETAS_TIPO_EQUIPO, ...ETIQUETAS_ESPECIALIDAD };

const totalDeServicio = (f) => formatearDinero(Number(f.precioRefaccion) + Number(f.precioManoObra));

// columnas: tabla de la sección 7; celda(fila, sesion).
// detalle: lo que muestra «Ver»; celda(registro, { sesion, cliente }). Sin celda
// se muestra el texto tal cual, así que todo objeto, clave, fecha, importe o
// booleano necesita la suya.
const RECURSOS = {
  clientes: {
    titulo: "Clientes", singular: "cliente", permiso: "clientes", formulario: FORMULARIO_CLIENTE,
    caso: "clientes", listar: "listarClientes", obtener: "obtenerCliente", crear: "crearCliente", editar: "editarCliente", eliminar: "eliminarCliente",
    columnas: [
      { clave: "nombreCompleto", titulo: "Nombre", movil: true, ordenable: true },
      { clave: "telefono", titulo: "Teléfono", movil: true, celda: (f) => formatearTelefono(f.telefono) },
      { clave: "correo", titulo: "Correo", celda: (f) => f.correo || SIN_DATO },
      { clave: "numeroEquipos", titulo: "Equipos" },
      { clave: "fechaRegistro", titulo: "Registrado", ordenable: true, celda: (f) => formatearFechaCorta(f.fechaRegistro) },
      { clave: "tieneCuenta", titulo: "Acceso al portal", celda: (f) => etiquetaSiNo(f.tieneCuenta) },
    ],
    detalle: [
      { clave: "nombreCompleto", titulo: "Nombre completo" },
      { clave: "telefono", titulo: "Teléfono", celda: (f) => formatearTelefono(f.telefono) },
      { clave: "correo", titulo: "Correo electrónico" },
      { clave: "direccion", titulo: "Dirección" },
      { clave: "fechaRegistro", titulo: "Registrado", celda: (f) => formatearFechaCorta(f.fechaRegistro) },
      { clave: "tieneCuenta", titulo: "Acceso al portal", celda: (f) => etiquetaSiNo(f.tieneCuenta) },
    ],
    busqueda: "nombre, teléfono o correo",
  },
  equipos: {
    titulo: "Equipos", singular: "equipo", permiso: "equipos", formulario: FORMULARIO_EQUIPO,
    caso: "equipos", listar: "listarEquipos", obtener: "obtenerEquipo", crear: "crearEquipo", editar: "editarEquipo", eliminar: "eliminarEquipo",
    columnas: [
      { clave: "marca", titulo: "Equipo", movil: true, ordenable: true, celda: (f) => `${etiquetaTipoEquipo(f.tipo)} ${f.marca} ${f.modelo}` },
      { clave: "numeroSerie", titulo: "Número de serie", movil: true },
      { clave: "cliente", titulo: "Cliente", movil: true, celda: (f, sesion) => <EnlaceCliente cliente={f.cliente} sesion={sesion} /> },
      { clave: "numeroOrdenes", titulo: "Órdenes" },
    ],
    detalle: [
      { clave: "cliente", titulo: "Cliente", celda: (f, { sesion }) => <EnlaceCliente cliente={f.cliente} sesion={sesion} /> },
      { clave: "tipo", titulo: "Tipo de equipo", celda: (f) => etiquetaTipoEquipo(f.tipo) },
      { clave: "marca", titulo: "Marca" },
      { clave: "modelo", titulo: "Modelo" },
      { clave: "numeroSerie", titulo: "Número de serie o IMEI" },
      { clave: "color", titulo: "Color" },
    ],
    busqueda: "marca, modelo o número de serie",
  },
  servicios: {
    titulo: "Catálogo de servicios", singular: "servicio", permiso: "catalogo", formulario: FORMULARIO_SERVICIO,
    caso: "catalogo", listar: "listarServicios", obtener: "obtenerServicio", crear: "crearServicio", editar: "editarServicio", activar: "activarServicio", desactivar: "desactivarServicio",
    columnas: [
      { clave: "nombre", titulo: "Servicio", movil: true, ordenable: true },
      { clave: "tipoEquipo", titulo: "Tipo de equipo", movil: true, ordenable: true, celda: (f) => etiquetaTipoEquipo(f.tipoEquipo) },
      { clave: "precioRefaccion", titulo: "Refacción", alinear: "fin", ordenable: true, celda: (f) => formatearDinero(f.precioRefaccion) },
      { clave: "precioManoObra", titulo: "Mano de obra", alinear: "fin", ordenable: true, celda: (f) => formatearDinero(f.precioManoObra) },
      { clave: "total", titulo: "Total", movil: true, alinear: "fin", celda: totalDeServicio },
      { clave: "activo", titulo: "Estado", movil: true, celda: (f) => <InsigniaActivo activo={f.activo} /> },
    ],
    detalle: [
      { clave: "nombre", titulo: "Nombre del servicio" },
      { clave: "tipoEquipo", titulo: "Tipo de equipo", celda: (f) => etiquetaTipoEquipo(f.tipoEquipo) },
      { clave: "precioRefaccion", titulo: "Precio de refacción", celda: (f) => formatearDinero(f.precioRefaccion) },
      { clave: "precioManoObra", titulo: "Precio de mano de obra", celda: (f) => formatearDinero(f.precioManoObra) },
      { clave: "total", titulo: "Total", celda: totalDeServicio },
      { clave: "activo", titulo: "Estado", celda: (f) => etiquetaActivo(f.activo) },
    ],
    busqueda: "nombre del servicio",
  },
  usuarios: {
    titulo: "Usuarios", singular: "usuario", permiso: "usuarios", formulario: FORMULARIO_USUARIO,
    caso: "usuarios", listar: "listarUsuarios", obtener: "obtenerUsuario", crear: "crearUsuario", editar: "editarUsuario", activar: "activarUsuario", desactivar: "desactivarUsuario",
    columnas: [
      { clave: "nombre", titulo: "Nombre", movil: true, ordenable: true, celda: (f) => `${f.nombre} ${f.apellidos}` },
      { clave: "usuario", titulo: "Usuario", ordenable: true },
      { clave: "correo", titulo: "Correo" },
      { clave: "rol", titulo: "Rol", movil: true, ordenable: true, celda: (f) => <InsigniaRol rol={f.rol} /> },
      { clave: "activo", titulo: "Estado", movil: true, celda: (f) => <InsigniaActivo activo={f.activo} /> },
    ],
    detalle: [
      { clave: "nombre", titulo: "Nombre(s)" },
      { clave: "apellidos", titulo: "Apellidos" },
      { clave: "usuario", titulo: "Nombre de usuario" },
      { clave: "correo", titulo: "Correo electrónico" },
      { clave: "telefono", titulo: "Teléfono", celda: (f) => formatearTelefono(f.telefono) },
      { clave: "rol", titulo: "Rol", celda: (f) => etiquetaRol(f.rol) },
      { clave: "especialidad", titulo: "Especialidad", visibleSi: (f) => f.rol === "tecnico", celda: (f) => etiquetaEspecialidad(f.especialidad) },
      // La API manda solo el id del cliente ligado; el nombre se pide aparte.
      { clave: "cliente", titulo: "Cliente ligado", visibleSi: (f) => f.rol === "cliente", celda: (f, { cliente }) => cliente?.etiqueta ?? SIN_DATO },
      { clave: "activo", titulo: "Estado", celda: (f) => etiquetaActivo(f.activo) },
    ],
    busqueda: "nombre, usuario o correo",
  },
};

/**
 * Formulario presentacional reusable por Flujo de Órdenes para recepción.
 *
 * El cliente se elige de dos formas: con «buscarClientes» es un selector con
 * búsqueda en el servidor (C5 y C10), que muestra «clienteElegido» y avisa con
 * «alElegirCliente(opción | null)»; sin ella es una lista con «clientes», como en
 * F1, donde el cliente ya va fijo.
 */
export function FormularioRecursoCrud({ recurso, valores = {}, alCambiar, errores = {}, clientes = [], modo = "crear", buscarClientes, clienteElegido = null, alElegirCliente }) {
  const config = RECURSOS[recurso];
  if (!config) return null;
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{config.formulario.campos.filter((def) => esAplicable(def, valores, { modo })).map((def) => {
    const campo = def.campo;
    const value = valores[campo] ?? "";
    const onChange = (evento) => alCambiar?.(campo, def.control === "casilla" ? evento.target.checked : evento.target.value);
    const props = { etiqueta: def.etiqueta, obligatorio: Boolean(def.obligatorio || def.obligatorioSi?.(valores)), ayuda: def.ayuda, error: errores[campo] };
    if (def.control === "area") return <div key={campo} className="flex flex-col gap-1"><label className="text-sm font-medium" htmlFor={`crud-${recurso}-${campo}`}>{def.etiqueta}</label><textarea id={`crud-${recurso}-${campo}`} value={value} onChange={onChange} maxLength={def.maximo} aria-invalid={errores[campo] ? "true" : undefined} className="min-h-24 rounded-md border border-borde bg-superficie px-3 py-2" />{errores[campo] && <p className="text-sm text-peligro">{errores[campo]}</p>}</div>;
    if (def.conBusqueda && buscarClientes) return <SelectorConBusqueda key={campo} {...props} valor={clienteElegido} alCambiar={alElegirCliente} buscar={buscarClientes} placeholder={def.placeholder} />;
    if (def.control === "selector" || def.control === "opciones") {
      const opcionesRaw = campo === "cliente"
        ? clientes.map((c) => ({ valor: String(c.id), etiqueta: `${c.nombreCompleto} · ${c.telefono ?? ""}` }))
        : (def.opciones ?? []);
      const opcionesConEtiqueta = opcionesRaw.map((o) => {
        if (typeof o === "string") return { valor: o, etiqueta: ETIQUETAS_POR_VALOR[o] ?? o };
        return { valor: String(o.valor), etiqueta: o.etiqueta };
      });
      return <Selector key={campo} {...props} opciones={opcionesConEtiqueta} textoVacio="Selecciona una opción" value={value == null ? "" : String(value)} onChange={onChange} />;
    }
    if (def.control === "casilla") {
      const ControlCasilla = def.interruptor ? Interruptor : Casilla;
      return <ControlCasilla key={campo} etiqueta={def.etiqueta} ayuda={def.ayuda} error={errores[campo]} checked={Boolean(value)} onChange={onChange} />;
    }
    const tipo = def.control === "correo" ? "email" : def.control === "contrasena" ? "password" : def.control === "numero" ? "number" : "text";
    return <CampoTexto key={campo} {...props} tipo={tipo} value={value} onChange={onChange} minLength={def.minimo} maxLength={def.maximo} min={def.minimo} max={def.maximo} step={def.decimales ? "0.01" : undefined} autoComplete={def.autocomplete} placeholder={def.placeholder} prefijo={def.prefijo} inputMode={def.inputMode} />;
  })}</div>;
}

export function FormularioClienteCrud(props) { return <FormularioRecursoCrud {...props} recurso="clientes" />; }
export function FormularioEquipoCrud(props) { return <FormularioRecursoCrud {...props} recurso="equipos" />; }

/** Un 409 exige volver a pedir el recurso (documento del proyecto, sección 9). */
function esConflicto(error) {
  return error?.codigo === "CONFLICTO" || error?.estadoHttp === 409;
}

/** «equipo» → «Equipo», para abrir una frase con el nombre del recurso. */
function singularConMayuscula(config) {
  return `${config.singular[0].toUpperCase()}${config.singular.slice(1)}`;
}

/** Valores del formulario de edición a partir del registro que manda la API. */
function valoresDeRegistro(config, registro) {
  return { ...valoresIniciales(config.formulario, { modo: "editar" }), ...registro, cliente: registro.cliente?.id ?? registro.cliente ?? "" };
}

/** Cliente de la API → opción del selector con búsqueda. */
function opcionDeCliente(cliente) {
  return { valor: cliente.id, etiqueta: cliente.nombreCompleto, detalle: cliente.telefono ? formatearTelefono(cliente.telefono) : undefined };
}

/** Convierte el estado de lista a los filtros que consumen los casos de uso. */
export function crearFiltrosCrud({ recurso, pagina = 1, porPagina = POR_PAGINA, busqueda = "", orden, tipo = "", activo = "", cliente = "", rol = "" }) {
  const filtros = { pagina, porPagina };
  if (busqueda.trim()) filtros.q = busqueda.trim();
  if (orden) filtros.orden = `${orden.direccion === "desc" ? "-" : ""}${orden.campo}`;
  if (recurso === "equipos") {
    if (tipo) filtros.tipo = tipo;
    if (cliente) filtros.cliente = Number(cliente);
  }
  if (recurso === "servicios") {
    if (tipo) filtros.tipoEquipo = tipo;
    if (activo !== "") filtros.activo = activo === "true";
  }
  if (recurso === "usuarios") {
    if (rol) filtros.rol = rol;
    if (activo !== "") filtros.activo = activo === "true";
  }
  return filtros;
}

/** Usuario y contraseña son exclusivos del alta; nunca viajan en una edición. */
export function prepararDatosCrud(recurso, datos, modo) {
  const resultado = { ...datos };
  if (recurso === "usuarios" && modo === "editar") {
    delete resultado.usuario;
    delete resultado.contrasena;
  }
  return resultado;
}

/** Extrae los errores 400 del contrato para asignarlos a los controles del formulario. */
export function erroresPorCampoCrud(error) {
  return error?.errores && typeof error.errores === "object" ? error.errores : {};
}

/** Acciones por fila aisladas para aplicar y verificar permisos de cada recurso. */
export function AccionesFilaCrud({ recurso, sesion, fila, alVer, alEditar, alEliminar, alCambiarEstado }) {
  const config = RECURSOS[recurso];
  if (!config) return null;
  const puedeEditar = puede(sesion?.permisos, `${config.permiso}:editar`);
  const esCatalogoOUsuario = recurso === "servicios" || recurso === "usuarios";
  return <>
    {puede(sesion?.permisos, `${config.permiso}:ver`) && <Boton tamano="sm" variante="fantasma" anchoAutomatico onClick={alVer}>Ver</Boton>}
    {puedeEditar && <Boton tamano="sm" variante="fantasma" anchoAutomatico onClick={alEditar}>Editar</Boton>}
    {(recurso === "clientes" || recurso === "equipos") && puede(sesion?.permisos, `${config.permiso}:eliminar`) && <Boton tamano="sm" variante="fantasma" anchoAutomatico onClick={alEliminar}>Eliminar</Boton>}
    {esCatalogoOUsuario && puedeEditar && !(recurso === "usuarios" && fila.id === sesion?.usuario?.id && fila.activo) &&
      <Boton tamano="sm" variante="fantasma" anchoAutomatico onClick={alCambiarEstado}>{fila.activo ? "Desactivar" : "Activar"}</Boton>}
  </>;
}

/** Una pantalla CRUD aislada. Navegación le pasa el recurso y el callback de ruta. */
export function PaginaCrud({ recurso, sesion, navegar, vista = "lista", accion, id }) {
  const casos = useCasosDeUso();
  const config = RECURSOS[recurso];
  const [filas, setFilas] = useState([]);
  const [pagina, setPagina] = useState(1);
  const [total, setTotal] = useState(0);
  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("");
  const [filtroActivo, setFiltroActivo] = useState("");
  const [filtroCliente, setFiltroCliente] = useState("");
  const [filtroRol, setFiltroRol] = useState("");
  const [orden, setOrden] = useState(null);
  const [registro, setRegistro] = useState(null);
  const [modal, setModal] = useState(null);
  const [confirmar, setConfirmar] = useState(null);
  const [valores, setValores] = useState({});
  const [errores, setErrores] = useState({});
  // «error» es de la página (listado o apertura de un registro) y cargar() lo
  // limpia. «errorOperacion» es del diálogo abierto: se ve dentro de él y
  // volver a pedir el listado no lo borra.
  const [error, setError] = useState("");
  const [errorOperacion, setErrorOperacion] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [clientes, setClientes] = useState([]); // Opciones del filtro de equipos.
  const [clienteElegido, setClienteElegido] = useState(null);
  const rutaAbierta = useRef("");

  const permisoVer = config ? `${config.permiso}:ver` : "";
  const permitido = Boolean(config && puede(sesion?.permisos, permisoVer));
  const api = config ? casos[config.caso] : null;
  const cargar = useCallback(async () => {
    if (!config || !api || !permitido) return;
    setCargando(true);
    setError("");
    try {
      const filtros = crearFiltrosCrud({ recurso, pagina, busqueda, orden, tipo: filtroTipo, activo: filtroActivo, cliente: filtroCliente, rol: filtroRol });
      const respuesta = await api[config.listar](filtros);
      setFilas(respuesta?.items ?? []);
      setTotal(respuesta?.total ?? 0);
    } catch (e) {
      setFilas([]);
      setTotal(0);
      setError(mensajeError(e));
    } finally {
      setCargando(false);
    }
  }, [config, api, permitido, pagina, busqueda, orden, recurso, filtroTipo, filtroCliente, filtroActivo, filtroRol]);

  useEffect(() => { cargar(); }, [cargar]);

  useEffect(() => {
    let vigente = true;
    if (!permitido || recurso !== "equipos") return undefined;
    casos.clientes.listarClientes({ pagina: 1, porPagina: 100, orden: "nombreCompleto" })
      .then((respuesta) => { if (vigente) setClientes(respuesta?.items ?? []); })
      .catch(() => { if (vigente) setClientes([]); });
    return () => { vigente = false; };
  }, [casos, permitido, recurso]);

  const buscarClientes = useCallback(async (texto) => {
    const respuesta = await casos.clientes.listarClientes({ q: texto || undefined, porPagina: CLIENTES_POR_BUSQUEDA });
    return respuesta.items.map(opcionDeCliente);
  }, [casos]);

  const columnas = useMemo(
    () => (config?.columnas ?? []).map((columna) => (columna.celda ? { ...columna, celda: (fila) => columna.celda(fila, sesion) } : columna)),
    [config, sesion],
  );

  function cambiarFiltro(setter, valor) {
    setter(valor);
    setPagina(1);
  }

  function abrirCrear() {
    setErrores({}); setError(""); setErrorOperacion(""); setRegistro(null);
    setValores(valoresIniciales(config.formulario));
    setClienteElegido(null);
    setModal("crear");
  }

  /** Opción del cliente de un registro. El equipo trae su nombre; el usuario, solo el id. */
  async function clienteDeRegistro({ cliente }) {
    if (!cliente) return null;
    if (typeof cliente === "object") return opcionDeCliente(cliente);
    try {
      return opcionDeCliente(await casos.clientes.obtenerCliente(cliente));
    } catch {
      // Sin el nombre se conserva el id, para no desligar al cliente al guardar.
      return { valor: cliente, etiqueta: `Cliente número ${cliente}` };
    }
  }

  async function pedirRegistro(idRegistro) {
    const completo = await api[config.obtener](idRegistro);
    return { completo, cliente: await clienteDeRegistro(completo) };
  }

  function elegirCliente(opcion) {
    setClienteElegido(opcion);
    setValores((prev) => ({ ...prev, cliente: opcion?.valor ?? "" }));
  }

  async function abrirEditar(fila) {
    setErrores({}); setError(""); setErrorOperacion("");
    try {
      const { completo, cliente } = await pedirRegistro(fila.id);
      setRegistro(completo);
      setClienteElegido(cliente);
      setValores(valoresDeRegistro(config, completo));
      setModal("editar");
    } catch (e) { setError(mensajeError(e)); }
  }

  async function abrirDetalle(fila) {
    setError("");
    try {
      const { completo, cliente } = await pedirRegistro(fila.id);
      setRegistro(completo);
      setClienteElegido(cliente);
      setModal("detalle");
    } catch (e) { setError(mensajeError(e)); }
  }

  function abrirConfirmacion(fila) {
    setErrorOperacion("");
    setConfirmar(fila);
  }

  /** El formulario pasa a mostrar lo guardado en el servidor, no lo que se escribió. */
  async function volverAPedirRegistro() {
    try {
      const { completo: actual, cliente } = await pedirRegistro(registro.id);
      setRegistro(actual);
      setClienteElegido(cliente);
      setValores(valoresDeRegistro(config, actual));
      setErrores({});
    } catch {
      // El mensaje del conflicto ya está a la vista; se conserva el formulario.
    }
  }

  /** Muestra el error en el diálogo abierto y, si es un 409, vuelve a pedir el recurso. */
  async function atenderErrorDeOperacion(e, { editando = false } = {}) {
    setErrorOperacion(mensajeError(e));
    if (esConflicto(e)) await Promise.all([cargar(), editando ? volverAPedirRegistro() : null]);
  }

  async function guardar(evento) {
    evento?.preventDefault?.();
    const editando = modal === "editar";
    const validacion = validarFormulario(config.formulario, valores, { modo: editando ? "editar" : "crear" });
    setErrores(validacion.errores);
    setErrorOperacion("");
    if (!validacion.valido) return;
    const datos = prepararDatosCrud(recurso, validacion.datos, modal);
    setGuardando(true); setMensaje("");
    try {
      if (editando) await api[config.editar](registro.id, datos);
      else await api[config.crear](datos);
      setModal(null);
      setMensaje(editando ? "Los cambios se guardaron." : `${singularConMayuscula(config)} creado correctamente.`);
      await cargar();
    } catch (e) {
      setErrores((actuales) => ({ ...actuales, ...erroresPorCampoCrud(e) }));
      await atenderErrorDeOperacion(e, { editando });
    } finally { setGuardando(false); }
  }

  async function cambiarEstado(fila) {
    setGuardando(true); setErrorOperacion(""); setMensaje("");
    try {
      const activar = !fila.activo;
      await api[activar ? config.activar : config.desactivar](fila.id);
      setConfirmar(null);
      setMensaje(`${singularConMayuscula(config)} ${activar ? "activado" : "desactivado"}.`);
      await cargar();
    } catch (e) { await atenderErrorDeOperacion(e); }
    finally { setGuardando(false); }
  }

  async function eliminar() {
    setGuardando(true); setErrorOperacion(""); setMensaje("");
    try {
      await api[config.eliminar](confirmar.id);
      setConfirmar(null);
      setMensaje(`${singularConMayuscula(config)} eliminado correctamente.`);
      await cargar();
    } catch (e) { await atenderErrorDeOperacion(e); }
    finally { setGuardando(false); }
  }

  // El aviso va arriba del formulario: si está desplazado, se lleva a la vista.
  // Con errores por campo no se mueve, porque el foco ya va al primer campo.
  useEffect(() => {
    if (!errorOperacion || !modal || Object.values(errores).some(Boolean)) return;
    document.getElementById("crud-form")?.scrollIntoView({ block: "start" });
  }, [errorOperacion]);

  const accionRuta = accion ?? (["crear", "editar", "detalle"].includes(vista) ? vista : null);
  useEffect(() => {
    if (!config || !permitido || !accionRuta) return;
    const clave = `${recurso}:${accionRuta}:${id ?? ""}`;
    if (rutaAbierta.current === clave) return;
    rutaAbierta.current = clave;

    const permisoAccion = accionRuta === "crear"
      ? `${config.permiso}:crear`
      : accionRuta === "editar"
        ? `${config.permiso}:editar`
        : `${config.permiso}:ver`;
    if (!puede(sesion?.permisos, permisoAccion)) {
      setModal(null);
      setError("Tu sesión no tiene permiso para abrir esta operación.");
      return;
    }
    if (accionRuta === "crear") {
      abrirCrear();
      return;
    }
    if (!id) {
      setError("Falta el identificador del registro solicitado.");
      return;
    }
    if (accionRuta === "editar") void abrirEditar({ id });
    else void abrirDetalle({ id });
  }, [config, permitido, recurso, accionRuta, id, sesion?.permisos]);

  if (!config) return <div className="mx-auto max-w-6xl p-4"><Aviso variante="peligro" titulo="Módulo no disponible">La pantalla solicitada no existe.</Aviso></div>;
  if (!permitido) return <div className="mx-auto max-w-6xl p-4"><Aviso variante="peligro" titulo="Acceso denegado">Tu sesión no incluye el permiso requerido para consultar este módulo.</Aviso></div>;

  const permisoCrear = `${config.permiso}:crear`;
  const permisoEditar = `${config.permiso}:editar`;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 p-4 md:p-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h1 className="text-2xl font-bold text-texto">{config.titulo}</h1><p className="mt-1 text-sm text-texto-secundario">Administra {config.titulo.toLocaleLowerCase("es-MX")} del taller.</p></div>
        {puede(sesion?.permisos, permisoCrear) && <Boton icono="add" onClick={abrirCrear}>Crear {config.singular}</Boton>}
      </header>

      {mensaje && <Aviso variante="exito" titulo="Listo"><span>{mensaje}</span><button className="ml-2 underline" onClick={() => setMensaje("")}>Cerrar</button></Aviso>}
      {error && <Aviso variante="peligro" titulo="No se pudo completar la operación">{error}</Aviso>}

      <section aria-label={`Filtros de ${config.titulo}`} className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <CampoTexto etiqueta="Buscar" tipo="search" value={busqueda} placeholder={`Buscar ${config.busqueda}`} onChange={(e) => cambiarFiltro(setBusqueda, e.target.value)} />
        {recurso === "equipos" && <>
          <Selector etiqueta="Tipo de equipo" textoVacio="Todos los tipos" opciones={TIPOS_EQUIPO} value={filtroTipo} onChange={(e) => cambiarFiltro(setFiltroTipo, e.target.value)} />
          <Selector etiqueta="Cliente" textoVacio="Todos los clientes" opciones={clientes.map((c) => ({ valor: String(c.id), etiqueta: c.nombreCompleto }))} value={filtroCliente} onChange={(e) => cambiarFiltro(setFiltroCliente, e.target.value)} />
        </>}
        {recurso === "servicios" && <>
          <Selector etiqueta="Tipo de equipo" textoVacio="Todos los tipos" opciones={TIPOS_EQUIPO} value={filtroTipo} onChange={(e) => cambiarFiltro(setFiltroTipo, e.target.value)} />
          <Selector etiqueta="Estado" textoVacio="Todos" opciones={[{ valor: "true", etiqueta: "Activos" }, { valor: "false", etiqueta: "Inactivos" }]} value={filtroActivo} onChange={(e) => cambiarFiltro(setFiltroActivo, e.target.value)} />
        </>}
        {recurso === "usuarios" && <>
          <Selector etiqueta="Rol" textoVacio="Todos los roles" opciones={ROLES} value={filtroRol} onChange={(e) => cambiarFiltro(setFiltroRol, e.target.value)} />
          <Selector etiqueta="Estado" textoVacio="Todos" opciones={[{ valor: "true", etiqueta: "Activos" }, { valor: "false", etiqueta: "Inactivos" }]} value={filtroActivo} onChange={(e) => cambiarFiltro(setFiltroActivo, e.target.value)} />
        </>}
      </section>

      <Tabla titulo={config.titulo} tituloVisible columnas={columnas} filas={filas} cargando={cargando} orden={orden} alOrdenar={(nuevo) => { setOrden(nuevo); setPagina(1); }} vacio={<EstadoVacio titulo="No hay registros" mensaje="Prueba cambiar la búsqueda o los filtros." />} acciones={(fila) => <AccionesFilaCrud recurso={recurso} sesion={sesion} fila={fila} alVer={() => abrirDetalle(fila)} alEditar={() => abrirEditar(fila)} alEliminar={() => abrirConfirmacion(fila)} alCambiarEstado={() => abrirConfirmacion(fila)} />} />
      <Paginacion total={total} pagina={pagina} porPagina={POR_PAGINA} alCambiar={setPagina} />

      <Modal abierto={Boolean(modal && modal !== "detalle")} alCerrar={() => !guardando && setModal(null)} titulo={`${modal === "editar" ? "Editar" : "Crear"} ${config.singular}`} descripcion="Completa los campos y guarda los cambios." ocupado={guardando} pie={<><Boton variante="secundario" onClick={() => setModal(null)} disabled={guardando}>Cancelar</Boton><Boton type="submit" form="crud-form" cargando={guardando}>{modal === "editar" ? "Guardar cambios" : `Crear ${config.singular}`}</Boton></>}>
        {modal && <Formulario id="crud-form" alEnviar={guardar} errores={errores} errorGeneral={errorOperacion}><FormularioRecursoCrud recurso={recurso} valores={valores} alCambiar={(campo, valor) => setValores((prev) => ({ ...prev, [campo]: valor }))} errores={errores} buscarClientes={buscarClientes} clienteElegido={clienteElegido} alElegirCliente={elegirCliente} modo={modal === "editar" ? "editar" : "crear"} /></Formulario>}
      </Modal>

      <Modal abierto={modal === "detalle"} alCerrar={() => setModal(null)} titulo={`Detalle de ${config.singular}`} tamano="lg" pie={<><Boton variante="secundario" onClick={() => setModal(null)}>Cerrar</Boton>{puede(sesion?.permisos, permisoEditar) && <Boton onClick={() => { const fila = registro; setModal(null); abrirEditar(fila); }}>Editar</Boton>}</>}>
        {modal === "detalle" && registro && <div className="flex flex-col gap-6">
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">{config.detalle.filter((d) => !d.visibleSi || d.visibleSi(registro)).map((d) => <div key={d.clave}><dt className="text-sm text-texto-secundario">{d.titulo}</dt><dd className="break-words font-medium">{d.celda ? d.celda(registro, { sesion, cliente: clienteElegido }) : registro[d.clave] || SIN_DATO}</dd></div>)}</dl>
          {recurso === "clientes" && <RelacionadosDeCliente key={registro.id} cliente={registro} casos={casos} sesion={sesion} />}
          {recurso === "equipos" && <RelacionadosDeEquipo key={registro.id} equipo={registro} casos={casos} sesion={sesion} />}
        </div>}
      </Modal>

      <ConfirmarAccion abierto={Boolean(confirmar)} alCancelar={() => !guardando && setConfirmar(null)} alConfirmar={() => recurso === "clientes" || recurso === "equipos" ? eliminar() : cambiarEstado(confirmar)} cargando={guardando}
        titulo={recurso === "clientes" || recurso === "equipos" ? `Eliminar ${config.singular}` : `${confirmar?.activo ? "Desactivar" : "Activar"} ${config.singular}`}
        mensaje={recurso === "clientes" || recurso === "equipos" ? `¿Eliminar este ${config.singular}? Si tiene registros relacionados, el servidor rechazará la operación y conservará sus datos.` : `¿${confirmar?.activo ? "Desactivar" : "Activar"} este ${config.singular}?`}
        textoConfirmar={recurso === "clientes" || recurso === "equipos" ? `Eliminar ${config.singular}` : confirmar?.activo ? "Desactivar" : "Activar"}>
        {errorOperacion && <Aviso variante="peligro" titulo="No se pudo completar la operación">{errorOperacion}</Aviso>}
      </ConfirmarAccion>
    </div>
  );
}

/** Manifiesto para front-navegacion; no registra rutas globales. El valor
 * props.id=":id" es un marcador: Navegación resuelve el parámetro de path y lo
 * pasa como la prop `id` de PaginaCrud. */
function crearEntradaRuta(recurso, path, vista, accion, permiso, conId = false) {
  return Object.freeze({
    id: `crud-${recurso}-${vista}`,
    path,
    componente: "PaginaCrud",
    props: Object.freeze({ recurso, vista, accion, ...(conId ? { id: ":id" } : {}) }),
    ...(conId ? { parametroId: "id" } : {}),
    permiso,
  });
}

export const MANIFIESTO_RUTAS_CRUD = Object.freeze([
  crearEntradaRuta("clientes", "/clientes", "lista", undefined, "clientes:ver"),
  crearEntradaRuta("clientes", "/clientes/nuevo", "crear", "crear", "clientes:crear"),
  crearEntradaRuta("clientes", "/clientes/:id", "detalle", "detalle", "clientes:ver", true),
  crearEntradaRuta("clientes", "/clientes/:id/editar", "editar", "editar", "clientes:editar", true),
  crearEntradaRuta("equipos", "/equipos", "lista", undefined, "equipos:ver"),
  crearEntradaRuta("equipos", "/equipos/nuevo", "crear", "crear", "equipos:crear"),
  crearEntradaRuta("equipos", "/equipos/:id", "detalle", "detalle", "equipos:ver", true),
  crearEntradaRuta("equipos", "/equipos/:id/editar", "editar", "editar", "equipos:editar", true),
  crearEntradaRuta("servicios", "/catalogo", "lista", undefined, "catalogo:editar"),
  crearEntradaRuta("servicios", "/catalogo/nuevo", "crear", "crear", "catalogo:crear"),
  crearEntradaRuta("servicios", "/catalogo/:id/editar", "editar", "editar", "catalogo:editar", true),
  crearEntradaRuta("usuarios", "/usuarios", "lista", undefined, "usuarios:ver"),
  crearEntradaRuta("usuarios", "/usuarios/nuevo", "crear", "crear", "usuarios:crear"),
  crearEntradaRuta("usuarios", "/usuarios/:id/editar", "editar", "editar", "usuarios:editar", true),
]);

export const RECURSOS_CRUD = Object.freeze(Object.keys(RECURSOS));
export default PaginaCrud;

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useCasosDeUso } from "../../../composicion/ProveedorDeCasosDeUso.jsx";
import { puede } from "../../../domain/auth/permisos.js";
import { ROLES, TIPOS_EQUIPO, ESPECIALIDADES } from "../../../domain/entidades/opciones.js";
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
  Insignia,
  Interruptor,
  Modal,
  Paginacion,
  Selector,
  Tabla,
} from "../../components/ui/index.js";
import { formatearDinero, formatearFechaCorta } from "../../../utils/formatos.js";

const POR_PAGINA = 20;
const ETIQUETAS_ROL = Object.fromEntries(ROLES.map(({ valor, etiqueta }) => [valor, etiqueta]));
const ETIQUETAS_TIPO = Object.fromEntries(TIPOS_EQUIPO.map(({ valor, etiqueta }) => [valor, etiqueta]));
const ETIQUETAS_ESPECIALIDAD = Object.fromEntries(ESPECIALIDADES.map(({ valor, etiqueta }) => [valor, etiqueta]));
const ETIQUETAS_POR_VALOR = { ...ETIQUETAS_ROL, ...ETIQUETAS_TIPO, ...ETIQUETAS_ESPECIALIDAD };

const RECURSOS = {
  clientes: {
    titulo: "Clientes", singular: "cliente", permiso: "clientes", formulario: FORMULARIO_CLIENTE,
    caso: "clientes", listar: "listarClientes", obtener: "obtenerCliente", crear: "crearCliente", editar: "editarCliente", eliminar: "eliminarCliente",
    columnas: [
      { clave: "nombreCompleto", titulo: "Nombre", movil: true, ordenable: true },
      { clave: "telefono", titulo: "Teléfono", movil: true },
      { clave: "correo", titulo: "Correo" },
      { clave: "numeroEquipos", titulo: "Equipos" },
      { clave: "fechaRegistro", titulo: "Registrado", ordenable: true, celda: (f) => formatearFechaCorta(f.fechaRegistro) },
      { clave: "tieneCuenta", titulo: "Acceso al portal", celda: (f) => f.tieneCuenta ? "Sí" : "No" },
    ],
    busqueda: "nombre, teléfono o correo",
  },
  equipos: {
    titulo: "Equipos", singular: "equipo", permiso: "equipos", formulario: FORMULARIO_EQUIPO,
    caso: "equipos", listar: "listarEquipos", obtener: "obtenerEquipo", crear: "crearEquipo", editar: "editarEquipo", eliminar: "eliminarEquipo",
    columnas: [
      { clave: "marca", titulo: "Equipo", movil: true, ordenable: true, celda: (f) => `${ETIQUETAS_TIPO[f.tipo] ?? f.tipo} ${f.marca} ${f.modelo}` },
      { clave: "numeroSerie", titulo: "Número de serie", movil: true },
      { clave: "cliente", titulo: "Cliente", movil: true, celda: (f) => f.cliente?.nombreCompleto ?? "—" },
      { clave: "numeroOrdenes", titulo: "Órdenes" },
    ],
    busqueda: "marca, modelo o número de serie",
  },
  servicios: {
    titulo: "Catálogo de servicios", singular: "servicio", permiso: "catalogo", formulario: FORMULARIO_SERVICIO,
    caso: "catalogo", listar: "listarServicios", obtener: "obtenerServicio", crear: "crearServicio", editar: "editarServicio", activar: "activarServicio", desactivar: "desactivarServicio",
    columnas: [
      { clave: "nombre", titulo: "Servicio", movil: true, ordenable: true },
      { clave: "tipoEquipo", titulo: "Tipo de equipo", movil: true, ordenable: true, celda: (f) => ETIQUETAS_TIPO[f.tipoEquipo] ?? f.tipoEquipo },
      { clave: "precioRefaccion", titulo: "Refacción", alinear: "fin", ordenable: true, celda: (f) => formatearDinero(f.precioRefaccion) },
      { clave: "precioManoObra", titulo: "Mano de obra", alinear: "fin", ordenable: true, celda: (f) => formatearDinero(f.precioManoObra) },
      { clave: "total", titulo: "Total", movil: true, alinear: "fin", celda: (f) => formatearDinero(Number(f.precioRefaccion) + Number(f.precioManoObra)) },
      { clave: "activo", titulo: "Estado", movil: true, celda: (f) => <Insignia variante={f.activo ? "exito" : "neutral"}>{f.activo ? "Activo" : "Inactivo"}</Insignia> },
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
      { clave: "rol", titulo: "Rol", movil: true, ordenable: true, celda: (f) => <Insignia>{ETIQUETAS_ROL[f.rol] ?? f.rol}</Insignia> },
      { clave: "activo", titulo: "Estado", movil: true, celda: (f) => <Insignia variante={f.activo ? "exito" : "neutral"}>{f.activo ? "Activo" : "Inactivo"}</Insignia> },
    ],
    busqueda: "nombre, usuario o correo",
  },
};

/** Formulario presentacional reusable por Flujo de Órdenes para recepción. */
export function FormularioRecursoCrud({ recurso, valores = {}, alCambiar, errores = {}, clientes = [], modo = "crear" }) {
  const config = RECURSOS[recurso];
  if (!config) return null;
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{config.formulario.campos.filter((def) => esAplicable(def, valores, { modo })).map((def) => {
    const campo = def.campo;
    const value = valores[campo] ?? "";
    const onChange = (evento) => alCambiar?.(campo, def.control === "casilla" ? evento.target.checked : evento.target.value);
    const props = { etiqueta: def.etiqueta, obligatorio: Boolean(def.obligatorio || def.obligatorioSi?.(valores)), ayuda: def.ayuda, error: errores[campo] };
    if (def.control === "area") return <div key={campo} className="flex flex-col gap-1"><label className="text-sm font-medium" htmlFor={`crud-${recurso}-${campo}`}>{def.etiqueta}</label><textarea id={`crud-${recurso}-${campo}`} value={value} onChange={onChange} maxLength={def.maximo} aria-invalid={errores[campo] ? "true" : undefined} className="min-h-24 rounded-md border border-borde bg-superficie px-3 py-2" />{errores[campo] && <p className="text-sm text-peligro">{errores[campo]}</p>}</div>;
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

function mensajeError(error) {
  const codigo = error?.codigo ?? error?.status ?? error?.estadoHttp;
  if (codigo === 401 || codigo === "SESION_EXPIRADA") return "Tu sesión terminó. Vuelve a iniciar sesión.";
  if (codigo === 403 || codigo === "SIN_PERMISO") return "No tienes permiso para realizar esta operación.";
  if (codigo === 409 || codigo === "CONFLICTO") return error?.message ?? error?.mensaje ?? "No se puede completar porque el registro tiene información relacionada.";
  if (codigo === 400 || codigo === "VALIDACION") return error?.message ?? error?.mensaje ?? "Revisa los campos señalados.";
  return error?.message ?? error?.mensaje ?? "No se pudo completar la operación. Inténtalo de nuevo.";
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
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [clientes, setClientes] = useState([]);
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
    if (!permitido || !["equipos", "usuarios"].includes(recurso)) return undefined;
    casos.clientes.listarClientes({ pagina: 1, porPagina: 100, orden: "nombreCompleto" })
      .then((respuesta) => { if (vigente) setClientes(respuesta?.items ?? []); })
      .catch(() => { if (vigente) setClientes([]); });
    return () => { vigente = false; };
  }, [casos, permitido, recurso]);

  const columnas = useMemo(() => config?.columnas ?? [], [config]);

  function cambiarFiltro(setter, valor) {
    setter(valor);
    setPagina(1);
  }

  function abrirCrear() {
    setErrores({}); setError(""); setRegistro(null);
    setValores(valoresIniciales(config.formulario));
    setModal("crear");
  }

  async function abrirEditar(fila) {
    setErrores({}); setError("");
    try {
      const completo = await api[config.obtener](fila.id);
      setRegistro(completo);
      setValores({ ...valoresIniciales(config.formulario, { modo: "editar" }), ...completo, cliente: completo.cliente?.id ?? completo.cliente ?? "" });
      setModal("editar");
    } catch (e) { setError(mensajeError(e)); }
  }

  async function abrirDetalle(fila) {
    setError("");
    try { setRegistro(await api[config.obtener](fila.id)); setModal("detalle"); }
    catch (e) { setError(mensajeError(e)); }
  }

  async function guardar(evento) {
    evento?.preventDefault?.();
    const validacion = validarFormulario(config.formulario, valores, { modo: modal === "editar" ? "editar" : "crear" });
    setErrores(validacion.errores);
    setError("");
    if (!validacion.valido) return;
    const datos = prepararDatosCrud(recurso, validacion.datos, modal);
    setGuardando(true);
    try {
      if (modal === "editar") await api[config.editar](registro.id, datos);
      else await api[config.crear](datos);
      setModal(null);
      setMensaje(modal === "editar" ? "Los cambios se guardaron." : `${config.singular[0].toUpperCase()}${config.singular.slice(1)} creado correctamente.`);
      await cargar();
    } catch (e) {
      setErrores((actuales) => ({ ...actuales, ...erroresPorCampoCrud(e) }));
      setError(mensajeError(e));
    } finally { setGuardando(false); }
  }

  async function cambiarEstado(fila) {
    setGuardando(true); setError("");
    try {
      const activar = !fila.activo;
      await api[activar ? config.activar : config.desactivar](fila.id);
      setConfirmar(null);
      setMensaje(`${config.singular[0].toUpperCase()}${config.singular.slice(1)} ${activar ? "activado" : "desactivado"}.`);
      await cargar();
    } catch (e) { setError(mensajeError(e)); }
    finally { setGuardando(false); }
  }

  async function eliminar() {
    setGuardando(true); setError("");
    try {
      await api[config.eliminar](confirmar.id);
      setConfirmar(null); setMensaje("Cliente eliminado correctamente."); await cargar();
    } catch (e) { setError(mensajeError(e)); }
    finally { setGuardando(false); }
  }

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

  function valorDe(fila, campo) {
    const valor = fila[campo];
    if (valor == null || valor === "") return "—";
    if (typeof valor === "boolean") return valor ? "Sí" : "No";
    return String(valor);
  }

  if (!config) return <main className="mx-auto max-w-6xl p-4"><Aviso variante="peligro" titulo="Módulo no disponible">La pantalla solicitada no existe.</Aviso></main>;
  if (!permitido) return <main className="mx-auto max-w-6xl p-4"><Aviso variante="peligro" titulo="Acceso denegado">Tu sesión no incluye el permiso requerido para consultar este módulo.</Aviso></main>;

  const permisoCrear = `${config.permiso}:crear`;
  const permisoEditar = `${config.permiso}:editar`;

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-5 p-4 md:p-6">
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

      <Tabla titulo={config.titulo} tituloVisible columnas={columnas} filas={filas} cargando={cargando} orden={orden} alOrdenar={(nuevo) => { setOrden(nuevo); setPagina(1); }} vacio={<EstadoVacio titulo="No hay registros" mensaje="Prueba cambiar la búsqueda o los filtros." />} acciones={(fila) => <AccionesFilaCrud recurso={recurso} sesion={sesion} fila={fila} alVer={() => abrirDetalle(fila)} alEditar={() => abrirEditar(fila)} alEliminar={() => setConfirmar(fila)} alCambiarEstado={() => setConfirmar(fila)} />} />
      <Paginacion total={total} pagina={pagina} porPagina={POR_PAGINA} alCambiar={setPagina} />

      <Modal abierto={Boolean(modal && modal !== "detalle")} alCerrar={() => !guardando && setModal(null)} titulo={`${modal === "editar" ? "Editar" : "Crear"} ${config.singular}`} descripcion="Completa los campos y guarda los cambios." ocupado={guardando} pie={<><Boton variante="secundario" onClick={() => setModal(null)} disabled={guardando}>Cancelar</Boton><Boton type="submit" form="crud-form" cargando={guardando}>{modal === "editar" ? "Guardar cambios" : `Crear ${config.singular}`}</Boton></>}>
        {modal && <Formulario id="crud-form" alEnviar={guardar} errores={errores} errorGeneral={error}><FormularioRecursoCrud recurso={recurso} valores={valores} alCambiar={(campo, valor) => setValores((prev) => ({ ...prev, [campo]: valor }))} errores={errores} clientes={clientes} modo={modal === "editar" ? "editar" : "crear"} /></Formulario>}
      </Modal>

      <Modal abierto={modal === "detalle"} alCerrar={() => setModal(null)} titulo={`Detalle de ${config.singular}`} tamano="lg" pie={<><Boton variante="secundario" onClick={() => setModal(null)}>Cerrar</Boton>{puede(sesion?.permisos, permisoEditar) && <Boton onClick={() => { const fila = registro; setModal(null); abrirEditar(fila); }}>Editar</Boton>}</>}>
        {registro && <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">{config.formulario.campos.filter((d) => esAplicable(d, registro, { modo: "editar" })).map((d) => <div key={d.campo}><dt className="text-sm text-texto-secundario">{d.etiqueta}</dt><dd className="break-words font-medium">{valorDe(registro, d.campo)}</dd></div>)}{"activo" in registro && <div><dt className="text-sm text-texto-secundario">Estado</dt><dd>{registro.activo ? "Activo" : "Inactivo"}</dd></div>}</dl>}
      </Modal>

      <ConfirmarAccion abierto={Boolean(confirmar)} alCancelar={() => !guardando && setConfirmar(null)} alConfirmar={() => recurso === "clientes" || recurso === "equipos" ? eliminar() : cambiarEstado(confirmar)} cargando={guardando}
        titulo={recurso === "clientes" || recurso === "equipos" ? `Eliminar ${config.singular}` : `${confirmar?.activo ? "Desactivar" : "Activar"} ${config.singular}`}
        mensaje={recurso === "clientes" || recurso === "equipos" ? `¿Eliminar este ${config.singular}? Si tiene registros relacionados, el servidor rechazará la operación y conservará sus datos.` : `¿${confirmar?.activo ? "Desactivar" : "Activar"} este ${config.singular}?`}
        textoConfirmar={recurso === "clientes" || recurso === "equipos" ? `Eliminar ${config.singular}` : confirmar?.activo ? "Desactivar" : "Activar"} />
    </main>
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

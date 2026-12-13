// Galería de componentes: solo en desarrollo. Dueño: front-diseno-ui.
// La muestra src/App.jsx con «npm run dev»; no entra al build de producción.
// Sirve para revisar cada componente en sus estados, en 360, 768 y 1280 px,
// con teclado y con «reducir movimiento». Los datos son de ejemplo.

import { useMemo, useState } from "react";

import {
  ETIQUETAS_ESTADO_ORDEN,
  ETIQUETAS_METODO_PAGO,
  ETIQUETAS_TIPO_EQUIPO,
  formatearDinero,
  formatearFecha,
  formatearFechaCorta,
  formatearFolio,
  formatearTelefono,
  formatearVariacion,
  opcionesDe,
} from "../../../../utils/formatos.js";
import {
  AccionesFormulario,
  AreaTexto,
  Aviso,
  BadgeEstado,
  BarraBusqueda,
  BarraDeSeguimiento,
  Boton,
  BotonFlotante,
  CampoArchivo,
  CampoTexto,
  Casilla,
  ConfirmarAccion,
  DatosTallerTicket,
  DatosTicket,
  ElementoMenu,
  EncabezadoTicket,
  Esqueleto,
  EsqueletoLineas,
  EstadoError,
  EstadoVacio,
  Estrellas,
  FilaCampos,
  FiltroChip,
  FirmaTicket,
  Formulario,
  GrupoCasillas,
  GrupoChips,
  GrupoMenu,
  GrupoOpciones,
  HojaTicket,
  Icono,
  IndicadorCarga,
  Insignia,
  InsigniaActivo,
  InsigniaPredefinida,
  InsigniaRol,
  Interruptor,
  Kanban,
  LineaDeTiempo,
  Marca,
  Modal,
  NotaObligatorios,
  Paginacion,
  PanelLateral,
  Pestanas,
  ProveedorNotificaciones,
  Puntos,
  SeccionTicket,
  Selector,
  SelectorConBusqueda,
  Tabla,
  Tarjeta,
  TarjetaIndicador,
  useNotificaciones,
} from "../index.js";

const ESTADOS = Object.keys(ETIQUETAS_ESTADO_ORDEN);

const CLIENTES = [
  { valor: 1, etiqueta: "María López Hernández", detalle: "418 123 4567" },
  { valor: 2, etiqueta: "José Luis Ramírez Soto", detalle: "418 155 2310" },
  { valor: 3, etiqueta: "Ana Karen Méndez Ortiz", detalle: "418 109 8876" },
  { valor: 4, etiqueta: "Jorge Ángel Tovar Ruiz", detalle: "418 177 0042" },
];

const ORDENES = [
  { id: 1, folio: 1004, estado: "revision", cliente: "María López Hernández", equipo: "Samsung Galaxy A54", tecnico: "Luis Pérez", urgente: true, recibida: "2026-12-03T10:15:00-06:00", entrega: "2026-12-06" },
  { id: 2, folio: 1003, estado: "arreglando", cliente: "José Luis Ramírez Soto", equipo: "Lenovo IdeaPad 3", tecnico: "Luis Pérez", urgente: false, recibida: "2026-12-02T09:40:00-06:00", entrega: "2026-12-08" },
  { id: 3, folio: 1002, estado: "terminado", cliente: "Ana Karen Méndez Ortiz", equipo: "iPad 9", tecnico: null, urgente: false, recibida: "2026-12-01T16:05:00-06:00", entrega: "2026-12-04" },
];

const HISTORIAL = [
  { id: 3, estadoAnterior: "diagnostico", estadoNuevo: "revision", usuario: { id: 3, nombre: "Luis Pérez" }, fecha: new Date(Date.now() - 2 * 3600e3).toISOString(), comentario: "Puerto de carga dañado por humedad. Requiere cambio." },
  { id: 2, estadoAnterior: "recibido", estadoNuevo: "diagnostico", usuario: { id: 3, nombre: "Luis Pérez" }, fecha: new Date(Date.now() - 26 * 3600e3).toISOString(), comentario: "Empiezo revisión de puerto de carga." },
  { id: 1, estadoAnterior: null, estadoNuevo: "recibido", usuario: { id: 2, nombre: "Ana Ramírez" }, fecha: new Date(Date.now() - 50 * 3600e3).toISOString(), comentario: "" },
];

function Seccion({ id, titulo, children }) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className="flex flex-col gap-4 border-t border-borde pt-8">
      <h2 id={`${id}-titulo`} className="text-2xl font-bold text-texto">
        {titulo}
      </h2>
      {children}
    </section>
  );
}

function Subtitulo({ children }) {
  return <h3 className="text-sm font-semibold tracking-wide text-texto-secundario uppercase">{children}</h3>;
}

function Muestras() {
  const colores = [
    "primario", "primario-hover", "primario-suave", "fondo", "superficie", "borde", "borde-fuerte", "texto",
    "texto-secundario", "texto-deshabilitado", "foco", "exito", "exito-suave", "advertencia", "advertencia-suave",
    "peligro", "peligro-suave", "info", "info-suave", "neutral-suave", "neutral-fuerte",
  ];
  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-6">
      {colores.map((nombre) => (
        <li key={nombre} className="flex flex-col gap-1 text-xs">
          <span className="h-12 rounded-md border border-borde" style={{ backgroundColor: `var(--color-${nombre})` }} />
          <code className="text-texto">{nombre}</code>
        </li>
      ))}
    </ul>
  );
}

function DemoNotificaciones() {
  const { notificar } = useNotificaciones();
  return (
    <div className="flex flex-col gap-2 md:flex-row md:flex-wrap">
      <Boton variante="secundario" onClick={() => notificar({ tipo: "exito", titulo: "Orden registrada", mensaje: "Folio #1004. Ya puedes imprimir el ticket." })}>
        Éxito
      </Boton>
      <Boton variante="secundario" onClick={() => notificar({ tipo: "info", titulo: "Cotización enviada", mensaje: "El cliente la verá en su portal." })}>
        Información
      </Boton>
      <Boton variante="secundario" onClick={() => notificar({ tipo: "advertencia", titulo: "Fecha vencida", mensaje: "La orden #1002 pasó su fecha estimada." })}>
        Advertencia
      </Boton>
      <Boton variante="secundario" onClick={() => notificar({ tipo: "peligro", titulo: "No se pudo guardar", mensaje: "La orden cambió de estado. Recarga para ver la versión actual." })}>
        Error (no se cierra sola)
      </Boton>
    </div>
  );
}

function Contenido() {
  const [densidadComoda, setDensidadComoda] = useState(false);
  const [cargandoBoton, setCargandoBoton] = useState(false);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [confirmarAbierto, setConfirmarAbierto] = useState(false);
  const [panelAbierto, setPanelAbierto] = useState(false);
  const [falla, setFalla] = useState("");
  const [accesorios, setAccesorios] = useState(["cargador"]);
  const [metodoPago, setMetodoPago] = useState("efectivo");
  const [activo, setActivo] = useState(true);
  const [estrellas, setEstrellas] = useState(0);
  const [archivo, setArchivo] = useState(null);
  const [cliente, setCliente] = useState(null);
  const [clienteAsincrono, setClienteAsincrono] = useState(null);
  const [orden, setOrden] = useState({ campo: "folio", direccion: "desc" });
  const [pagina, setPagina] = useState(2);
  const [chips, setChips] = useState({ listas: false, urgentes: true });
  const [busqueda, setBusqueda] = useState("");
  const [estadoSeguimiento, setEstadoSeguimiento] = useState("arreglando");
  const [erroresFormulario, setErroresFormulario] = useState(null);
  const [plegado, setPlegado] = useState(false);

  const filasOrdenadas = useMemo(() => {
    const copia = [...ORDENES];
    copia.sort((a, b) => (a[orden.campo] > b[orden.campo] ? 1 : -1) * (orden.direccion === "asc" ? 1 : -1));
    return copia;
  }, [orden]);

  const buscarClientes = (texto) =>
    new Promise((resolver) =>
      setTimeout(
        () => resolver(CLIENTES.filter((opcion) => opcion.etiqueta.toLowerCase().includes(texto.toLowerCase()))),
        600,
      ),
    );

  return (
    <div className={densidadComoda ? "densidad-comoda" : undefined}>
      <header className="no-imprimir sticky top-0 z-20 border-b border-borde bg-superficie">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <Marca />
            <Insignia variante="info" icono="visibility">
              Galería · solo desarrollo
            </Insignia>
          </div>
          <Interruptor etiqueta="Densidad cómoda (portal del cliente)" checked={densidadComoda} onChange={(evento) => setDensidadComoda(evento.target.checked)} />
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-8">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold text-texto">Sistema de diseño de TecnoFix</h1>
          <p className="max-w-2xl text-texto-secundario">
            Tokens, componentes base y del taller. Revisa cada uno en 360, 768 y 1280 px, recórrelos con el teclado y
            activa «reducir movimiento» en tu sistema.
          </p>
        </div>

        <Seccion id="marca" titulo="Marca">
          <div className="flex flex-col gap-6 md:flex-row md:items-center">
            <Marca tamano="lg" />
            <Marca />
            <span className="flex items-center gap-2">
              <Marca plegada /> <span className="text-sm text-texto-secundario">Plegada</span>
            </span>
          </div>
        </Seccion>

        <Seccion id="colores" titulo="Colores (tokens)">
          <Muestras />
          <Subtitulo>Estados de la orden</Subtitulo>
          <div className="flex flex-wrap gap-2">
            {ESTADOS.map((estado) => (
              <BadgeEstado key={estado} estado={estado} />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {ESTADOS.map((estado) => (
              <BadgeEstado key={estado} estado={estado} tamano="md" />
            ))}
          </div>
        </Seccion>

        <Seccion id="botones" titulo="Botones">
          {["primario", "secundario", "peligro", "fantasma"].map((variante) => (
            <div key={variante} className="flex flex-col gap-2">
              <Subtitulo>{variante}</Subtitulo>
              <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
                <Boton variante={variante} tamano="sm">Pequeño</Boton>
                <Boton variante={variante}>Normal</Boton>
                <Boton variante={variante} tamano="lg">Grande</Boton>
                <Boton variante={variante} icono="add_circle">Con ícono</Boton>
                <Boton variante={variante} cargando textoCargando="Guardando…">Guardar</Boton>
                <Boton variante={variante} disabled>Deshabilitado</Boton>
                <Boton variante={variante} soloIcono icono="edit" etiqueta="Editar" />
              </div>
            </div>
          ))}
          <div>
            <Boton
              cargando={cargandoBoton}
              textoCargando="Enviando…"
              icono="request_quote"
              onClick={() => {
                setCargandoBoton(true);
                setTimeout(() => setCargandoBoton(false), 1500);
              }}
            >
              Enviar cotización (prueba la carga)
            </Boton>
          </div>
        </Seccion>

        <Seccion id="campos" titulo="Campos de formulario">
          <NotaObligatorios />
          <FilaCampos>
            <CampoTexto etiqueta="Nombre completo" obligatorio placeholder="María López Hernández" />
            <CampoTexto etiqueta="Teléfono" obligatorio inputMode="tel" placeholder="418 123 4567" ayuda="Lo usaremos para avisarte cuando tu equipo esté listo." />
            <CampoTexto etiqueta="Correo electrónico" tipo="email" defaultValue="maria@correo" error="Escribe un correo válido, por ejemplo nombre@correo.com." />
            <CampoTexto etiqueta="Precio de refacción" prefijo="$" inputMode="decimal" placeholder="850.00" ayuda="Usa 0 si el servicio no lleva refacción." />
            <CampoTexto etiqueta="Número de serie" disabled defaultValue="R58T90ABCDE" />
            <CampoTexto etiqueta="Folio" readOnly defaultValue={formatearFolio(1004)} />
            <CampoTexto etiqueta="Fecha estimada de entrega" tipo="date" obligatorio />
            <Selector etiqueta="Tipo de equipo" obligatorio textoVacio="Selecciona el tipo" opciones={opcionesDe(ETIQUETAS_TIPO_EQUIPO)} />
            <Selector etiqueta="Técnico asignado" textoVacio="Sin asignar" opciones={[{ valor: "3", etiqueta: "Luis Pérez · Celulares · 4 abiertas" }]} error="Elige un técnico activo." />
            <Selector etiqueta="Rol" disabled opciones={[{ valor: "tecnico", etiqueta: "Técnico" }]} />
          </FilaCampos>
          <AreaTexto
            etiqueta="Falla que reporta el cliente"
            obligatorio
            maxLength={500}
            value={falla}
            onChange={(evento) => setFalla(evento.target.value)}
            placeholder="No carga y se calienta al conectarlo."
            ayuda="Escribe lo que dice el cliente, con sus palabras."
          />
          <FilaCampos>
            <GrupoCasillas
              leyenda="Accesorios recibidos"
              valores={accesorios}
              alCambiar={setAccesorios}
              ayuda="Marca todo lo que deja el cliente."
              opciones={[
                { valor: "cargador", etiqueta: "Cargador" },
                { valor: "funda", etiqueta: "Funda" },
                { valor: "chip", etiqueta: "Chip" },
                { valor: "memoria", etiqueta: "Memoria" },
              ]}
            />
            <GrupoOpciones leyenda="Método de pago" obligatorio valor={metodoPago} alCambiar={setMetodoPago} opciones={opcionesDe(ETIQUETAS_METODO_PAGO)} />
          </FilaCampos>
          <div className="flex flex-col gap-2">
            <Casilla etiqueta="Enviar aviso al cliente" defaultChecked />
            <Casilla etiqueta="Casilla deshabilitada" disabled />
            <Interruptor etiqueta="Activo" checked={activo} onChange={(evento) => setActivo(evento.target.checked)} ayuda="Los servicios inactivos no aparecen al cotizar." />
            <Interruptor etiqueta="Interruptor deshabilitado" disabled checked={false} onChange={() => {}} />
          </div>
        </Seccion>

        <Seccion id="formulario" titulo="Formulario estándar">
          <Tarjeta titulo="Nuevo cliente" descripcion="Envía vacío para ver el foco en el primer error.">
            <Formulario
              errores={erroresFormulario}
              errorGeneral={erroresFormulario ? "Revisa los campos marcados." : undefined}
              alEnviar={() => setErroresFormulario({ nombreCompleto: "Escribe al menos 3 caracteres.", telefono: "El teléfono debe tener 10 dígitos." })}
            >
              <NotaObligatorios />
              <FilaCampos>
                <CampoTexto etiqueta="Nombre completo" obligatorio error={erroresFormulario?.nombreCompleto} />
                <CampoTexto etiqueta="Teléfono" obligatorio inputMode="tel" error={erroresFormulario?.telefono} />
              </FilaCampos>
              <AccionesFormulario>
                <Boton variante="secundario" onClick={() => setErroresFormulario(null)}>
                  Cancelar
                </Boton>
                <Boton type="submit" icono="check">
                  Guardar cliente
                </Boton>
              </AccionesFormulario>
            </Formulario>
          </Tarjeta>
        </Seccion>

        <Seccion id="tarjetas" titulo="Tarjetas e indicadores">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Órdenes abiertas" valor="18" icono="assignment" como="a" href="#tarjetas" />
            <TarjetaIndicador etiqueta="Ingresos" valor={formatearDinero(48250)} icono="payments" variacion={formatearVariacion(12)} tendencia="buena" como="a" href="#tarjetas" />
            <TarjetaIndicador etiqueta="Tiempo promedio" valor="3.4 días" icono="schedule" variacion={formatearVariacion(8)} tendencia="mala" />
            <TarjetaIndicador etiqueta="Calificación promedio" cargando icono="star" />
          </div>
          <Tarjeta titulo="Cliente y equipo" acciones={<Boton variante="secundario" icono="edit">Editar</Boton>}>
            <p className="text-texto">María López Hernández · {formatearTelefono("4181234567")}</p>
          </Tarjeta>
        </Seccion>

        <Seccion id="insignias" titulo="Insignias">
          <div className="flex flex-wrap gap-2">
            {["urgente", "ordenGarantia", "enGarantia", "cotizacionPendiente", "activo", "inactivo"].map((tipo) => (
              <InsigniaPredefinida key={tipo} tipo={tipo} />
            ))}
            <InsigniaActivo activo={false} tamano="md" />
          </div>
          <div className="flex flex-wrap gap-2">
            {["cliente", "recepcionista", "tecnico", "administrador"].map((rol) => (
              <InsigniaRol key={rol} rol={rol} />
            ))}
          </div>
        </Seccion>

        <Seccion id="avisos" titulo="Avisos y notificaciones">
          <Aviso variante="advertencia" titulo="Tienes una cotización por revisar" accion={<Boton tamano="sm">Revisar cotización</Boton>}>
            Tu equipo Samsung Galaxy A54 ya tiene diagnóstico.
          </Aviso>
          <Aviso variante="exito" titulo="Contraseña cambiada">Ya puedes iniciar sesión con tu nueva contraseña.</Aviso>
          <Aviso variante="info">Si el correo está registrado, te enviamos un enlace.</Aviso>
          <Aviso variante="peligro" titulo="Demasiados intentos">Intenta de nuevo en 14 min.</Aviso>
          <DemoNotificaciones />
        </Seccion>

        <Seccion id="modales" titulo="Modal y confirmación">
          <div className="flex flex-col gap-2 md:flex-row">
            <Boton variante="secundario" icono="edit" onClick={() => setModalAbierto(true)}>
              Abrir modal (Editar orden)
            </Boton>
            <Boton variante="peligro" icono="delete" onClick={() => setConfirmarAbierto(true)}>
              Eliminar cliente
            </Boton>
          </div>
          <Modal
            abierto={modalAbierto}
            alCerrar={() => setModalAbierto(false)}
            titulo="Editar orden #1004"
            descripcion="Cambia el técnico, la prioridad o la fecha estimada."
            pie={
              <>
                <Boton variante="secundario" onClick={() => setModalAbierto(false)}>Cancelar</Boton>
                <Boton onClick={() => setModalAbierto(false)}>Guardar cambios</Boton>
              </>
            }
          >
            <div className="flex flex-col gap-5">
              <Selector etiqueta="Técnico asignado" textoVacio="Sin asignar" opciones={[{ valor: "3", etiqueta: "Luis Pérez" }]} />
              <GrupoOpciones leyenda="Prioridad" obligatorio opciones={[{ valor: "normal", etiqueta: "Normal" }, { valor: "urgente", etiqueta: "Urgente" }]} />
              <CampoTexto etiqueta="Fecha estimada de entrega" tipo="date" obligatorio />
            </div>
          </Modal>
          <ConfirmarAccion
            abierto={confirmarAbierto}
            titulo="¿Eliminar a María López Hernández?"
            mensaje="Se borrarán sus datos. Esta acción no se puede deshacer."
            textoConfirmar="Eliminar cliente"
            alCancelar={() => setConfirmarAbierto(false)}
            alConfirmar={() => setConfirmarAbierto(false)}
          />
        </Seccion>

        <Seccion id="listados" titulo="Búsqueda, filtros, tabla y paginación">
          <BarraBusqueda etiqueta="Buscar órdenes" placeholder="Folio, cliente o número de serie" alBuscar={setBusqueda} />
          <p className="text-sm text-texto-secundario">Búsqueda aplicada: «{busqueda}»</p>
          <GrupoChips etiqueta="Filtros rápidos">
            <FiltroChip activo={chips.listas} alCambiar={(valor) => setChips({ ...chips, listas: valor })}>Listas para entregar</FiltroChip>
            <FiltroChip activo={chips.urgentes} alCambiar={(valor) => setChips({ ...chips, urgentes: valor })}>Urgentes</FiltroChip>
            <FiltroChip>Esperando aprobación</FiltroChip>
            <FiltroChip>Fecha vencida</FiltroChip>
          </GrupoChips>
          <Tabla
            titulo="Órdenes"
            filas={filasOrdenadas}
            orden={orden}
            alOrdenar={setOrden}
            columnas={[
              { clave: "folio", titulo: "Folio", movil: true, ordenable: true, celda: (fila) => <a className="font-semibold text-primario underline-offset-2 hover:underline" href="#listados">{formatearFolio(fila.folio)}</a> },
              { clave: "estado", titulo: "Estado", movil: true, celda: (fila) => <BadgeEstado estado={fila.estado} /> },
              { clave: "cliente", titulo: "Cliente", movil: true },
              { clave: "equipo", titulo: "Equipo", movil: true },
              { clave: "tecnico", titulo: "Técnico", celda: (fila) => fila.tecnico ?? <span className="text-texto-secundario">Sin asignar</span> },
              { clave: "urgente", titulo: "Prioridad", movil: true, celda: (fila) => (fila.urgente ? <InsigniaPredefinida tipo="urgente" /> : "Normal") },
              { clave: "recibida", titulo: "Recibida", ordenable: true, celda: (fila) => formatearFechaCorta(fila.recibida) },
              { clave: "entrega", titulo: "Entrega estimada", celda: (fila) => formatearFechaCorta(fila.entrega) },
            ]}
            acciones={() => <Boton variante="fantasma" tamano="sm" soloIcono icono="visibility" etiqueta="Ver orden" />}
          />
          <Paginacion total={132} pagina={pagina} porPagina={20} alCambiar={setPagina} />
          <Subtitulo>Cargando y vacía</Subtitulo>
          <Tabla titulo="Clientes" cargando columnas={[]} />
          <Tabla
            titulo="Equipos"
            columnas={[{ clave: "marca", titulo: "Marca" }]}
            filas={[]}
            vacio={<EstadoVacio icono="search_off" titulo="No encontramos equipos" mensaje="Prueba con otra marca, modelo o número de serie." />}
          />
        </Seccion>

        <Seccion id="estados" titulo="Carga, vacío y error">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Tarjeta><IndicadorCarga texto="Cargando órdenes…" /></Tarjeta>
            <Tarjeta><EsqueletoLineas lineas={4} /></Tarjeta>
            <Tarjeta titulo="Esqueleto suelto y puntos" nivelTitulo={3}>
              <div className="flex flex-col gap-3">
                <Esqueleto className="h-10 w-full" />
                <Esqueleto className="size-12 rounded-full" />
                <p className="flex items-center gap-2 text-sm text-texto-secundario">
                  <Puntos className="text-primario" /> Guardando cambios…
                </p>
              </div>
            </Tarjeta>
            <Tarjeta titulo="Datos del taller (ticket)" nivelTitulo={3}>
              <DatosTallerTicket />
            </Tarjeta>
            <Tarjeta><EstadoVacio titulo="Aún no hay órdenes" mensaje="Las órdenes que registres aparecerán aquí." accion={<Boton icono="add_circle">Nueva orden</Boton>} /></Tarjeta>
            <Tarjeta><EstadoError alReintentar={() => {}} /></Tarjeta>
          </div>
        </Seccion>

        <Seccion id="pestanas" titulo="Pestañas">
          <Pestanas
            etiqueta="Reportes"
            pestanas={[
              { clave: "tecnico", etiqueta: "Órdenes por técnico" },
              { clave: "tiempo", etiqueta: "Tiempo promedio" },
              { clave: "ingresos", etiqueta: "Ingresos" },
              { clave: "fallas", etiqueta: "Fallas frecuentes" },
            ]}
          >
            {(clave) => <p className="text-texto">Contenido de la pestaña «{clave}».</p>}
          </Pestanas>
        </Seccion>

        <Seccion id="taller" titulo="Componentes del taller">
          <Subtitulo>Selector con búsqueda</Subtitulo>
          <FilaCampos>
            <SelectorConBusqueda
              etiqueta="Cliente"
              obligatorio
              placeholder="Busca por nombre o teléfono"
              opciones={CLIENTES}
              valor={cliente}
              alCambiar={setCliente}
              accionExtra={{ etiqueta: "Nuevo cliente", alActivar: () => setModalAbierto(true) }}
            />
            <SelectorConBusqueda
              etiqueta="Cliente (búsqueda en el servidor)"
              placeholder="Escribe al menos 2 letras"
              minimoCaracteres={2}
              buscar={buscarClientes}
              valor={clienteAsincrono}
              alCambiar={setClienteAsincrono}
              error={clienteAsincrono ? undefined : "Elige un cliente de la lista."}
            />
          </FilaCampos>

          <Subtitulo>Estrellas</Subtitulo>
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:gap-10">
            <Estrellas valor={estrellas} alCambiar={setEstrellas} obligatorio ayuda="1 = muy malo, 5 = excelente." />
            <div className="flex flex-col gap-2">
              <span className="text-sm text-texto-secundario">Solo lectura</span>
              <Estrellas soloLectura valor={4} tamano="sm" />
            </div>
          </div>

          <Subtitulo>Campo de archivo</Subtitulo>
          <CampoArchivo etiqueta="Foto" obligatorio valor={archivo} alCambiar={setArchivo} ayuda="Toma la foto con buena luz, mostrando golpes o daños." />

          <Subtitulo>Barra de seguimiento</Subtitulo>
          <Selector
            etiqueta="Estado de ejemplo"
            value={estadoSeguimiento}
            onChange={(evento) => setEstadoSeguimiento(evento.target.value)}
            opciones={ESTADOS.map((estado) => ({ valor: estado, etiqueta: ETIQUETAS_ESTADO_ORDEN[estado] }))}
          />
          <Tarjeta>
            <BarraDeSeguimiento estado={estadoSeguimiento} />
          </Tarjeta>

          <Subtitulo>Línea de tiempo</Subtitulo>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Tarjeta titulo="Personal" nivelTitulo={4}>
              <LineaDeTiempo eventos={HISTORIAL} />
            </Tarjeta>
            <Tarjeta titulo="Cliente" nivelTitulo={4}>
              <LineaDeTiempo eventos={HISTORIAL} variante="cliente" textoCliente={(evento) => `Tu equipo: ${ETIQUETAS_ESTADO_ORDEN[evento.estadoNuevo].toLowerCase()}`} />
            </Tarjeta>
          </div>

          <Subtitulo>Tablero (Kanban)</Subtitulo>
          <Kanban
            etiqueta="Mis órdenes por estado"
            columnas={[
              { clave: "porDiagnosticar", titulo: "Por diagnosticar", icono: "troubleshoot", elementos: ORDENES.slice(0, 2) },
              { clave: "esperando", titulo: "Esperando al cliente", icono: "hourglass_top", elementos: ORDENES.slice(0, 1) },
              { clave: "reparacion", titulo: "En reparación", icono: "build", elementos: [] },
              { clave: "terminadas", titulo: "Terminadas en el periodo", icono: "task_alt", elementos: ORDENES.slice(2) },
            ]}
            renderElemento={(orden) => (
              <a href="#taller" className="flex flex-col gap-2 rounded-md border border-borde bg-superficie p-3 shadow-sm hover:border-primario">
                <span className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-texto">{formatearFolio(orden.folio)}</span>
                  {orden.urgente && <InsigniaPredefinida tipo="urgente" />}
                </span>
                <span className="text-sm text-texto">{orden.equipo}</span>
                <BadgeEstado estado={orden.estado} />
              </a>
            )}
          />
        </Seccion>

        <Seccion id="menu" titulo="Menú (patrones para Navegación)">
          <div className="flex flex-col gap-4 md:flex-row">
            <nav aria-label="Ejemplo de menú" className={plegado ? "w-16 rounded-lg border border-borde bg-superficie p-2" : "w-64 rounded-lg border border-borde bg-superficie p-3"}>
              <div className={plegado ? "flex justify-center py-2" : "px-3 py-2"}>
                <Marca plegada={plegado} />
              </div>
              <GrupoMenu titulo="General" plegado={plegado}>
                <li><ElementoMenu href="#menu" icono="dashboard" etiqueta="Inicio" activo plegado={plegado} /></li>
              </GrupoMenu>
              <GrupoMenu titulo="Operación" plegado={plegado}>
                <li><ElementoMenu href="#menu" icono="add_circle" etiqueta="Nueva orden" plegado={plegado} /></li>
                <li><ElementoMenu href="#menu" icono="receipt_long" etiqueta="Órdenes" plegado={plegado} /></li>
              </GrupoMenu>
            </nav>
            <div className="flex flex-col gap-2">
              <Boton variante="secundario" anchoAutomatico icono={plegado ? "menu_open" : "menu"} onClick={() => setPlegado(!plegado)}>
                {plegado ? "Desplegar menú" : "Plegar menú"}
              </Boton>
              <Boton variante="secundario" anchoAutomatico icono="menu" onClick={() => setPanelAbierto(true)}>
                Abrir panel lateral (pequeño)
              </Boton>
            </div>
          </div>
          <PanelLateral abierto={panelAbierto} alCerrar={() => setPanelAbierto(false)}>
            <Marca className="px-3 py-2" />
            <GrupoMenu titulo="Operación">
              <li><ElementoMenu href="#menu" icono="receipt_long" etiqueta="Órdenes" activo /></li>
              <li><ElementoMenu href="#menu" icono="groups" etiqueta="Clientes" /></li>
            </GrupoMenu>
          </PanelLateral>
        </Seccion>

        <Seccion id="ticket" titulo="Ticket (usa la vista previa de impresión)">
          <div className="no-imprimir">
            <Boton icono="print" anchoAutomatico onClick={() => window.print()}>
              Imprimir
            </Boton>
          </div>
          <HojaTicket>
            <EncabezadoTicket
              folio={1004}
              fechaRecepcion={formatearFecha("2026-12-03T10:15:00-06:00")}
            >
              <BadgeEstado estado="recibido" />
            </EncabezadoTicket>
            <SeccionTicket titulo="Cliente">
              <DatosTicket datos={[{ etiqueta: "Nombre", valor: "María López Hernández" }, { etiqueta: "Teléfono", valor: formatearTelefono("4181234567") }]} />
            </SeccionTicket>
            <SeccionTicket titulo="Equipo">
              <DatosTicket
                datos={[
                  { etiqueta: "Equipo", valor: "Celular Samsung Galaxy A54, negro" },
                  { etiqueta: "Número de serie", valor: "R58T90ABCDE" },
                  { etiqueta: "Accesorios", valor: "Cargador, funda morada" },
                ]}
              />
            </SeccionTicket>
            <SeccionTicket titulo="Falla reportada">No carga y se calienta al conectarlo.</SeccionTicket>
            <SeccionTicket titulo="Entrega estimada">{formatearFecha("2026-12-06")}</SeccionTicket>
            <SeccionTicket titulo="Términos">
              Las reparaciones tienen garantía de 30 días a partir de la entrega. Conserva este ticket para recoger tu equipo.
            </SeccionTicket>
            <FirmaTicket />
          </HojaTicket>
        </Seccion>

        <Seccion id="iconos" titulo="Íconos">
          <div className="flex flex-wrap gap-3 text-texto-secundario">
            {["build_circle", "move_to_inbox", "troubleshoot", "request_quote", "build", "task_alt", "handshake", "cancel", "assignment_return", "smartphone", "laptop", "tablet", "search", "print"].map((nombre) => (
              <span key={nombre} className="flex w-24 flex-col items-center gap-1 rounded-md border border-borde bg-superficie p-2 text-xs">
                <Icono nombre={nombre} tamano="lg" className="text-texto" />
                {nombre}
              </span>
            ))}
          </div>
        </Seccion>
      </main>

      <BotonFlotante etiqueta="Nueva orden" icono="add" onClick={() => setModalAbierto(true)} />
    </div>
  );
}

export default function Galeria() {
  return (
    <ProveedorNotificaciones>
      <Contenido />
    </ProveedorNotificaciones>
  );
}

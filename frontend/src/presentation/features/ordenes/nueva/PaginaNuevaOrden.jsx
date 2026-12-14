// F1 — Nueva orden. Ruta /ordenes/nueva, permiso ordenes:crear.
// Dueño: front-flujo-ordenes. Documento del frontend 4.7 (F1) y tabla 6.8.
//
// Es la pantalla más usada: debe registrar una orden en menos de dos minutos.
// 1. Buscar al cliente por nombre o teléfono (o «Nuevo cliente»).
// 2. Elegir uno de sus equipos (o «Nuevo equipo», con el cliente ya fijado).
// 3. Datos de la orden (6.8).
// 4. Al guardar, va directo al ticket (F4) con el botón «Imprimir».
//
// «Nuevo cliente» y «Nuevo equipo» abren los modales de nueva/altasDesdeNuevaOrden.jsx
// y solo se ofrecen con los permisos clientes:crear y equipos:crear.

import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";

import {
  AccionesFormulario,
  Aviso,
  Boton,
  FilaCampos,
  Formulario,
  NotaObligatorios,
  SelectorConBusqueda,
  Tarjeta,
} from "../../../components/ui/index.js";
import { useCasosDeUso } from "../../../../composicion/ProveedorDeCasosDeUso.jsx";
import { FORMULARIO_NUEVA_ORDEN } from "../../../../domain/rules/formularios.js";
import { MENSAJES } from "../../../../domain/rules/controles.js";
import { campoDe, valoresIniciales } from "../../../../domain/rules/validar.js";
import { formatearTelefono } from "../../../../utils/formatos.js";
import CampoDeRegla from "../compartido/CampoDeRegla.jsx";
import { DESTINOS_DE_ERROR, clasificarError, mensajeDeError } from "../compartido/errores.js";
import { OPCIONES, opcionDeTecnico } from "../compartido/presentacion.js";
import { useCarga } from "../compartido/useCarga.js";
import { useSesion } from "../../autenticacion/sesion/ProveedorDeSesion.jsx";
import { useFormularioDeRegla } from "../compartido/useFormularioDeRegla.js";
import { ModalNuevoCliente, ModalNuevoEquipo } from "./altasDesdeNuevaOrden.jsx";

const definicion = (campo) => campoDe(FORMULARIO_NUEVA_ORDEN, campo);

/** Opción del selector de cliente (nombre y teléfono). */
export function opcionDeCliente(cliente) {
  return { valor: cliente.id, etiqueta: cliente.nombreCompleto, detalle: formatearTelefono(cliente.telefono) };
}

/** Opción del selector de equipo: marca, modelo y número de serie. */
export function opcionDeEquipo(equipo) {
  return { valor: String(equipo.id), etiqueta: `${equipo.marca} ${equipo.modelo} · ${equipo.numeroSerie}` };
}

/**
 * Opciones del selector de equipo: solo equipos del cliente elegido. El recién
 * creado aparece desde que la API lo devuelve, sin esperar a que la lista se
 * recargue, para que pueda quedar seleccionado.
 * @param {{valor: number}|null} cliente  Opción elegida.
 * @param {Object[]} lista        Equipos que devolvió la API.
 * @param {Object|null} reciente  Equipo creado desde «Nuevo equipo».
 */
export function opcionesDeEquipo(cliente, lista, reciente) {
  if (!cliente) return [];
  const todos = reciente && !lista.some((equipo) => equipo.id === reciente.id) ? [...lista, reciente] : lista;
  return todos.filter((equipo) => equipo.cliente.id === cliente.valor).map(opcionDeEquipo);
}

export default function PaginaNuevaOrden() {
  const { clientes, equipos, catalogo, usuarios, ordenes } = useCasosDeUso();
  const navegar = useNavigate();
  const forma = useFormularioDeRegla(FORMULARIO_NUEVA_ORDEN, valoresIniciales(FORMULARIO_NUEVA_ORDEN));
  const [cliente, setCliente] = useState(null);
  const [errorCliente, setErrorCliente] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [altaAbierta, setAltaAbierta] = useState(null); // "cliente" | "equipo" | null
  const [equipoReciente, setEquipoReciente] = useState(null);

  const accesorios = useCarga(() => catalogo.listarAccesorios(), []);
  // El técnico se asigna solo si la sesión tiene tecnicos:ver (permisos.md).
  const { puede } = useSesion();
  const verTecnicos = puede("tecnicos:ver");
  const puedeCrearClientes = puede("clientes:crear");
  const puedeCrearEquipos = puede("equipos:crear");
  const tecnicos = useCarga(
    () => (verTecnicos ? usuarios.listarTecnicos({ porPagina: 100 }) : Promise.resolve(null)),
    [verTecnicos],
  );
  const equiposDelCliente = useCarga(
    () => (cliente ? equipos.listarEquipos({ cliente: cliente.valor, porPagina: 100 }) : Promise.resolve(null)),
    [cliente?.valor],
  );

  const buscarClientes = useMemo(
    () => async (texto) => {
      const pagina = await clientes.listarClientes({ q: texto || undefined, porPagina: 10 });
      return pagina.items.map(opcionDeCliente);
    },
    [clientes],
  );

  function elegirCliente(opcion) {
    setCliente(opcion);
    setErrorCliente(null);
    forma.cambiar("equipo", "");
  }

  async function registrar() {
    const { valido, datos } = forma.validar();
    const sinCliente = !cliente;
    setErrorCliente(sinCliente ? MENSAJES.obligatorio() : null);
    if (!valido || sinCliente || enviando) return;
    setEnviando(true);
    try {
      const orden = await ordenes.crearOrden(datos);
      navegar(`/ordenes/${orden.folio}/ticket`, { state: { recienCreada: true } });
    } catch (error) {
      setEnviando(false);
      if (clasificarError(error) === DESTINOS_DE_ERROR.campos) {
        forma.ponerErroresDelServidor(error.errores, error.mensaje);
      } else {
        forma.setErrorGeneral(mensajeDeError(error));
      }
    }
  }

  const opcionesEquipo = opcionesDeEquipo(cliente, equiposDelCliente.datos?.items ?? [], equipoReciente);
  const clienteSinEquipos = cliente && equiposDelCliente.estado === "listo" && opcionesEquipo.length === 0;
  const errores = useMemo(() => ({ ...forma.errores, cliente: errorCliente ?? undefined }), [forma.errores, errorCliente]);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-texto">Nueva orden</h1>
        <p className="text-sm text-texto-secundario">Busca al cliente, elige su equipo y escribe lo que reporta.</p>
      </header>

      <Formulario alEnviar={registrar} errores={errores} errorGeneral={forma.errorGeneral} tituloError="No se pudo registrar la orden">
        <NotaObligatorios />

        <Tarjeta titulo="1. Cliente y equipo">
          <div className="flex flex-col gap-5">
            <SelectorConBusqueda
              etiqueta="Cliente"
              placeholder="Busca por nombre o teléfono"
              obligatorio
              valor={cliente}
              alCambiar={elegirCliente}
              buscar={buscarClientes}
              error={errorCliente ?? undefined}
              textoSinResultados="No encontramos clientes con ese nombre o teléfono."
              accionExtra={
                puedeCrearClientes
                  ? { etiqueta: "Nuevo cliente", icono: "person_add", alActivar: () => setAltaAbierta("cliente") }
                  : undefined
              }
            />

            <CampoDeRegla
              forma={forma}
              definicion={definicion("equipo")}
              opciones={opcionesEquipo}
              deshabilitado={!cliente || equiposDelCliente.estado === "cargando"}
              ayuda={
                !cliente
                  ? "Primero elige al cliente."
                  : equiposDelCliente.estado === "cargando"
                    ? "Cargando los equipos del cliente…"
                    : equiposDelCliente.estado === "error"
                      ? "No se pudieron cargar los equipos. Vuelve a elegir al cliente."
                      : undefined
              }
            />

            {clienteSinEquipos && (
              <Aviso variante="info" titulo="Este cliente no tiene equipos registrados">
                {puedeCrearEquipos ? "Regístralo con «Nuevo equipo»." : "Hay que registrar su equipo antes de crear la orden."}
              </Aviso>
            )}

            {cliente && puedeCrearEquipos && (
              <Boton variante="secundario" icono="add_circle" anchoAutomatico onClick={() => setAltaAbierta("equipo")} className="self-start">
                Nuevo equipo
              </Boton>
            )}
          </div>
        </Tarjeta>

        <Tarjeta titulo="2. Datos de la orden">
          <div className="flex flex-col gap-5">
            <CampoDeRegla forma={forma} definicion={definicion("fallaReportada")} />
            <FilaCampos>
              <CampoDeRegla forma={forma} definicion={definicion("categoriaFalla")} opciones={OPCIONES.categoriaFalla} />
              <CampoDeRegla forma={forma} definicion={definicion("fechaEntregaEstimada")} />
            </FilaCampos>
            <CampoDeRegla
              forma={forma}
              definicion={definicion("accesorios")}
              opciones={(accesorios.datos ?? []).map((accesorio) => ({ valor: accesorio.id, etiqueta: accesorio.nombre }))}
              ayuda={accesorios.estado === "error" ? "No se pudo cargar la lista de accesorios." : undefined}
            />
            <CampoDeRegla forma={forma} definicion={definicion("otrosAccesorios")} />
            <CampoDeRegla forma={forma} definicion={definicion("prioridad")} opciones={OPCIONES.prioridad} />
            {verTecnicos && (
              <CampoDeRegla
                forma={forma}
                definicion={definicion("tecnico")}
                opciones={(tecnicos.datos?.items ?? []).map(opcionDeTecnico)}
                ayuda={tecnicos.estado === "error" ? "No se pudo cargar la lista de técnicos. Puedes asignarlo después." : undefined}
              />
            )}
          </div>
        </Tarjeta>

        <AccionesFormulario>
          <Boton como={Link} to="/ordenes" variante="secundario">
            Cancelar
          </Boton>
          <Boton type="submit" icono="receipt_long" cargando={enviando} textoCargando="Registrando…">
            Registrar orden
          </Boton>
        </AccionesFormulario>
      </Formulario>

      {puedeCrearClientes && (
        <ModalNuevoCliente
          abierto={altaAbierta === "cliente"}
          alCerrar={() => setAltaAbierta(null)}
          alGuardar={(nuevo) => {
            setAltaAbierta(null);
            elegirCliente(opcionDeCliente(nuevo));
          }}
        />
      )}
      {puedeCrearEquipos && (
        <ModalNuevoEquipo
          abierto={altaAbierta === "equipo"}
          cliente={cliente}
          alCerrar={() => setAltaAbierta(null)}
          alGuardar={(nuevo) => {
            setAltaAbierta(null);
            setEquipoReciente(nuevo);
            forma.cambiar("equipo", String(nuevo.id));
            equiposDelCliente.recargar();
          }}
        />
      )}
    </div>
  );
}

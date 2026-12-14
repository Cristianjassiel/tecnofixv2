// Montaje mínimo para las pruebas de CRUD. Dueño: front-crud.
//
// El proyecto no tiene un DOM de pruebas. Para ejercitar los componentes reales se
// guardan sus hooks aquí y se accionan las props que entregan a la tabla, al
// formulario y a la confirmación. Los demás componentes siguen usando React.
// Cada archivo de prueba lo activa así:
//   vi.mock("react", async (importOriginal) => (await import("./hooksDePrueba.js")).conMontaje(await importOriginal()));

import { Children, isValidElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";

import { Boton, ConfirmarAccion, Formulario, Tabla } from "../../components/ui/index.js";
import { PaginaCrud } from "./CrudModule.jsx";
import { montaje } from "./hooksDePrueba.js";

export function buscar(nodo, tipo) {
  if (!isValidElement(nodo)) return null;
  if (nodo.type === tipo) return nodo;
  for (const hijo of Children.toArray(nodo.props.children)) {
    const hallado = buscar(hijo, tipo);
    if (hallado) return hallado;
  }
  return null;
}

/** Monta un componente con sus hooks guardados. No ejecuta los de sus hijos. */
export function montarComponente(Componente, props, casosDeUso) {
  const estado = { celdas: [], efectos: [], indice: 0, casos: casosDeUso };
  const pintar = () => {
    let arbol;
    do {
      Object.assign(estado, { indice: 0, efectos: [] });
      montaje.activo = estado;
      try { arbol = Componente(props); } finally { montaje.activo = null; }
      for (const efecto of estado.efectos) efecto();
    } while (estado.efectos.length);
    return arbol;
  };
  const asentar = async () => {
    for (let i = 0; i < 5; i += 1) { pintar(); await new Promise((listo) => { setTimeout(listo, 0); }); }
  };
  return { pintar, asentar, html: () => renderToStaticMarkup(<MemoryRouter>{pintar()}</MemoryRouter>) };
}

/** Monta PaginaCrud y acciona las props que entrega a sus componentes. */
export function montarPagina(casosDeUso, props) {
  const { pintar, asentar, html } = montarComponente(PaginaCrud, props, casosDeUso);
  const tabla = () => buscar(pintar(), Tabla).props;
  return {
    pintar,
    asentar,
    html,
    filas: () => tabla().filas,
    accion: async (fila, nombre) => { await tabla().acciones(fila).props[nombre](); await asentar(); },
    confirmacion: () => buscar(pintar(), ConfirmarAccion).props,
    confirmar: async () => { await buscar(pintar(), ConfirmarAccion).props.alConfirmar(); await asentar(); },
    formulario: () => buscar(pintar(), Formulario)?.props,
    valores: () => buscar(pintar(), Formulario).props.children.props.valores,
    abrirCrear: async () => { buscar(pintar(), Boton).props.onClick(); await asentar(); },
    formularioDeRecurso: () => buscar(pintar(), Formulario).props.children.props,
    elegirCliente: (opcion) => buscar(pintar(), Formulario).props.children.props.alElegirCliente(opcion),
    escribir: (campo, valor) => buscar(pintar(), Formulario).props.children.props.alCambiar(campo, valor),
    enviar: async () => { await buscar(pintar(), Formulario).props.alEnviar(); await asentar(); },
  };
}

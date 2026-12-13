// Búsqueda avanzada de F2: los filtros de la tabla 6.19 (menos «q», que va en la
// barra de búsqueda). Dueño: front-flujo-ordenes.

import { useEffect } from "react";

import { AccionesFormulario, Boton, FilaCampos, Formulario } from "../../../components/ui/index.js";
import { FORMULARIO_FILTROS_ORDENES } from "../../../../domain/rules/formularios.js";
import { campoDe } from "../../../../domain/rules/validar.js";
import CampoDeRegla from "../compartido/CampoDeRegla.jsx";
import { OPCIONES, opcionDeTecnico } from "../compartido/presentacion.js";
import { useFormularioDeRegla } from "../compartido/useFormularioDeRegla.js";

export const CAMPOS_DEL_PANEL = Object.freeze(["estado", "tecnico", "prioridad", "desde", "hasta"]);

/** Valores del formulario a partir de los filtros de la dirección. */
export function valoresDelPanel(filtros) {
  return {
    estado: [...filtros.estado],
    tecnico: filtros.tecnico ? String(filtros.tecnico) : "",
    prioridad: filtros.prioridad ?? "",
    desde: filtros.desde ?? "",
    hasta: filtros.hasta ?? "",
  };
}

const definicion = (campo) => campoDe(FORMULARIO_FILTROS_ORDENES, campo);

/**
 * @param {Object} props
 * @param {Object} props.filtros    Filtros actuales (de la dirección).
 * @param {boolean} props.verTecnicos  Si la sesión tiene tecnicos:ver: solo entonces va el filtro de técnico.
 * @param {Array} props.tecnicos  Técnicos de la API (vacío mientras cargan).
 * @param {boolean} [props.errorTecnicos]  La lista de técnicos no se pudo cargar.
 * @param {(cambios: Object) => void} props.alAplicar
 * @param {() => void} props.alLimpiar
 */
export default function PanelFiltros({ filtros, verTecnicos, tecnicos = [], errorTecnicos = false, alAplicar, alLimpiar }) {
  const forma = useFormularioDeRegla(FORMULARIO_FILTROS_ORDENES, valoresDelPanel(filtros));
  const clave = JSON.stringify(valoresDelPanel(filtros));
  const { reiniciar } = forma;

  // Si los filtros cambian desde fuera (un atajo, un enlace), el panel los refleja.
  useEffect(() => {
    reiniciar(JSON.parse(clave));
  }, [clave, reiniciar]);

  function aplicar() {
    const { valido, datos } = forma.validar({ soloEstos: CAMPOS_DEL_PANEL });
    if (!valido) return;
    alAplicar({
      estado: datos.estado ?? [],
      tecnico: datos.tecnico ?? null,
      prioridad: datos.prioridad ?? null,
      desde: datos.desde ?? null,
      hasta: datos.hasta ?? null,
    });
  }

  return (
    <Formulario alEnviar={aplicar} errores={forma.errores} errorGeneral={forma.errorGeneral} tituloError="Revisa los filtros">
      <CampoDeRegla forma={forma} definicion={definicion("estado")} opciones={OPCIONES.estado} />
      <FilaCampos columnas={verTecnicos ? 2 : 1}>
        {verTecnicos && (
          <CampoDeRegla
            forma={forma}
            definicion={definicion("tecnico")}
            opciones={tecnicos.map(opcionDeTecnico)}
            ayuda={errorTecnicos ? "No se pudo cargar la lista de técnicos." : undefined}
          />
        )}
        <CampoDeRegla forma={forma} definicion={definicion("prioridad")} opciones={OPCIONES.prioridad} />
      </FilaCampos>
      <FilaCampos>
        <CampoDeRegla forma={forma} definicion={definicion("desde")} />
        <CampoDeRegla forma={forma} definicion={definicion("hasta")} />
      </FilaCampos>
      <AccionesFormulario>
        <Boton variante="secundario" onClick={alLimpiar}>
          Limpiar filtros
        </Boton>
        <Boton type="submit" icono="filter_list">
          Aplicar filtros
        </Boton>
      </AccionesFormulario>
    </Formulario>
  );
}

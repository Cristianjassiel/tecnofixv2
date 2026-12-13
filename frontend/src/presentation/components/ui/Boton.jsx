// Botón. Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/boton.md
//
// Variantes: primario, secundario (contorno), peligro y fantasma.
// En pantallas pequeñas ocupa todo el ancho, salvo con «anchoAutomatico» o «soloIcono».
// «como» permite dibujarlo como enlace (por ejemplo, el Link del router) con el mismo estilo.

import { Puntos } from "./Cargando.jsx";
import Icono from "./Icono.jsx";
import { clases } from "./clases.js";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-md font-semibold whitespace-nowrap select-none " +
  "transition-colors disabled:cursor-not-allowed aria-disabled:cursor-not-allowed";

const VARIANTES = {
  primario:
    "bg-primario text-texto-invertido hover:bg-primario-hover active:bg-primario-hover " +
    "disabled:bg-neutral-suave disabled:text-texto-deshabilitado",
  secundario:
    "border border-borde-fuerte bg-superficie text-texto hover:border-primario hover:bg-primario-suave hover:text-primario " +
    "disabled:border-borde disabled:bg-neutral-suave disabled:text-texto-deshabilitado",
  peligro:
    "bg-peligro text-texto-invertido hover:bg-peligro-fuerte active:bg-peligro-fuerte " +
    "disabled:bg-neutral-suave disabled:text-texto-deshabilitado",
  fantasma:
    "bg-transparent text-primario hover:bg-primario-suave active:bg-primario-suave " +
    "disabled:bg-transparent disabled:text-texto-deshabilitado",
};

const TAMANOS = {
  sm: "min-h-8 px-3 text-sm",
  md: "min-h-(--alto-control) px-4 text-sm",
  lg: "min-h-12 px-6 text-base",
};

const TAMANOS_SOLO_ICONO = {
  sm: "size-8",
  md: "size-(--alto-control)",
  lg: "size-12",
};

/** Clases del botón, para quien necesite el estilo sin el componente. */
export function clasesBoton({ variante = "primario", tamano = "md", soloIcono = false, anchoAutomatico = false } = {}) {
  return clases(
    BASE,
    VARIANTES[variante] ?? VARIANTES.primario,
    soloIcono ? TAMANOS_SOLO_ICONO[tamano] : TAMANOS[tamano],
    !soloIcono && !anchoAutomatico && "w-full md:w-auto",
  );
}

export default function Boton({
  variante = "primario",
  tamano = "md",
  icono,
  iconoFinal,
  cargando = false,
  textoCargando,
  soloIcono = false,
  etiqueta,
  anchoAutomatico = false,
  como,
  type,
  disabled,
  className,
  children,
  ...resto
}) {
  const Componente = como ?? "button";
  const esBoton = Componente === "button";
  const inactivo = disabled || cargando;

  const propiedades = esBoton
    ? { type: type ?? "button", disabled: inactivo }
    : { "aria-disabled": inactivo ? "true" : undefined };

  return (
    <Componente
      {...propiedades}
      aria-busy={cargando ? "true" : undefined}
      aria-label={soloIcono ? etiqueta : undefined}
      title={soloIcono ? etiqueta : undefined}
      className={clases(clasesBoton({ variante, tamano, soloIcono, anchoAutomatico }), className)}
      {...resto}
    >
      {cargando ? <Puntos /> : icono && <Icono nombre={icono} tamano={tamano === "lg" ? "lg" : "md"} />}
      {!soloIcono && <span>{cargando && textoCargando ? textoCargando : children}</span>}
      {cargando && soloIcono && <span className="sr-only">{textoCargando ?? "Cargando…"}</span>}
      {!cargando && !soloIcono && iconoFinal && <Icono nombre={iconoFinal} />}
    </Componente>
  );
}

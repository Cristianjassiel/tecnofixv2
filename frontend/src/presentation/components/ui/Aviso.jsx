// Aviso en línea (éxito, advertencia, peligro, información). Dueño: front-diseno-ui.
// Ficha: docs/frontend/componentes/aviso.md
//
// Siempre lleva ícono y texto. Los de peligro se anuncian de inmediato
// (role="alert"); los demás, con cortesía (role="status").

import Icono from "./Icono.jsx";
import { clases } from "./clases.js";

const VARIANTES = {
  exito: { clases: "border-exito bg-exito-suave text-exito-fuerte", icono: "check_circle" },
  advertencia: { clases: "border-advertencia bg-advertencia-suave text-advertencia-fuerte", icono: "warning" },
  peligro: { clases: "border-peligro bg-peligro-suave text-peligro-fuerte", icono: "error" },
  info: { clases: "border-info bg-info-suave text-info-fuerte", icono: "info" },
};

export default function Aviso({ variante = "info", titulo, icono, accion, children, className }) {
  const estilo = VARIANTES[variante] ?? VARIANTES.info;
  return (
    <div
      role={variante === "peligro" ? "alert" : "status"}
      className={clases("flex gap-3 rounded-lg border-l-4 px-4 py-3", estilo.clases, className)}
    >
      <Icono nombre={icono ?? estilo.icono} className="mt-0.5" relleno />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {titulo && <p className="font-semibold">{titulo}</p>}
        {children && <div className="text-sm">{children}</div>}
        {accion && <div className="mt-2">{accion}</div>}
      </div>
    </div>
  );
}

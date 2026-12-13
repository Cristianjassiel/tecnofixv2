// Campo de archivo con vista previa (control «archivo», M9, tabla 6.16).
// Dueño: front-diseno-ui. Ficha: docs/frontend/componentes/campo-archivo.md
//
// - El límite de tamaño y los formatos los valida la regla del arquitecto; aquí
//   solo se muestran como ayuda y llega el «error» ya redactado.
// - Se puede elegir con el teclado (Tab y Enter o Espacio), con clic o arrastrando.
// - Con «captura» el celular ofrece la cámara directamente.
// valor: File o null. alCambiar(File | null).

import { useEffect, useId, useRef, useState } from "react";

import { formatearTamanoArchivo } from "../../../../utils/formatos.js";
import Boton from "../Boton.jsx";
import { MarcaObligatorio, MensajeError, TextoAyuda, idsDescripcion } from "../EnvolturaCampo.jsx";
import Icono from "../Icono.jsx";
import { clases } from "../clases.js";

export default function CampoArchivo({
  etiqueta = "Foto",
  nombre,
  valor = null,
  alCambiar,
  aceptar = "image/jpeg,image/png",
  descripcionFormatos = "JPG o PNG",
  tamanoMaximo = 5 * 1024 * 1024,
  obligatorio = false,
  ayuda,
  error,
  captura,
  disabled = false,
  className,
}) {
  const id = useId();
  const entrada = useRef(null);
  const [vistaPrevia, setVistaPrevia] = useState(null);
  const [arrastrando, setArrastrando] = useState(false);

  useEffect(() => {
    if (!valor || !valor.type?.startsWith("image/")) {
      setVistaPrevia(null);
      return undefined;
    }
    const direccion = URL.createObjectURL(valor);
    setVistaPrevia(direccion);
    return () => URL.revokeObjectURL(direccion);
  }, [valor]);

  useEffect(() => {
    if (!valor && entrada.current) entrada.current.value = "";
  }, [valor]);

  const requisitos = `${descripcionFormatos}, hasta ${formatearTamanoArchivo(tamanoMaximo)}.`;
  const descripcion = idsDescripcion(id, { ayuda, error, extra: `${id}-requisitos` });

  return (
    <div className={clases("flex flex-col gap-1.5", className)}>
      <span id={`${id}-etiqueta`} className="text-sm font-semibold text-texto">
        {etiqueta}
        {obligatorio && <MarcaObligatorio />}
      </span>

      <input
        ref={entrada}
        id={id}
        type="file"
        name={nombre}
        accept={aceptar}
        capture={captura}
        disabled={disabled}
        aria-labelledby={`${id}-etiqueta`}
        aria-describedby={descripcion}
        aria-invalid={error ? "true" : undefined}
        aria-required={obligatorio || undefined}
        onChange={(evento) => alCambiar?.(evento.target.files?.[0] ?? null)}
        className="peer sr-only"
      />

      {valor ? (
        <div className="peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-foco flex flex-col gap-3 rounded-lg border border-borde-fuerte bg-superficie p-3 md:flex-row md:items-center">
          {vistaPrevia ? (
            <img
              src={vistaPrevia}
              alt={`Vista previa de ${valor.name}`}
              className="h-40 w-full rounded-md bg-fondo object-contain md:h-24 md:w-32"
            />
          ) : (
            <span className="flex h-24 w-full items-center justify-center rounded-md bg-fondo text-texto-secundario md:w-32">
              <Icono nombre="image" tamano="xl" />
            </span>
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="truncate font-semibold text-texto">{valor.name}</p>
            <p className="text-sm text-texto-secundario">{formatearTamanoArchivo(valor.size)}</p>
          </div>
          <div className="flex flex-col gap-2 md:flex-row">
            <Boton variante="secundario" tamano="sm" icono="upload" onClick={() => entrada.current?.click()} disabled={disabled}>
              Cambiar foto
            </Boton>
            <Boton variante="fantasma" tamano="sm" icono="delete" onClick={() => alCambiar?.(null)} disabled={disabled}>
              Quitar
            </Boton>
          </div>
        </div>
      ) : (
        <label
          htmlFor={id}
          onDragOver={(evento) => {
            evento.preventDefault();
            if (!disabled) setArrastrando(true);
          }}
          onDragLeave={() => setArrastrando(false)}
          onDrop={(evento) => {
            evento.preventDefault();
            setArrastrando(false);
            if (!disabled) alCambiar?.(evento.dataTransfer.files?.[0] ?? null);
          }}
          className={clases(
            "flex flex-col items-center gap-2 rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors",
            "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-foco",
            disabled
              ? "cursor-not-allowed border-borde bg-neutral-suave text-texto-deshabilitado"
              : arrastrando
                ? "cursor-pointer border-primario bg-primario-suave text-primario"
                : error
                  ? "cursor-pointer border-peligro bg-superficie text-texto hover:bg-fondo"
                  : "cursor-pointer border-borde-fuerte bg-superficie text-texto hover:border-primario hover:bg-primario-suave",
          )}
        >
          <Icono nombre="add_a_photo" tamano="xl" className={disabled ? undefined : "text-primario"} />
          <span className="font-semibold">
            <span className="md:hidden">Toca para elegir o tomar una foto</span>
            <span className="hidden md:inline">Elige una foto o arrástrala aquí</span>
          </span>
        </label>
      )}

      <p id={`${id}-requisitos`} className="text-sm text-texto-secundario">
        {requisitos}
      </p>
      <MensajeError id={`${id}-error`}>{error}</MensajeError>
      <TextoAyuda id={`${id}-ayuda`}>{ayuda}</TextoAyuda>
    </div>
  );
}

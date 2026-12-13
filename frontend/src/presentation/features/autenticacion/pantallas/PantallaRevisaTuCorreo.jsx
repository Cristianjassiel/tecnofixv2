// P3 — Recuperar contraseña: revisa tu correo (/recuperar/enviado).
// Dueño: front-autenticacion. Sin endpoint.
// Siempre dice lo mismo, exista o no el correo (frontend 4.1): no recibe datos
// de P2 y no depende de lo que respondió la API.

import { Link } from "react-router";

import { AccionesFormulario, Aviso, Boton } from "../../../components/ui/index.js";
import { RUTA_INICIAR_SESION } from "../sesion/rutaDeRegreso.js";
import TarjetaDeAcceso from "./TarjetaDeAcceso.jsx";

/** Texto fijo de 4.1. */
export const MENSAJE_REVISA_TU_CORREO = "Si el correo está registrado, te enviamos un enlace";

export default function PantallaRevisaTuCorreo() {
  return (
    <TarjetaDeAcceso titulo="Revisa tu correo">
      <div className="flex flex-col gap-5">
        <Aviso variante="info" icono="mark_email_read">
          {MENSAJE_REVISA_TU_CORREO}.
        </Aviso>
        <p className="text-sm text-texto-secundario">
          Si no lo ves en unos minutos, revisa la carpeta de correo no deseado o pide otro.
        </p>
        <AccionesFormulario>
          <Boton como={Link} to="/recuperar" variante="secundario" icono="refresh">
            Pedir otro enlace
          </Boton>
          <Boton como={Link} to={RUTA_INICIAR_SESION} icono="login">
            Volver a iniciar sesión
          </Boton>
        </AccionesFormulario>
      </div>
    </TarjetaDeAcceso>
  );
}

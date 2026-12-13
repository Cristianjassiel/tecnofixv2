// P5 — Recuperar contraseña: listo (/recuperar/listo). Dueño: front-autenticacion.
// Sin endpoint. El cambio no abre sesión: la persona entra con su nueva contraseña.

import { Link } from "react-router";

import { Aviso, Boton } from "../../../components/ui/index.js";
import { RUTA_INICIAR_SESION } from "../sesion/rutaDeRegreso.js";
import TarjetaDeAcceso from "./TarjetaDeAcceso.jsx";

export default function PantallaContrasenaLista() {
  return (
    <TarjetaDeAcceso titulo="Listo">
      <div className="flex flex-col gap-5">
        <Aviso variante="exito">Tu contraseña cambió. Ya puedes iniciar sesión con ella.</Aviso>
        <Boton como={Link} to={RUTA_INICIAR_SESION} icono="login" anchoAutomatico className="w-full">
          Iniciar sesión
        </Boton>
      </div>
    </TarjetaDeAcceso>
  );
}

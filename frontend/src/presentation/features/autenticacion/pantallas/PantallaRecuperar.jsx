// P2 — Recuperar contraseña: pedir correo (/recuperar). Dueño: front-autenticacion.
// Formulario 6.2. Endpoint: auth/recuperar (siempre 204, exista o no el correo).
// Al terminar va a P3, que dice lo mismo en los dos casos: no se pasa el
// correo ni ninguna pista de si existe.

import { useState } from "react";
import { Link, useNavigate } from "react-router";

import { FORMULARIO_RECUPERAR } from "../../../../domain/rules/formularios.js";
import { useCasosDeUso } from "../../../../composicion/ProveedorDeCasosDeUso.jsx";
import { AccionesFormulario, Boton, CampoTexto, Formulario } from "../../../components/ui/index.js";
import { interpretarErrorDeRecuperacion } from "../logica/errores.js";
import { useFormularioDeAcceso } from "../logica/useFormularioDeAcceso.js";
import { RUTA_INICIAR_SESION } from "../sesion/rutaDeRegreso.js";
import TarjetaDeAcceso from "./TarjetaDeAcceso.jsx";

export const RUTA_RECUPERAR_ENVIADO = "/recuperar/enviado";

export default function PantallaRecuperar() {
  const { sesion: casosDeSesion } = useCasosDeUso();
  const navegar = useNavigate();
  const formulario = useFormularioDeAcceso(FORMULARIO_RECUPERAR);
  const [enviando, setEnviando] = useState(false);

  async function alEnviar() {
    if (enviando) return;
    const { valido, datos } = formulario.validar();
    if (!valido) return;
    setEnviando(true);
    try {
      await casosDeSesion.pedirRecuperacion(datos);
      navegar(RUTA_RECUPERAR_ENVIADO);
    } catch (error) {
      const resultado = interpretarErrorDeRecuperacion(error);
      formulario.setErrores(resultado.errores);
      formulario.setErrorGeneral(resultado.errorGeneral);
      setEnviando(false);
    }
  }

  return (
    <TarjetaDeAcceso
      titulo="Recuperar contraseña"
      descripcion="Escribe el correo de tu cuenta."
    >
      <Formulario
        alEnviar={alEnviar}
        errores={formulario.errores}
        errorGeneral={formulario.errorGeneral}
        tituloError="No pudimos enviar el enlace"
        aria-label="Recuperar contraseña"
      >
        <CampoTexto {...formulario.campo("correo")} autoFocus />
        <AccionesFormulario>
          <Boton como={Link} to={RUTA_INICIAR_SESION} variante="secundario" icono="arrow_back">
            Volver a iniciar sesión
          </Boton>
          <Boton type="submit" icono="mail" cargando={enviando} textoCargando="Enviando…">
            Enviar enlace
          </Boton>
        </AccionesFormulario>
      </Formulario>
    </TarjetaDeAcceso>
  );
}

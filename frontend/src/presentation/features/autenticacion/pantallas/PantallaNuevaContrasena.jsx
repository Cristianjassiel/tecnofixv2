// P4 — Recuperar contraseña: nueva contraseña (/recuperar/:uid/:token).
// Dueño: front-autenticacion. Formulario 6.3. Endpoint: auth/recuperar/confirmar.
//
// - Valida con la regla 6.3 (mínimo 8, no solo números, las dos iguales).
// - Los errores de los validadores de Django (común, parecida al usuario)
//   llegan en errores.contrasena y se muestran en el campo.
// - Un enlace inválido, usado o vencido (errores.token) se explica y se ofrece
//   pedir otro. No se depende del plazo de vencimiento: lo decide el backend.

import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { FORMULARIO_NUEVA_CONTRASENA } from "../../../../domain/rules/formularios.js";
import { useCasosDeUso } from "../../../../composicion/ProveedorDeCasosDeUso.jsx";
import { AccionesFormulario, Aviso, Boton, CampoTexto, Formulario } from "../../../components/ui/index.js";
import { interpretarErrorDeNuevaContrasena } from "../logica/errores.js";
import { useFormularioDeAcceso } from "../logica/useFormularioDeAcceso.js";
import TarjetaDeAcceso from "./TarjetaDeAcceso.jsx";

export const RUTA_RECUPERAR_LISTO = "/recuperar/listo";

/** Aviso del enlace que ya no sirve, con la acción de pedir otro. */
export function EnlaceInvalido({ mensaje }) {
  return (
    <TarjetaDeAcceso titulo="El enlace ya no sirve">
      <div className="flex flex-col gap-5">
        <Aviso variante="advertencia" icono="link_off">
          {mensaje}
        </Aviso>
        <AccionesFormulario>
          <Boton como={Link} to="/login" variante="secundario" icono="login">
            Volver a iniciar sesión
          </Boton>
          <Boton como={Link} to="/recuperar" icono="mail">
            Pedir un enlace nuevo
          </Boton>
        </AccionesFormulario>
      </div>
    </TarjetaDeAcceso>
  );
}

export default function PantallaNuevaContrasena() {
  const { uid, token } = useParams();
  const { sesion: casosDeSesion } = useCasosDeUso();
  const navegar = useNavigate();
  const formulario = useFormularioDeAcceso(FORMULARIO_NUEVA_CONTRASENA);
  const [enviando, setEnviando] = useState(false);
  const [enlaceInvalido, setEnlaceInvalido] = useState(null);

  if (enlaceInvalido) return <EnlaceInvalido mensaje={enlaceInvalido} />;

  async function alEnviar() {
    if (enviando) return;
    const { valido, datos } = formulario.validar();
    if (!valido) return;
    setEnviando(true);
    try {
      await casosDeSesion.confirmarRecuperacion({ uid, token, ...datos });
      // replace: el enlace ya no sirve; «atrás» no debe volver a él.
      navegar(RUTA_RECUPERAR_LISTO, { replace: true });
    } catch (error) {
      const resultado = interpretarErrorDeNuevaContrasena(error);
      if (resultado.enlaceInvalido) {
        setEnlaceInvalido(resultado.enlaceInvalido);
        return;
      }
      formulario.setErrores(resultado.errores);
      formulario.setErrorGeneral(resultado.errorGeneral);
      setEnviando(false);
    }
  }

  return (
    <TarjetaDeAcceso titulo="Crea una nueva contraseña">
      <Formulario
        alEnviar={alEnviar}
        errores={formulario.errores}
        errorGeneral={formulario.errorGeneral}
        tituloError="No pudimos cambiar tu contraseña"
        aria-label="Nueva contraseña"
      >
        <CampoTexto {...formulario.campo("contrasena")} autoFocus />
        <CampoTexto {...formulario.campo("confirmarContrasena")} />
        <Boton type="submit" icono="key" cargando={enviando} textoCargando="Guardando…" anchoAutomatico className="w-full">
          Guardar contraseña
        </Boton>
      </Formulario>
    </TarjetaDeAcceso>
  );
}

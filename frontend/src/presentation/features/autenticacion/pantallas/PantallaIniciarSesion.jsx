// P1 — Iniciar sesión (/login). Dueño: front-autenticacion.
// Formulario 6.1. Endpoints: auth/csrf (lo pide el cliente HTTP) y auth/login.
//
// - Un 401 muestra siempre «Usuario o contraseña incorrectos.», sin decir qué falló.
// - Un 429 muestra «Demasiados intentos. Intenta de nuevo en {minutos} min.» con
//   la cuenta regresiva de reintentarEn y deshabilita el envío hasta que termine.
// - Mientras envía, el botón queda deshabilitado; el foco va al primer campo con error.
// - Con sesión, va a la ruta de regreso o a «/» (Navegación resuelve el inicio por rol).

import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router";

import { MENSAJES_ERROR } from "../../../../domain/entidades/errores.js";
import { FORMULARIO_INICIAR_SESION } from "../../../../domain/rules/formularios.js";
import { Aviso, Boton, CampoTexto, Formulario } from "../../../components/ui/index.js";
import { CargandoSesion } from "../guards/Guards.jsx";
import { interpretarErrorDeInicioDeSesion, mensajeDeBloqueo } from "../logica/errores.js";
import { useCuentaRegresiva } from "../logica/useCuentaRegresiva.js";
import { useFormularioDeAcceso } from "../logica/useFormularioDeAcceso.js";
import { MOTIVOS_SIN_SESION } from "../sesion/almacenDeSesion.js";
import { useSesion } from "../sesion/ProveedorDeSesion.jsx";
import { destinoTrasIniciarSesion } from "../sesion/rutaDeRegreso.js";
import TarjetaDeAcceso from "./TarjetaDeAcceso.jsx";

export const RUTA_RECUPERAR = "/recuperar";

export default function PantallaIniciarSesion() {
  const sesion = useSesion();
  const ubicacion = useLocation();
  const formulario = useFormularioDeAcceso(FORMULARIO_INICIAR_SESION);
  const [enviando, setEnviando] = useState(false);
  const [bloqueadoHasta, setBloqueadoHasta] = useState(null);
  const segundosDeBloqueo = useCuentaRegresiva(bloqueadoHasta);
  const bloqueado = segundosDeBloqueo > 0;

  if (sesion.cargando) return <CargandoSesion />;
  if (sesion.conSesion) return <Navigate to={destinoTrasIniciarSesion(ubicacion.search)} replace />;

  async function alEnviar() {
    if (enviando || bloqueado) return;
    const { valido, datos } = formulario.validar();
    if (!valido) return;
    setEnviando(true);
    try {
      await sesion.iniciarSesion(datos);
      // Con la sesión lista, este componente se vuelve a dibujar y navega.
    } catch (error) {
      const resultado = interpretarErrorDeInicioDeSesion(error, Date.now());
      formulario.setErrores(resultado.errores);
      formulario.setErrorGeneral(resultado.errorGeneral);
      if (resultado.limpiarContrasena) formulario.setValores((v) => ({ ...v, contrasena: "" }));
      if (resultado.bloqueadoHasta) setBloqueadoHasta(resultado.bloqueadoHasta);
      setEnviando(false);
    }
  }

  return (
    <TarjetaDeAcceso titulo="Iniciar sesión" descripcion="Entra con tu usuario o tu correo.">
      <Formulario
        alEnviar={alEnviar}
        errores={formulario.errores}
        errorGeneral={bloqueado ? null : formulario.errorGeneral}
        tituloError="No pudiste entrar"
        aria-label="Iniciar sesión"
      >
        {sesion.motivo === MOTIVOS_SIN_SESION.vencida && !formulario.errorGeneral && !bloqueado && (
          <Aviso variante="info">{MENSAJES_ERROR.SESION_EXPIRADA}</Aviso>
        )}
        {bloqueado && (
          <Aviso variante="advertencia" icono="lock_clock">
            {mensajeDeBloqueo(segundosDeBloqueo)}
          </Aviso>
        )}
        <CampoTexto {...formulario.campo("usuario")} autoFocus />
        <CampoTexto {...formulario.campo("contrasena")} />
        <Boton
          type="submit"
          icono="login"
          cargando={enviando}
          textoCargando="Entrando…"
          disabled={bloqueado}
          anchoAutomatico
          className="w-full"
        >
          Iniciar sesión
        </Boton>
        <Boton como={Link} to={RUTA_RECUPERAR} variante="fantasma" anchoAutomatico className="w-full">
          ¿Olvidaste tu contraseña?
        </Boton>
      </Formulario>
    </TarjetaDeAcceso>
  );
}

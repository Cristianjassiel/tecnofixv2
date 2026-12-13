// Manifiesto de las pantallas públicas P1 a P5 (frontend 4.1). Dueño: front-autenticacion.
// Lo registra Navegación en el router, dentro de LayoutPublico (frontend 9).
//
// Cada entrada:
//   id            identificador del catálogo (4.1)
//   nombre        nombre de la pantalla
//   ruta          ruta del router (las de dos segmentos no chocan con /recuperar/:uid/:token)
//   layout        "publico" → LayoutPublico
//   requiereSesion false: se abren sin sesión y SIN GuardSesion
//   permiso       null: no piden permiso
//   componente    la pantalla (exportación por defecto del archivo)
//
// P1 ya resuelve sola el caso «con sesión»: va a la ruta de regreso o a «/».
// Las de recuperar se pueden abrir con o sin sesión.

import PantallaContrasenaLista from "./pantallas/PantallaContrasenaLista.jsx";
import PantallaIniciarSesion from "./pantallas/PantallaIniciarSesion.jsx";
import PantallaNuevaContrasena from "./pantallas/PantallaNuevaContrasena.jsx";
import PantallaRecuperar from "./pantallas/PantallaRecuperar.jsx";
import PantallaRevisaTuCorreo from "./pantallas/PantallaRevisaTuCorreo.jsx";

export const RUTAS_AUTENTICACION = Object.freeze([
  {
    id: "P1",
    nombre: "Iniciar sesión",
    ruta: "/login",
    layout: "publico",
    requiereSesion: false,
    permiso: null,
    componente: PantallaIniciarSesion,
  },
  {
    id: "P2",
    nombre: "Recuperar contraseña: pedir correo",
    ruta: "/recuperar",
    layout: "publico",
    requiereSesion: false,
    permiso: null,
    componente: PantallaRecuperar,
  },
  {
    id: "P3",
    nombre: "Recuperar contraseña: revisa tu correo",
    ruta: "/recuperar/enviado",
    layout: "publico",
    requiereSesion: false,
    permiso: null,
    componente: PantallaRevisaTuCorreo,
  },
  {
    id: "P4",
    nombre: "Recuperar contraseña: nueva contraseña",
    ruta: "/recuperar/:uid/:token",
    layout: "publico",
    requiereSesion: false,
    permiso: null,
    componente: PantallaNuevaContrasena,
  },
  {
    id: "P5",
    nombre: "Recuperar contraseña: listo",
    ruta: "/recuperar/listo",
    layout: "publico",
    requiereSesion: false,
    permiso: null,
    componente: PantallaContrasenaLista,
  },
].map(Object.freeze));

export default RUTAS_AUTENTICACION;

// Sesión y recuperación de contraseña (técnico 8.1 a 8.4; contratos.md 5.1).
// Dueño: front-integrador-api.
//
// La sesión es la cookie httpOnly de Django: aquí no se lee ni se guarda nada.
// El 401 del inicio de sesión (CREDENCIALES_INVALIDAS) llega tal cual a la
// pantalla; el de los demás endpoints (SESION_EXPIRADA) lo avisan los casos de uso.

const BASE = "/api/auth/";

export function crearRepositoriosDeSesion(cliente) {
  return {
    sesion: {
      iniciarSesion: async (credenciales) => cliente.post(`${BASE}login/`, credenciales),
      cerrarSesion: async () => cliente.post(`${BASE}logout/`),
      obtenerSesion: async () => cliente.get(`${BASE}me/`),
      pedirRecuperacion: async (datos) => cliente.post(`${BASE}recuperar/`, datos),
      confirmarRecuperacion: async (datos) => cliente.post(`${BASE}recuperar/confirmar/`, datos),
    },
  };
}

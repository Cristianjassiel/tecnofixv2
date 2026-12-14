// Configuración de Vite del frontend de TecnoFix Dolores.
// Dueño: front-arquitecto.
//
// Un solo origen (documento técnico, secciones 2.1 y 2.2): en desarrollo, Vite
// reenvía /api y /media a Django en el puerto 8000. Sin CORS.
//
// Cuando el destino del proxy se escribe como texto, Vite activa changeOrigin:
// Django recibe «Host: localhost:8000», mientras que el «Origin» del navegador
// llega sin cambios («http://localhost:5173»). Como no coinciden, la validación
// CSRF pasa porque ese origen está en CSRF_TRUSTED_ORIGINS del backend.
//
// El puerto 5173 es fijo (strictPort): es el origen que el backend tiene en
// CSRF_TRUSTED_ORIGINS y FRONTEND_URL. Si está ocupado, Vite falla en lugar de
// cambiar de puerto en silencio.

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": "http://localhost:8000",
      "/media": "http://localhost:8000",
    },
  },
});

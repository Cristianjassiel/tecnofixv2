// Configuración de las pruebas (Vitest). Dueño: front-arquitecto.
// Hereda la configuración de Vite para que las pruebas vean lo mismo que la
// aplicación. Las pruebas viven junto al código, con el sufijo .test.js o .test.jsx.

import { defineConfig, mergeConfig } from "vitest/config";

import configuracionVite from "./vite.config.js";

export default mergeConfig(
  configuracionVite,
  defineConfig({
    test: {
      environment: "node",
      include: ["src/**/*.test.{js,jsx}", "pruebas/**/*.test.{js,jsx}"],
    },
  }),
);

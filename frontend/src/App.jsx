// PROVISIONAL. Pasa a front-navegacion, que lo reemplaza con el router, los
// layouts y el menú. Lo dejó front-arquitecto solo para que la base arranque.
//
// En desarrollo muestra la galería de Diseño UI si ya existe en
// src/presentation/components/ui/galeria/Galeria.jsx (exportación por defecto).
// Si todavía no existe, muestra un aviso y no falla. En el build de producción
// la galería no se incluye.

import { lazy, Suspense } from "react";

const modulosDeGaleria = import.meta.env.DEV
  ? import.meta.glob("./presentation/components/ui/galeria/Galeria.jsx")
  : {};
const cargarGaleria = Object.values(modulosDeGaleria)[0];
const Galeria = cargarGaleria ? lazy(cargarGaleria) : null;

export default function App() {
  if (Galeria) {
    return (
      <Suspense fallback={<p>Cargando la galería de componentes…</p>}>
        <Galeria />
      </Suspense>
    );
  }
  return (
    <main>
      <h1>TecnoFix Dolores</h1>
      <p>La base del frontend está lista. Las pantallas llegan en los siguientes pasos.</p>
    </main>
  );
}

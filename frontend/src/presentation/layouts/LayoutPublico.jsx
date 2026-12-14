import { Link, Outlet } from "react-router";

import { Marca } from "../components/ui/index.js";

export default function LayoutPublico() {
  return <div className="min-h-dvh bg-fondo px-4 py-8 md:flex md:items-center md:justify-center md:py-12">
    <div className="mx-auto flex w-full max-w-lg flex-col gap-8">
      <Link to="/login" aria-label="TecnoFix, ir a iniciar sesión" className="self-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foco">
        <Marca tamano="lg" />
      </Link>
      <main className="flex w-full flex-col gap-8">
        <Outlet />
      </main>
    </div>
  </div>;
}

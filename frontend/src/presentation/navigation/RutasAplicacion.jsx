import { Component, Suspense } from "react";
import { Navigate, Route, Routes, useParams, useLocation, useNavigate } from "react-router";

import { IndicadorCarga } from "../components/ui/index.js";
import { GuardPermiso, GuardSesion, useSesion } from "../features/autenticacion/index.js";
import { useCasosDeUso } from "../../composicion/ProveedorDeCasosDeUso.jsx";
import { RUTA_INICIO } from "../features/autenticacion/sesion/rutaDeRegreso.js";
import LayoutApp from "../layouts/LayoutApp.jsx";
import LayoutPublico from "../layouts/LayoutPublico.jsx";
import { PaginaError, PantallaSinPermiso } from "./PaginasError.jsx";
import {
  inicioPorRol,
  propiedadesDeRuta,
  rolPuedeAbrir,
  RUTAS_APP,
  RUTAS_PUBLICAS,
} from "./catalogoRutas.js";

function ErrorDeSesion({ principal = false }) {
  const sesion = useSesion();
  return <PaginaError tipo={sesion.error?.estadoHttp === 500 ? "E3" : "E4"} alReintentar={sesion.recargar} principal={principal} />;
}

export function ErrorDeRenderizado({ children }) {
  const location = useLocation();
  return <LimiteDeError location={location}>{children}</LimiteDeError>;
}

export class LimiteDeError extends Component {
  constructor(props) {
    super(props);
    this.state = { error: false };
  }

  static getDerivedStateFromError() {
    return { error: true };
  }

  componentDidCatch(error) {
    console.error("Error inesperado al mostrar una pantalla de TecnoFix.", error);
  }

  componentDidUpdate(prevProps) {
    // Al cambiar de ruta se limpia el error sin remontar el límite (ni el
    // layout que está dentro), así «Volver al inicio» sale de E3 y el menú
    // del celular conserva su estado entre navegaciones.
    if (prevProps.location?.pathname !== this.props.location?.pathname) {
      this.setState({ error: false });
    }
  }

  render() {
    if (this.state.error) return <PaginaError tipo="E3" principal />;
    return this.props.children;
  }
}

function InicioPorRol() {
  const { rol } = useSesion();
  return <Navigate to={inicioPorRol(rol)} replace />;
}

function RutaConPermiso({ entrada }) {
  const { rol, sesion } = useSesion();
  const casosDeUso = useCasosDeUso();
  const navegar = useNavigate();
  const parametros = useParams();
  const Pantalla = entrada.Componente;
  const propiedades = propiedadesDeRuta(entrada, parametros);

  const contenido = <Suspense fallback={<IndicadorCarga texto="Cargando pantalla…" />}>
    <Pantalla key={entrada.id} {...propiedades} sesion={sesion} casosDeUso={casosDeUso} navegar={navegar} />
  </Suspense>;

  if (!rolPuedeAbrir(entrada, rol)) return <PantallaSinPermiso />;
  if (entrada.permiso) return <GuardPermiso permiso={entrada.permiso} sinPermiso={<PantallaSinPermiso />} pantallaError={<ErrorDeSesion />}>{contenido}</GuardPermiso>;
  return contenido;
}

/** Router de la aplicación. Los módulos conservan la propiedad de sus rutas y pantallas. */
export function RutasAplicacion() {
  return <ErrorDeRenderizado>
    <Routes>
      <Route element={<LayoutPublico />}>
        {RUTAS_PUBLICAS.map((entrada) => <Route key={entrada.id} path={entrada.ruta} element={<entrada.Componente />} />)}
        <Route path="/recuperar/*" element={<PaginaError tipo="E2" />} />
      </Route>

      <Route element={<GuardSesion pantallaError={<ErrorDeSesion principal />}><LayoutApp /></GuardSesion>}>
        <Route path={RUTA_INICIO} element={<InicioPorRol />} />
        {RUTAS_APP.map((entrada) => <Route key={entrada.id} path={entrada.ruta} element={<RutaConPermiso entrada={entrada} />} />)}
        <Route path="*" element={<PaginaError tipo="E2" />} />
      </Route>
    </Routes>
  </ErrorDeRenderizado>;
}

export default RutasAplicacion;

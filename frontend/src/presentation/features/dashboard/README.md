# Dashboard D1–D4

Este módulo de presentación consume casos de uso de la composición y queda listo
para que Navegación conecte las rutas publicadas por `RUTAS_DASHBOARD`.
No ejecuta peticiones HTTP ni calcula indicadores.

```jsx
import {
  DashboardInicioPage,
  DashboardReportesPage,
  BitacoraOrdenesPage,
  BitacoraSeguridadPage,
} from "./index.js";
```

- D1 presenta indicadores del backend por rol, series accesibles y actividad.
- D2 permite consultar y exportar los cuatro reportes del backend.
- D3 y D4 ofrecen bitácoras de solo lectura con filtros y paginación.
- La visibilidad se determina con `sesion.usuario.rol` y `sesion.permisos`.
- Las rutas y destinos quedan a cargo del agente de Navegación.

# Menú: ElementoMenu, GrupoMenu, PanelLateral y clasesElementoMenu

**Para qué sirve:** que el menú lateral se vea y se comporte igual en toda la aplicación.
**Cuándo se usa:** lo arma Navegación en `LayoutApp` con los grupos y rutas de 3.2. Diseño UI define el aspecto; Navegación, el contenido y el router.

## Patrón por tamaño

| Tamaño | Menú |
|---|---|
| Grande (≥ 1024 px) | Barra lateral fija y abierta (`w-64`), con Marca arriba |
| Mediano (768–1023 px) | Barra lateral plegable: plegada (`w-16`), solo íconos con `plegado` y Marca `plegada`; un botón «Desplegar menú» / «Plegar menú» (`menu_open` / `menu`) |
| Pequeño (< 768 px) | Barra superior con Marca y botón «Menú» (`menu`) que abre `PanelLateral` |
| Cliente en pequeño | Sin cajón: barra superior con su nombre y «Cerrar sesión» (3.2) |

Navegación pone `no-imprimir` en la barra lateral y en la barra superior.

## Propiedades

**ElementoMenu**

| Propiedad | Tipo | Descripción |
|---|---|---|
| `icono` | texto | El de 3.2 |
| `etiqueta` | texto | El texto de 3.2 |
| `activo` | booleano | Ruta actual |
| `plegado` | booleano | Solo ícono, con el nombre en `aria-label` y en el título emergente |
| `como` | componente | `NavLink`/`Link` del router (por defecto `a`) |

Con `NavLink`, Navegación puede usar `className={({ isActive }) => clasesElementoMenu({ activo: isActive, plegado })}`.

**Las demás piezas**

- **`GrupoMenu`:** `titulo` («Operación»…) y `plegado` (el título queda solo para lectores). Sus hijos van en `<li>`.
- **`PanelLateral`:** `abierto`, `alCerrar`, `etiqueta` (por defecto «Menú principal»), `children`.

**Variantes:** abierto y plegado. **Tamaños:** elementos del alto de control.

## Estados

| Estado | Cómo se ve |
|---|---|
| Normal | Texto `texto-secundario` |
| Hover | Fondo `neutral-suave`, texto `texto` |
| Activo | Fondo `primario-suave`, texto `primario` en negritas, barra izquierda e ícono relleno (no solo color); `aria-current="page"` |
| Foco | Anillo `foco` |
| Deshabilitado, cargando y error | No aplica: lo que el rol no puede ver no se dibuja |

## Accesibilidad

- Navegación envuelve el menú en `<nav aria-label="Menú principal">`.
- Los grupos tienen nombre.
- `PanelLateral` es un `<dialog>` modal: atrapa el foco, Escape lo cierra, un clic fuera lo cierra y el foco vuelve al botón «Menú». Entra desde la izquierda (250 ms; nada con reducir movimiento).

## Responsivo

Ver el patrón por tamaño.

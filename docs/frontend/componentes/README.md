# Sistema de diseño de TecnoFix Dolores

Dueño: `front-diseno-ui`. Fuente: documento del proyecto del frontend, secciones 1, 2, 5.3 y 9.
Cualquier cambio en la forma de uso de un componente publicado se propone primero al orquestador.

## Cómo se usa

```js
import { Boton, CampoTexto, BadgeEstado } from "../../components/ui"; // ruta relativa desde la pantalla
import { formatearDinero, etiquetaEstadoOrden } from "../../../utils/formatos.js";
```

- Componentes: `frontend/src/presentation/components/ui/` (base) y `ui/taller/` (sección 9).
- Estilos: `frontend/src/styles/global.css` (entrada), `tokens.css` e `impresion.css`.
- Formatos y textos de las listas de valores: `frontend/src/utils/formatos.js`.
- Galería (solo en desarrollo): `npm run dev` y abrir `http://localhost:5173/` mientras `App.jsx` sea el provisional.

## Paleta final

Opción A, «Azul técnico» (2.1), sin cambios. La decidió el equipo (Joseph).

Los colores de Tailwind por defecto están **borrados** (`--color-*: initial`): `bg-blue-500` no existe. Solo hay clases con los tokens: `bg-primario`, `text-texto-secundario`, `border-borde-fuerte`, `bg-estado-revision-fondo`, etcétera.

| Token | Valor | Uso |
|---|---|---|
| `primario` / `primario-hover` / `primario-suave` | `#1D4ED8` / `#1E40AF` / `#EFF6FF` | Botón principal, enlaces, elemento activo |
| `fondo` / `superficie` | `#F8FAFC` / `#FFFFFF` | Fondo de la aplicación / tarjetas, tablas, modales |
| `borde` / `borde-fuerte` | `#E2E8F0` / `#64748B` | Divisiones decorativas / contorno de controles |
| `texto` / `texto-secundario` / `texto-deshabilitado` | `#0F172A` / `#475569` / `#94A3B8` | Texto / ayudas y metadatos / solo controles deshabilitados |
| `texto-invertido` | `#FFFFFF` | Texto sobre primario y peligro |
| `foco` | `#3B82F6` | Anillo de foco |
| `exito`, `advertencia`, `peligro`, `info` | 700 de emerald, amber, red, sky | Avisos, textos de estado, botón de peligro |
| `*-suave` / `*-fuerte` | Escala 100 / escala 800 del mismo color | Fondo / texto de insignias y avisos |
| `neutral-suave` / `neutral-fuerte` | `#F1F5F9` / `#1E293B` | Insignias neutrales (inactivo, rol) |
| `estado-<valor>-texto` / `-fondo` / `-grafica` | 800 / 100 / 600 del color de 2.3 | Insignia del estado y barras de las gráficas |
| `grafica-1` a `grafica-4`, `grafica-rejilla` | primario, emerald-600, amber-700, slate-600, slate-200 | Series de las gráficas sin estado |
| `velo` | slate-900 al 50 % | Fondo detrás de modales y del panel lateral |
| `tinta` / `papel` | Negro / blanco | Solo impresión |

## Otros tokens

- **Tipografía:** Montserrat (Google Fonts) con respaldo de la fuente del sistema. Pesos 400, 500, 600 y 700. Escala: `text-xs` 12, `sm` 14, `base` 16, `lg` 18, `xl` 20, `2xl` 24 y `3xl` 30 px. Los campos usan 16 px para que el celular no haga zoom.
- **Espaciado:** múltiplos de 4 px (`--spacing: 0.25rem`).
- **Radios:** `sm` 4, `md` 6, `lg` 8 y `xl` 12 px; `rounded-full` para insignias.
- **Sombras:** `shadow-sm` (tarjetas), `shadow-md` (menús desplegables, «superficie elevada») y `shadow-lg` (modales, notificaciones y botón flotante).
- **Densidad (2.6):** `--alto-control` y `--alto-fila`. En pantallas pequeñas y medianas los controles miden 44 px; desde 1024 px, el personal usa 40 px (densidad 6). La clase `densidad-comoda` (portal del cliente) los deja en 44 px en todos los tamaños.
- **Movimiento:** solo se animan la posición (`translate`) y la opacidad. `animate-aparecer` (200 ms), `animate-subir` (250 ms), `animate-desde-izquierda` (250 ms) y `animate-latido` (ciclos de 400 ms para los indicadores de carga). Las transiciones duran 150 ms. Con «reducir movimiento» el sitio apaga animaciones y transiciones. `src/styles/tokens.test.js` comprueba que ninguna pase de 400 ms y que el bloque de reducir movimiento exista.
- **Íconos:** Material Symbols Rounded, **recortado** a la lista de `global.css`. Un ícono fuera de la lista no se dibuja: para agregarlo, pídelo al orquestador.

## Puntos de corte

Solo tres tamaños, con clases de Tailwind y nunca midiendo la pantalla con código:

| Tamaño | Ancho | Prefijo | Patrones |
|---|---|---|---|
| Pequeño | menos de 768 px | (ninguno) | Menú en panel lateral oculto, tablas como tarjetas, una columna, botones a todo el ancho, botón flotante |
| Mediano | 768 a 1023 px | `md:` | Menú plegable, tablas con desplazamiento horizontal si no caben, cuadrículas de 2 columnas |
| Grande | 1024 px o más | `lg:` | Menú fijo abierto, cuadrículas de 4 columnas |

`sm:`, `xl:` y `2xl:` no existen en este proyecto.

## Contrastes medidos

`src/styles/tokens.test.js` los comprueba en cada `npm test`, leyendo `tokens.css`.

| Par | Contraste | Mínimo |
|---|---|---|
| Blanco sobre `primario` / `primario-hover` | 6.70 / 8.72 | 4.5 |
| `primario` sobre `primario-suave` | 6.16 | 4.5 |
| `texto` sobre `superficie` / `fondo` | 17.85 / 17.06 | 4.5 |
| `texto-secundario` sobre `superficie` / `fondo` / `neutral-suave` | 7.58 / 7.24 / 6.92 | 4.5 |
| `exito` / `advertencia` / `peligro` / `info` sobre blanco | 5.48 / 5.02 / 6.47 / 5.93 | 4.5 |
| Insignias semánticas (800 sobre 100): éxito / advertencia / peligro / info / neutral | 6.78 / 6.37 / 6.80 / 6.59 / 13.35 | 4.5 |
| Insignias de estado (800 sobre 100): recibido, diagnóstico, revisión, arreglando, terminado, entregado, rechazado, devuelto | 6.59, 6.37, 7.57, 8.06, 6.78, 13.35, 6.80, 6.38 | 4.5 |
| Barras de estado (600 sobre blanco) | de 3.19 (diagnóstico) a 7.58 (entregado) | 3 |
| `borde-fuerte` sobre blanco / `fondo` | 4.76 / 4.55 | 3 |
| `foco` sobre blanco / `fondo` | 3.68 / 3.52 | 3 |

Nota: el documento da 9.45:1 para la insignia «Entregado», que corresponde a slate-700 sobre slate-100. Aquí se usa slate-800 (13.35:1), igual que los demás estados («texto en la escala 800»).

El foco sobre un botón primario solo da 1.82:1, por eso el anillo lleva 2 px de separación blanca: se ve sobre blanco con 3.68:1.

## Criterios para QA

- Todo control se alcanza con Tab y su foco se ve (anillo azul de 2 px con separación). Los campos de texto lo muestran con cualquier foco.
- El orden de Tab sigue el orden visual. Los modales y el panel lateral atrapan el foco, Escape los cierra y el foco vuelve al botón que los abrió.
- Ningún estado se comunica solo con color: insignias, avisos, pasos, chips y pestañas llevan ícono, texto o forma.
- Los controles deshabilitados no llevan información (gris `texto-deshabilitado`).
- Contraste: los pares de la tabla anterior.
- Sin desplazamiento horizontal de la página en 360, 768 y 1280 px (las tablas se desplazan dentro de su marco).
- Con «reducir movimiento» nada se anima; ninguna animación dura más de 400 ms.
- El ticket impreso cabe en una hoja carta, en blanco y negro, con espacio para la firma.

## Impresión

- `no-imprimir`: lo que nunca va al papel. Navegación lo pone en el menú, la barra superior y el panel lateral. Botones, `nav`, `aside`, diálogos y notificaciones se ocultan solos.
- `solo-imprimir`: lo que solo aparece en papel.
- `src/styles/impresion.test.js` comprueba hoja carta, márgenes de 1.5 cm, blanco y negro, lo que se oculta y el espacio de firma.
- Piezas del ticket: ver [ticket.md](ticket.md).

## Fichas

Base: [icono](icono.md) · [boton](boton.md) · [campos](campos.md) (envoltura, campo de texto, área de texto, selector) · [casillas y opciones](casillas-y-opciones.md) · [formulario](formulario.md) · [tarjeta](tarjeta.md) (tarjeta e indicador) · [insignia](insignia.md) · [aviso](aviso.md) · [modal](modal.md) · [confirmar acción](confirmar-accion.md) · [notificaciones](notificaciones.md) · [tabla](tabla.md) · [paginación](paginacion.md) · [botón flotante](boton-flotante.md) · [barra de búsqueda](barra-busqueda.md) · [filtro chip](filtro-chip.md) · [pestañas](pestanas.md) · [cargando](cargando.md) · [estado vacío y error](estado-vacio.md) · [marca](marca.md) · [menú](menu.md) · [gráficas](graficas.md)

Taller (sección 9): [badge de estado](badge-estado.md) · [campo de archivo](campo-archivo.md) · [estrellas](estrellas.md) · [línea de tiempo](linea-de-tiempo.md) · [barra de seguimiento](barra-de-seguimiento.md) · [kanban](kanban.md) · [selector con búsqueda](selector-con-busqueda.md) · [ticket](ticket.md)

Formatos: [formatos](formatos.md)

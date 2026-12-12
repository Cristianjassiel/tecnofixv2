# Kanban

**Para qué sirve:** un tablero simple de columnas.
**Cuándo se usa:** F5, el panel del técnico, con las columnas de 4.7:
- Por diagnosticar
- Esperando al cliente
- En reparación
- Terminadas en el periodo

## Propiedades

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `etiqueta` | texto | «Tablero» | Nombre de las pestañas en pequeño |
| `columnas` | `[{ clave, titulo, icono?, elementos, vacio? }]` | — | Ya armadas y ordenadas por la pantalla (urgentes arriba) |
| `renderElemento(elemento)` | función | — | Tarjeta de cada orden (con BadgeEstado e `InsigniaPredefinida tipo="urgente"`) |
| `claveElemento` | función | `e => e.id` | — |

El Kanban no agrupa ni ordena: eso es de la pantalla con lo que dice la API.

**Variantes:** ninguna. **Tamaños:** uno.

## Estados

| Estado | Cómo se ve |
|---|---|
| Con órdenes | Lista de tarjetas por columna, con el contador en el encabezado |
| Columna vacía | Recuadro punteado con `vacio` («No hay órdenes aquí.») |
| Cargando y error | La pantalla muestra Esqueleto o EstadoError |
| Hover y foco | Los de las tarjetas que dibuja la pantalla |
| Deshabilitado | No aplica |

## Accesibilidad

- Cada columna es una sección con encabezado y contador («2 órdenes»).
- En pequeño se usan las Pestanas accesibles.

## Responsivo

| Tamaño | Columnas |
|---|---|
| Pequeño | Pestañas, una por columna, con contador |
| Mediano | 2 por fila |
| Grande | Todas lado a lado (hasta 4) |

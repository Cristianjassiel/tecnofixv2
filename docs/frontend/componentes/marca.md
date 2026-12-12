# Marca

**Para qué sirve:** mostrar el nombre «TecnoFix» (2.5). No hay logo: es texto en Montserrat 700, con «Fix» en `primario` y el ícono `build_circle` a la izquierda.

**Cuándo se usa:**
- **`LayoutPublico`:** centrada, `tamano="lg"`.
- **Barra lateral:** `tamano="md"`; plegada, `plegada` (solo el ícono).
- **Ticket:** en el encabezado (EncabezadoTicket ya la incluye).

## Propiedades

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `plegada` | booleano | `false` | Solo el ícono; el nombre queda para lectores de pantalla |
| `tamano` | `md` · `lg` | `md` | Texto de 20 o 30 px; ícono de 32 o 48 px |
| `como` | componente | `"span"` | `Link` hacia el inicio del rol, si Navegación lo quiere como enlace |

**Variantes:** completa y plegada. **Tamaños:** `md` y `lg`.

## Estados

- **Con `como` (enlace):** hover y foco del enlace (anillo `foco`).
- **Sin enlace:** solo normal.
- Deshabilitado, cargando y error no aplican.

## Accesibilidad

- El nombre siempre se anuncia como «TecnoFix», también plegada.
- El ícono es decorativo.

## Responsivo

- No cambia por sí sola: Navegación decide cuándo plegarla (barra lateral plegada en mediano).
- En pequeño va en la barra superior en tamaño `md`.

**Impresión:** se imprime en negro.

# Colores de las gráficas (`coloresGraficas.js`)

**Para qué sirve:** que las gráficas de Chart.js (8.3) usen los colores de los tokens sin escribirlos a mano.
**Cuándo se usa:** en D1 y D2 (Dashboard), al construir las opciones de cada gráfica.

## Funciones

| Función | Devuelve |
|---|---|
| `leerColoresDeGraficas()` | `{ series, estados, texto, textoSecundario, rejilla, superficie, fuente }` leídos de las variables CSS |
| `prefiereMovimientoReducido()` | `true` si la persona pidió reducir movimiento: usar `animation: false` |
| `ESTADOS_ORDEN` | Los ocho estados en el orden del contrato |

## Colores

- **`series`:** `[grafica-1 … grafica-4]` = primario, emerald-600, amber-700, slate-600. Sirven para las series que no son estados (recibidas, terminadas y entregadas; reparaciones y diagnósticos). Todas dan al menos 3:1 sobre blanco.
- **`estados[valor]`:** tono 600 de cada estado (2.3), para «órdenes por estado». Van de 3.19:1 a 7.58:1 sobre blanco.
- **Ejes y leyendas:** `textoSecundario`. **Rejilla:** `rejilla`.

## Reglas que ya pide 8.3

- `role="img"` con un resumen en texto.
- «Ver como tabla».
- Tooltip también con teclado.
- Sin animaciones con reducir movimiento.
- Cada barra de estado lleva la etiqueta de `formatos.js` en el eje, para no depender del color.

## Estados

- **Cargando:** Esqueleto.
- **Vacío:** EstadoVacio.
- **Error:** EstadoError.

## Responsivo

`maintainAspectRatio: false` dentro de un contenedor con alto fijo por tamaño.

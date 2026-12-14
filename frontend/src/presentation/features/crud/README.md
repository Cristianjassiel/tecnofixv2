# Módulo CRUD

Módulo de presentación de Clientes, Equipos, Catálogo de servicios y Usuarios. Usa los casos de uso de `useCasosDeUso`, las reglas del dominio y los componentes compartidos. No registra rutas globales.

## Entradas para Navegación

- `PaginaCrud`: recibe `recurso` (`clientes`, `equipos`, `servicios` o `usuarios`), `sesion`, opcionalmente `navegar` y las props de ruta `vista`, `accion` e `id`. `vista` puede ser `lista`, `crear`, `editar` o `detalle`; las tres últimas abren el formulario o detalle correspondiente al montar la ruta.
- `MANIFIESTO_RUTAS_CRUD`: manifiesto para que front-navegacion registre las rutas de lista, alta, detalle y edición que define la sección 4.5, con sus permisos. En rutas con `:id`, el manifiesto marca `parametroId: "id"` y `props.id: ":id"`; Navegación resuelve el parámetro y pasa el identificador real como prop `id`.
- `RECURSOS_CRUD`: recursos que implementa este módulo.

## Formularios reutilizables

- `FormularioClienteCrud` y `FormularioEquipoCrud` permiten a Flujo de Órdenes presentar los mismos campos de recepción dentro de sus modales. Reciben `valores`, `alCambiar(campo, valor)`, `errores`, `clientes` y `modo` (`crear` o `editar`). Con `buscarClientes(texto)`, `clienteElegido` y `alElegirCliente(opción | null)` el cliente se elige con `SelectorConBusqueda` (C5 y C10); sin ellas es la lista de `clientes`, que es lo que usa F1 con el cliente fijo. No realizan solicitudes ni guardan por su cuenta; el flujo propietario conserva el control de selección después de crear.
- `FormularioRecursoCrud` es el componente configurable usado internamente para los cuatro recursos.

## Contratos y permisos

Las listas y escrituras usan los métodos de `clientes`, `equipos`, `catalogo` y `usuarios` expuestos por los casos de uso. Las acciones se ocultan según `sesion.permisos` y los errores 400, 401, 403 y 409 se presentan con el mensaje del servidor cuando está disponible. Las listas reciben paginación del servidor y trasladan búsqueda, filtros y orden a sus parámetros.

Los errores de guardar, eliminar, activar y desactivar se muestran dentro del diálogo abierto. Tras un 409 se conserva el mensaje de la API, se vuelve a pedir el listado y, si se estaba editando, también el registro: el formulario muestra lo guardado en el servidor y ya no lo que la persona escribió. Si esa consulta falla, el mensaje del 409 sigue visible y el formulario no cambia. Al crear no hay registro que pedir, y cualquier otro error (por ejemplo, un 400) conserva lo escrito.

La tabla compartida convierte las filas en tarjetas en pantallas pequeñas. Los formularios y diálogos reorganizan sus campos y conservan scroll interno en ventanas estrechas.

## Detalles

«Ver» muestra los campos de `detalle` de cada recurso, con las etiquetas y formatos de `utils/formatos.js`. El de cliente (C3) agrega «Equipos del cliente» e «Historial de órdenes», y el de equipo (C6), «Historial de órdenes» (`SeccionesDetalle.jsx`). Cada lista pide páginas de 5 al servidor y tiene su propia carga, vacío y error. El folio enlaza a la orden solo con `ordenes:ver`, y el cliente a su detalle solo con `clientes:ver`.

## Pruebas

`montaje.jsx` y `hooksDePrueba.js` son ayudas de las pruebas: ejercitan las pantallas reales sin un DOM. La aplicación no los importa.

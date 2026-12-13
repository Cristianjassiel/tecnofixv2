# Matriz de permisos — TecnoFix Dolores

**Dueño:** back-autenticacion (fase B3). **Fuente:** documento técnico, secciones 7.1 a 7.3. **Código:** `backend/apps/cuentas/permisos.py` (`MATRIZ`).

Esta es la matriz que aplica el backend. El código y esta tabla son exactamente iguales: la prueba `apps.cuentas.tests.test_permisos_documento` las compara y falla si difieren. Si un permiso cambia, cambia en los dos al mismo tiempo y se avisa al orquestador, porque el arquitecto del frontend copia esta tabla tal cual en `domain/auth/permisos.js` y QA la verifica.

## Cómo se usa

- Formato `entidad:accion`, el mismo del frontend.
- `puede(usuario, permiso)` responde `True` solo si el usuario está autenticado, activo y su rol tiene el permiso. Nunca lanza excepciones.
- `TienePermiso` es la clase de permiso de las vistas: la vista declara `permisos = {accion: "entidad:accion"}`, con la acción del viewset o, en un `APIView`, el método HTTP en minúsculas.
- Orden de la revisión de `TienePermiso` (decisión de Cristian), siempre en el formato único de error:
  1. Sin sesión: **401** `SESION_EXPIRADA`.
  2. Método que no existe en la ruta (por ejemplo, `DELETE` en usuarios o servicios): **405** con `codigo: "DESCONOCIDO"`.
  3. Acción con ruta que no está en `permisos`: **403** `SIN_PERMISO`.
  4. Acción declarada: la decide `puede()`; si el rol no tiene el permiso, **403** `SIN_PERMISO`.
- Es el primer nivel (por rol). El segundo (por objeto) son los querysets filtrados por usuario: lo que no es del usuario responde 404.
- La sesión (`GET /api/auth/me/` y el login) devuelve en `permisos` la lista de su rol, en el orden de esta tabla.
- Solo una cuenta con exactamente un rol tiene sesión en la API (decisión de Cristian, QA B4): el login trata una cuenta sin rol o con varios igual que una contraseña incorrecta (**401** `CREDENCIALES_INVALIDAS`, `login_fallido` y un fallo más para el bloqueo), y `GET /api/auth/me/` con una sesión así responde **401** `SESION_EXPIRADA`, nunca `rol: null`. El panel de administración no aplica esta regla: los superusuarios de `createsuperuser` no tienen rol.

## Matriz

C = Cliente, R = Recepcionista, T = Técnico, A = Administrador.

| Permiso | C | R | T | A |
|---|---|---|---|---|
| `clientes:ver` | | ✔ | | ✔ |
| `clientes:crear` | | ✔ | | ✔ |
| `clientes:editar` | | ✔ | | ✔ |
| `clientes:eliminar` | | | | ✔ |
| `equipos:ver` | | ✔ | ✔ | ✔ |
| `equipos:crear` | | ✔ | | ✔ |
| `equipos:editar` | | ✔ | | ✔ |
| `equipos:eliminar` | | | | ✔ |
| `catalogo:ver` | | ✔ | ✔ | ✔ |
| `catalogo:crear` | | | | ✔ |
| `catalogo:editar` | | | | ✔ |
| `ordenes:ver` | ✔ | ✔ | ✔ | ✔ |
| `ordenes:crear` | | ✔ | | ✔ |
| `ordenes:editar` | | ✔ | | ✔ |
| `ordenes:diagnosticar` | | | ✔ | ✔ |
| `ordenes:cotizar` | | | ✔ | ✔ |
| `ordenes:aprobar` | ✔ | | | |
| `ordenes:terminar` | | | ✔ | ✔ |
| `ordenes:entregar` | | ✔ | | ✔ |
| `ordenes:devolver` | | ✔ | | ✔ |
| `ordenes:garantia` | | ✔ | | ✔ |
| `ordenes:calificar` | ✔ | | | |
| `evidencias:subir` | | ✔ | ✔ | ✔ |
| `bitacora:ver` | | | | ✔ |
| `auditoria:ver` | | | | ✔ |
| `usuarios:ver` | | | | ✔ |
| `usuarios:crear` | | | | ✔ |
| `usuarios:editar` | | | | ✔ |
| `tecnicos:ver` | | ✔ | | ✔ |
| `dashboard:ver` | | ✔ | ✔ | ✔ |
| `reportes:ver` | | | | ✔ |

El administrador tiene todos los permisos **excepto** `ordenes:aprobar` y `ordenes:calificar`: esas son decisiones del cliente.

## Notas de la matriz (7.2)

| Permiso | Nota |
|---|---|
| `clientes:eliminar` | 409 si tiene equipos registrados (sección 10) |
| `equipos:eliminar` | 409 si tiene órdenes |
| `catalogo:ver` | Incluye `GET /api/accesorios/` |
| `catalogo:editar` | Incluye activar y desactivar |
| `ordenes:ver` | El cliente solo ve las suyas; el técnico, solo las asignadas |
| `ordenes:editar` | Técnico, prioridad y fecha estimada; solo si no está cerrada |
| `ordenes:diagnosticar` | Incluye marcar «sin reparación» |
| `ordenes:aprobar` | Aprobar o rechazar. Solo el dueño, desde su portal |
| `ordenes:devolver` | Devolver sin reparar y cobrar el diagnóstico |
| `ordenes:garantia` | Crear orden de garantía |
| `ordenes:calificar` | Solo el dueño; orden entregada o devuelta |
| `bitacora:ver` | Bitácora global de estados |
| `auditoria:ver` | Bitácora de seguridad |
| `usuarios:editar` | Incluye activar, desactivar y cambiar el rol. Nadie se desactiva ni se cambia el rol a sí mismo (409) |
| `tecnicos:ver` | Lista de técnicos para asignar |
| `dashboard:ver` | Cada rol recibe sus propios indicadores (11.1) |

## Permisos de los endpoints de autenticación y usuarios

| Endpoint | Permiso |
|---|---|
| `GET /api/auth/csrf/`, `POST /api/auth/login/`, `POST /api/auth/recuperar/`, `POST /api/auth/recuperar/confirmar/` | Público |
| `POST /api/auth/logout/` | Cualquier usuario con sesión |
| `GET /api/auth/me/` | Cualquier usuario con sesión y exactamente un rol |
| `GET /api/usuarios/`, `GET /api/usuarios/{id}/` | `usuarios:ver` |
| `POST /api/usuarios/` | `usuarios:crear` |
| `PATCH /api/usuarios/{id}/`, `POST /api/usuarios/{id}/activar/`, `POST /api/usuarios/{id}/desactivar/` | `usuarios:editar` |
| `GET /api/tecnicos/` | `tecnicos:ver` |
| `GET /api/auditoria/` | `auditoria:ver` |

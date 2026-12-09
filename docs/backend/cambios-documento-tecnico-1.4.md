# Cambios pendientes para la versión 1.4 del documento técnico del backend

Decisiones tomadas al escribir los agentes de Cristian que todavía no están en el documento técnico (versión 1.3). Hasta que se haga la revisión 1.4, el documento y los agentes no coinciden en estos puntos; en caso de duda, mandan estas decisiones.

Última actualización: 8 de diciembre de 2026 (agrega despliegue).

## Del agente `back-base-datos` (8 de diciembre)

| Sección | Cambio |
|---|---|
| 3.1 y 13.2 | Las fábricas de datos de prueba de cada app y las pruebas de modelos son del agente de base de datos, en archivos propios dentro de las pruebas de cada app. Los demás agentes las usan y no crean las suyas |
| 6.1 | El folio lo asigna el modelo al crear la orden: desde 1001, sin repetirse con creaciones simultáneas y funcionando igual en PostgreSQL y SQLite. Nadie más lo calcula |
| 6.3 | En el panel de administración son de solo lectura el estado de la orden, el historial de estados y la bitácora de seguridad. Ninguna cuenta de demostración tiene acceso al panel: quien lo necesite crea su superusuario |
| 6.3 | Las reglas que dependen del rol o del día actual (especialidad del técnico, un solo grupo por usuario, fecha estimada no anterior a hoy) no van en la base: las validan autenticación y flujo de órdenes |
| 9.2 | Excepción a «nadie cambia el estado fuera del flujo»: los datos de demostración y las fábricas crean cada orden ya en su estado, con historial coherente con la tabla 9.1. Nunca cambian el estado de una orden existente |
| 15.2 | Entradas ampliadas (3.1, 8.6, 9.1, 13, 14.1 y la sección 6 del documento del frontend), fábricas en su territorio y en lo que publica, y los criterios nuevos (folio, grupos al migrar, historial coherente, panel de solo lectura, sin acceso al panel para cuentas de demostración) |
| 15.4 | La búsqueda del criterio «nadie asigna el estado fuera del flujo» excluye los comandos de demostración y las fábricas |

## Del agente `back-qa-seguridad` (8 de diciembre)

| Sección | Cambio |
|---|---|
| 5.4 | Nuevo código de error `TOKEN_SEGURIDAD_INVALIDO` (403) para el fallo de CSRF, con el mensaje «Tu sesión de seguridad caducó. Recarga la página.». `SIN_PERMISO` queda solo para falta de permiso. Resuelve la decisión pendiente de `03-equipo-y-fases.md`. Lo implementa el arquitecto en el manejador de errores; el frontend recarga la página con ese código |
| 15.7 | Escala de gravedad: crítico (ver o cambiar datos ajenos, entrar sin cuenta), alto (saltarse una regla de negocio o de seguridad), medio (falla sin exponer datos), bajo (detalle). Se aprueba con cero críticos y cero altos |
| 15.7 | Después de cada corrección, QA comprueba el defecto y vuelve a correr toda la suite |
| 15.7 y 15.0 | La revisión de la configuración de producción (`check --deploy`) sale de B4, porque `prod.py` se escribe en B5. Queda en los criterios de despliegue y QA la confirma en una pasada final |
| 15.7 | «Anónimo → 401 en todo» excluye también `/api/salud/`, que es público (5.7) |

## Del agente `back-despliegue` (8 de diciembre)

| Sección | Cambio |
|---|---|
| 15.0 y 15.8 | Despliegue trabaja en dos tiempos. Primer tiempo, antes de B1: PostgreSQL y Mailpit de desarrollo (Podman en Fedora y Docker en Windows) y la integración continua, que revisa cada parte en cuanto existe. Segundo tiempo, en B5: API, Nginx, `prod.py`, secretos, plan B, guía y ensayo general |
| 14.3 | La revisión es en la computadora de Cristian (Fedora con Podman). El plan B obligatorio es `iniciar.sh`; `iniciar.ps1` se prueba si hay tiempo |
| 14.3 | Los secretos reales de la revisión (clave de Django y contraseña de la base) se generan aleatorios en esa computadora al prepararla y nunca se versionan |
| 14.3 | Nginx sirve `/media` sin listado de archivos. Las fotos de evidencia llevan nombres aleatorios generados por el flujo de órdenes |
| 14.3 | Ensayo general un día antes de la revisión, desde un clon nuevo y sin volúmenes previos, con las imágenes ya descargadas |
| 15.8 | Al terminar `prod.py`, despliegue avisa al orquestador para la pasada final de QA |

## De la revisión de los agentes de Bryan (8 de diciembre)

| Sección | Cambio |
|---|---|
| 8.3 | El bloqueo por usuario es a los 5 fallos; el bloqueo por IP, a los 20, porque en la revisión todos comparten la IP de una sola computadora |
| 8.5 | «Órdenes abiertas» de un técnico: todas menos entregadas y devueltas, contadas con una sola consulta agregada |
| 9.3 y 12 | Las fotos de evidencia llevan un nombre aleatorio, nunca consecutivo ni basado en el folio |
| 10 | Un cliente con equipos registrados no se elimina aunque sus equipos no tengan órdenes: 409 con un mensaje que pide eliminar primero sus equipos |
| 11.1 | «Mes» y «año» son el mes y el año calendario en curso; los indicadores «de hoy» de recepción no dependen del periodo |
| 11.2 | En el reporte de ingresos, las entregadas cuentan como reparaciones y las devueltas como diagnósticos |

## Del orquestador (8 de diciembre)

| Sección | Cambio |
|---|---|
| 15.0 (y 10.3 del frontend) | Se agrega el paso 0 (despliegue, primer tiempo) antes de B1. Un paso está terminado solo cuando su trabajo está fusionado en `main`; quien fusiona es Cristian |
| 15.0 | Cada integrante ejecuta los agentes de su área en su computadora, con el mismo orquestador: plataforma del backend (Cristian), funcionalidades del backend (Bryan) y frontend (Daniel y su compañero) |
| 15.0 | Una bitácora de ejecución por área en `docs/bitacoras/`, que solo escribe el orquestador de esa área y que leen los demás |
| 15.0 | Las dudas del área las decide quien ejecuta; las que cambian reglas comunes o piezas publicadas las decide Cristian |
| 15.0 | Si el archivo de un agente no existe, esa parte del paso no avanza; el orquestador nunca hace el trabajo de otro agente |

## Ya pendiente desde antes

| Sección | Cambio |
|---|---|
| 16.3 | Remitir a `AGENTS.md` en lugar de repetir las reglas |
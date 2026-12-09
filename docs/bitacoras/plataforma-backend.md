# Bitácora: plataforma del backend

Responsable: Cristian. Solo la escribe el orquestador de esta área.

## Sesión del 8 de diciembre de 2026

**Paso:** 0 (despliegue, primer tiempo). **Estado:** cerrado por el orquestador; el paso se da por terminado cuando Cristian fusione `backend-plataforma` en main.

### Puerta
Abierta: los documentos del backend y del frontend están en main (revisado en el commit 13f41b2, igual a origin/main). No había bitácoras de ninguna área.

### Agentes lanzados
| Agente | Tarea | Resultado | Revisión del orquestador |
| --- | --- | --- | --- |
| back-despliegue | PostgreSQL y Mailpit de desarrollo, y revisión automática del repositorio | Entregó contenedores, ejemplo de variables, guía y revisión automática. Reporta pruebas con Podman y Docker en Fedora usando el puerto temporal 55432 (y un socket temporal en Podman), y simulaciones locales de la revisión automática | Sin correcciones que devolver. Leí los cuatro archivos contra 14.2, 14.3 y 15.8, validé la definición de contenedores y comprobé que no quedaron contenedores ni volúmenes de prueba. No repetí sus pruebas de arranque ni sus simulaciones |

### Dudas y decisiones
Las que siguen pendientes esperan la decisión de Cristian.

| Duda | Recomendación | Decisión |
| --- | --- | --- |
| Django REST Framework 3.17 (secciones 0 y 1.1) tiene fallas conocidas que solo se corrigen desde 3.18.2 (CVE-2026-114136, 114137 y 114138; confirmado por el orquestador en PyPI). La revisión automática saldría en rojo desde el paso 1 | Cambiar el documento a `>=3.18.2,<3.19` antes del paso 1 | **Decidió Cristian:** sube a `>=3.18.2,<3.19`. Cristian preparó el documento técnico 1.4.1 y lo sube él |
| Esta computadora solo tiene Python 3.14 y el documento pide 3.12 o 3.13 | Instalar Python 3.13 antes del paso 1 | **Decidió Cristian:** instala Python 3.13 |
| Puerto 5432 ocupado por `guia-postgres` | Que Cristian lo detenga mientras trabaja en TecnoFix | Pendiente |
| Socket de Podman apagado | Que Cristian lo encienda con el comando de la guía | Pendiente |
| Versión de Node en la revisión automática: se usó la 22, el documento no la fija | Confirmarla con el frontend | **Cristian** la confirma con Daniel; pendiente |
| Versión de Mailpit sin fijar | Fijarla a más tardar en el paso 7 | Pendiente |
| Cómo publicar el puerto de la base en desarrollo y no en la revisión con el mismo archivo | Resolverla antes del paso 7 | Pendiente |

Decisiones del agente que Cristian debe revisar: Mailpit solo en la propia computadora y con comprobación de salud; proyecto llamado `tecnofix`; la revisión automática exige todo lo de una parte desde su primer archivo versionado, y comprueba además que las pruebas usen PostgreSQL y que el contrato esté versionado.

### Defectos
Ninguno.

### Comprobaciones y pendientes del paso
- ~~Ejecutar el comando oficial con Podman en la computadora de Cristian.~~ **Hecho por Cristian:** pasó; `db` y `mailpit` quedaron `healthy` y la base escucha en 127.0.0.1:5432.
- Probar PostgreSQL y Mailpit con Docker en Windows. **Decidió Cristian:** la hace Bryan; no frena el paso 1, pero debe pasar antes de abrir el paso 3.
- ~~Ver la primera ejecución de la revisión automática en GitHub.~~ **Comprobado por Cristian:** la ejecución #1 en `backend-plataforma` salió en verde, con backend y frontend omitidos. No se usó un validador de flujos de GitHub: el control de permisos rechazó el comando del agente que incluía la descarga.
- Fusión de `backend-plataforma` en main, a cargo de Cristian.

### Cierre
- Criterios del primer tiempo (15.8): los contenedores se levantan con Podman en Fedora y la base solo se alcanza desde la propia computadora (comprobado por Cristian). La revisión automática corre en cada subida y no falla por lo que todavía no existe (ejecución #1 en GitHub). Falta la prueba con Docker en Windows: la hace Bryan antes del paso 3, según decidió Cristian.
- El paso 1 (arquitecto) se abre en otra sesión, cuando el paso 0 y el documento técnico 1.4.1 estén en main. No se abrió en esta sesión.

### Para el arquitecto (paso 1)
- Los datos de conexión del ejemplo de variables del backend deben coincidir con los de `deploy/.env.example`.
- Las dependencias fijadas y el contrato se suben junto con el backend, o la revisión automática falla. Conviene que las dependencias fijadas incluyan las herramientas de desarrollo.

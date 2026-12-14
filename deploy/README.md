# Guía de despliegue

Todos los comandos se ejecutan en la raíz del repositorio. Están escritos para Fedora con Podman; en Windows son los mismos con `docker` en lugar de `podman`.

| Quiero… | Sección |
|---|---|
| Programar, con la base y el correo en contenedores | [1](#1-desarrollo) |
| Levantar el sistema completo para la revisión | [2](#2-revisión) |
| Levantarlo sin contenedores, porque fallaron | [3](#3-plan-b-sin-contenedores) |
| Dar la demo | [4](#4-guion-de-la-demo) |
| Crear o quitar cuentas desde el servidor | [5](#5-cuentas-desde-el-servidor) |
| Saber qué advertencias de seguridad se aceptaron | [6](#6-advertencias-aceptadas) |
| Saber qué revisa GitHub en cada subida | [7](#7-revisión-automática) |
| Arreglar algo | [8](#8-si-algo-falla) |

**Preparación de Fedora (una sola vez).** `podman compose` necesita un proveedor de Compose instalado (por ejemplo, Docker Compose) y el socket de Podman de tu usuario encendido:

```bash
systemctl --user enable --now podman.socket
```

## 1. Desarrollo

PostgreSQL y Mailpit corren en contenedores; Django y Vite, directo en tu computadora.

La primera vez, copia las variables (en Windows, `copy deploy\.env.example deploy\.env`). Sus datos de conexión deben coincidir con los de `backend/.env`:

```bash
cp deploy/.env.example deploy/.env
```

Para levantar:

```bash
podman compose -f deploy/compose.yaml up -d db mailpit
```

| Servicio | Dirección |
|---|---|
| PostgreSQL 16 | `localhost:5432` |
| Mailpit, entrada de correos (SMTP) | `localhost:1025` |
| Mailpit, bandeja | `http://localhost:8025` |

Los tres puertos solo se alcanzan desde tu propia computadora.

```bash
podman ps                                       # estado: ambos deben decir «healthy»
podman compose -f deploy/compose.yaml logs db   # mensajes de la base de datos
podman compose -f deploy/compose.yaml stop      # detener sin borrar nada
podman compose -f deploy/compose.yaml down      # quitar los contenedores; la base se conserva
```

`down --volumes` **borra también la base de datos**. Los correos de Mailpit son temporales: se pierden al quitar su contenedor.

Un `deploy/.env` anterior a la revisión, sin `MODO_DESPLIEGUE`, sigue sirviendo tal como está: si falta la variable, el modo es el de desarrollo.

## 2. Revisión

### Un día antes

1. **Parte de una copia nueva del repositorio,** en otra carpeta. Así tu `deploy/.env` de desarrollo no se toca.

2. **Genera los secretos.** Crea `deploy/.env` con una clave y una contraseña aleatorias, sin mostrarlas. Si el archivo ya existe, no lo cambia:

   ```bash
   bash deploy/preparar-revision.sh
   ```

3. **Detén los contenedores de desarrollo,** desde la carpeta donde programas. La revisión usa el mismo puerto 8025:

   ```bash
   podman compose -f deploy/compose.yaml stop
   ```

4. **Levanta todo,** de vuelta en la copia nueva. La primera vez descarga las imágenes y tarda unos minutos:

   ```bash
   podman compose -f deploy/compose.yaml up -d --build
   ```

5. **Carga los datos de demostración.** Borra todo lo que haya en la base de la revisión:

   ```bash
   podman compose -f deploy/compose.yaml exec api python manage.py preparar_demo --no-input
   ```

6. **Recorre el guion completo** (sección 4) y prueba una vez el plan B (sección 3), para que sus dependencias queden instaladas.

| Dirección | Qué es |
|---|---|
| `http://localhost:8080` | La aplicación |
| `http://localhost:8025` | Bandeja de los correos de recuperar contraseña |
| `http://localhost:8080/django-admin/` | Panel de administración (pide un superusuario, sección 5) |

**Entra siempre por `localhost`, no por `http://127.0.0.1:8080`.** Ahí la página abre, pero nadie puede iniciar sesión (sección 8).

Solo se abren esos dos puertos, y solo en la propia computadora. La base, el SMTP y la API no se publican.

### Entre el ensayo y la demo: quitar los bloqueos

`preparar_demo` no quita los bloqueos ni los límites que dejó el ensayo:

| Qué queda | A quién afecta | Cuánto dura |
|---|---|---|
| Bloqueo por 5 contraseñas incorrectas | A esa cuenta | 15 minutos |
| Bloqueo por 20 contraseñas incorrectas desde la misma dirección | **A todas las cuentas,** porque en la revisión todas comparten la dirección | 15 minutos |
| Límite de 5 solicitudes de recuperar contraseña | A todos | Una hora |

Espera ese tiempo o quítalos con este comando, en la copia de la revisión. Conviene correrlo siempre después de ensayar y antes de la demo:

```bash
podman compose -f deploy/compose.yaml exec api python manage.py shell -v 0 -c "from django.core.cache import cache; cache.clear()"
```

Borra **todos** los bloqueos y contadores de intentos y de peticiones, de todas las cuentas. No borra órdenes, cuentas, sesiones ni la bitácora. Como apaga por un momento la protección contra quien esté probando contraseñas, córrelo solo en la revisión.

### El día de la revisión

Con las imágenes ya construidas, levanta sin `--build` y vuelve a cargar los datos, para que las fechas de los casos sean las de ese día. Después, quita los bloqueos del ensayo:

```bash
podman compose -f deploy/compose.yaml up -d
podman compose -f deploy/compose.yaml exec api python manage.py preparar_demo --no-input
podman compose -f deploy/compose.yaml exec api python manage.py shell -v 0 -c "from django.core.cache import cache; cache.clear()"
```

Ten internet de todos modos: la letra y los íconos vienen de Google Fonts. Sin conexión todo funciona, pero los íconos se ven como palabras.

### Al terminar

En la copia de la revisión, detén todo; en tu carpeta de desarrollo, vuelve a levantar lo tuyo:

```bash
podman compose -f deploy/compose.yaml stop
```

```bash
podman compose -f deploy/compose.yaml up -d db mailpit
```

### Desarrollo y revisión en la misma computadora

Son dos proyectos de Compose distintos, con sus propios contenedores y volúmenes. Levantar la revisión no toca la base de desarrollo.

| | Desarrollo | Revisión |
|---|---|---|
| `MODO_DESPLIEGUE` | `desarrollo` (o sin la variable) | `revision` |
| Proyecto | `tecnofix` | `tecnofix-revision` |
| Volúmenes | `tecnofix_datos_db` | `tecnofix-revision_datos_db`, `_media` y `_static` |
| Puertos | 5432, 1025 y 8025 | 8080 y 8025 |

Solo chocan en el 8025: por eso se detiene el Mailpit de desarrollo antes de empezar. La base de desarrollo puede quedarse encendida.

La API no arranca con un `deploy/.env` de desarrollo. Es a propósito: usaría la base de quien programa, y `preparar_demo` la borraría.

**En Windows** no está el script de los secretos. Copia `deploy\.env.example` como `deploy\.env`, cambia `MODO_DESPLIEGUE` a `revision`, quita el `#` de `COMPOSE_PROJECT_NAME` y de `SECRET_KEY`, y pon en `SECRET_KEY` y en `DB_PASSWORD` dos valores distintos de este comando:

```powershell
docker run --rm docker.io/library/python:3.13-slim python -c "import secrets; print(secrets.token_urlsafe(48))"
```

## 3. Plan B sin contenedores

Por si Podman falla. Necesita Python 3.12 o 3.13, Node.js 22.22 o posterior y los puertos 8000 y 5173 libres:

```bash
bash deploy/iniciar.sh
```

Instala lo que falte, crea los datos de demostración en SQLite y levanta el backend y el frontend. Cuando termina, muestra la dirección: `http://localhost:5173`. Se detiene con `Ctrl+C`.

- **Los correos salen en esa misma terminal.** El enlace para recuperar la contraseña se copia de ahí.
- **Cada arranque borra los datos del plan B** (`backend/db.sqlite3`) y empieza de cero. Para volver a levantar a media demo sin perder lo hecho:

  ```bash
  bash deploy/iniciar.sh --conservar
  ```

  Hay que volver a iniciar sesión.
- **No toca PostgreSQL,** aunque `backend/.env` apunte ahí, ni los entornos virtuales de `backend/`: usa el suyo, en `deploy/plan-b/`.
- **La primera vez necesita internet.** Después, ya no.
- El panel de administración queda en `http://localhost:8000/django-admin/`.
- **Límite conocido:** si muchas personas inician sesión bien en el mismo instante, alguna puede ver «Demasiados intentos», aunque no se haya equivocado. La pantalla puede pedir que espere 15 minutos, pero la cuenta no queda bloqueada: basta con volver a intentarlo.

**Windows.** El script es `deploy/iniciar.ps1`. Se escribió y se revisó en Fedora; **todavía no se ha ejecutado en Windows.** El plan B obligatorio es el de Linux.

```powershell
powershell -ExecutionPolicy Bypass -File deploy\iniciar.ps1
```

## 4. Guion de la demo

Dura unos 5 minutos. Todas las cuentas usan la contraseña `demo1234`.

**Antes de empezar:** corre `preparar_demo` y abre dos ventanas del navegador en `http://localhost:8080`, una normal para el personal y una privada para la clienta. Así no hay que cerrar la sesión de una para ver la otra. En la privada, entra de una vez como `maria`.

| # | Momento | Ventana y usuario | Qué se hace | Qué se muestra |
|---|---|---|---|---|
| 1 | Recepción | Personal: `ana` | **Nueva orden** → en Cliente escribe «María» (con acento) y elige a María López Hernández → elige un equipo → escribe la falla, la categoría, la fecha estimada y el técnico Luis → **Registrar orden** | El folio nuevo se asigna solo y aparece el ticket listo para **Imprimir** |
| 2 | Técnico | Personal: `luis` | En **Mi panel** abre la **#1002** → **Iniciar diagnóstico** → **Enviar cotización**: escribe el diagnóstico, busca el servicio «carga» y pon 150 en Cargo por diagnóstico | Su tablero por estado; el servicio llena los precios; la orden pasa a «Esperando aprobación» |
| 3 | Cliente | Clienta: `maria` | En **Mis órdenes**, la **#1001** → **Revisar cotización** → **Aprobar reparación** | Solo ve sus órdenes; el desglose, y que el diagnóstico se cobra si rechaza; el avance cambia a «En reparación» |
| 4 | Entrega | Personal: `ana` | En **Órdenes** escribe `1003` y presiona Enter → **Registrar entrega** → Efectivo → **Registrar entrega** → **Ver ticket con la entrega** | El monto a cobrar ya calculado y la garantía que empieza hoy |
| 5 | Calificación | Clienta: `maria` | **Mis órdenes** → la **#1005** → **Ver seguimiento** → **Calificar** → 5 estrellas → **Enviar calificación** | Queda en solo lectura: no se puede calificar dos veces |
| 6 | Reportes | Personal: `roberto` | **Reportes** → **Ingresos** → **Descargar PDF** | El cobro de la #1003 ya está contado; gráfica, tabla y archivo |
| 7 | Auditoría | Personal: `roberto` | **Bitácora de seguridad** | Los accesos de toda la demo y el reporte que se acaba de exportar, con su fecha y su IP |

**En el paso 7,** debajo de los accesos de la demo salen los eventos de ejemplo que carga `preparar_demo`. Se reconocen por la IP 192.168.1.20, e incluyen un «Cuenta bloqueada» de `ana.ramirez`: no es un problema de la demo. Los accesos de la demo muestran todos la misma IP, una interna de la red de Podman, porque así llega a Nginx todo lo que entra desde esta computadora.

**Si sobra tiempo o preguntan:**

| Caso | Cómo se ve |
|---|---|
| Equipo que se devuelve sin reparar | `ana`, orden **#1004** → **Registrar devolución**: cobra solo el diagnóstico |
| Garantía vigente y vencida | `ana`: la **#1005** (entregada hace 5 días) tiene el botón **Orden de garantía**; la **#1006** (hace 45) ya no |
| Equipo sin arreglo | `luis`, orden **#1011** (la urgente, primera de **Por diagnosticar** en **Mi panel**) → **Marcar sin reparación** → escribe el motivo |
| Recuperar contraseña | En el inicio de sesión, **¿Olvidaste tu contraseña?** → `joseluis@example.com` → abre el enlace que llega a `http://localhost:8025` → **Guardar contraseña** |
| Bloqueo por intentos | 5 contraseñas incorrectas con un mismo usuario lo bloquean 15 minutos. Usa uno que ya no necesites |

Hay un límite de 10 inicios de sesión por minuto: no entres y salgas muy rápido.

## 5. Cuentas desde el servidor

Se corren con el sistema de la revisión levantado. `preparar_demo` borra todas las cuentas, también estas: créalas después.

**Crear un administrador de la aplicación.** Pide usuario, correo y contraseña. Sirve para el primer administrador o si nadie puede entrar. No da acceso al panel:

```bash
podman compose -f deploy/compose.yaml exec api python manage.py crear_administrador
```

**Crear un superusuario,** para entrar a `/django-admin/`. No entra a la aplicación:

```bash
podman compose -f deploy/compose.yaml exec api python manage.py createsuperuser
```

**Quitar un superusuario solo se puede desde aquí.** En el panel las cuentas son de solo lectura y la aplicación no maneja superusuarios. Cambia `panel` por su nombre de usuario; debe responder `1`:

```bash
podman compose -f deploy/compose.yaml exec api python manage.py shell -v 0 -c "from apps.cuentas.models import Usuario; print(Usuario.objects.filter(username='panel', is_superuser=True).update(is_superuser=False, is_staff=False, is_active=False))"
```

## 6. Advertencias aceptadas

```bash
podman compose -f deploy/compose.yaml exec api python manage.py check --deploy
```

Debe mostrar estas cuatro y ninguna otra. Todas piden HTTPS, y la revisión es local por HTTP:

| Advertencia | Qué pide | Por qué se acepta |
|---|---|---|
| `security.W004` | HSTS | Obligaría al navegador a usar HTTPS en `localhost`, donde no hay certificado |
| `security.W008` | Redirigir a HTTPS | No hay a dónde redirigir |
| `security.W012` | Cookie de sesión `Secure` | El navegador podría no mandarla por HTTP y nadie entraría |
| `security.W016` | Cookie CSRF `Secure` | Igual que la anterior |

Con un certificado, `HTTPS=1` en `deploy/.env` activa HSTS y las dos cookies `Secure`. Falta además configurar el certificado en `nginx.conf` y la redirección, que no son parte de esta entrega.

## 7. Revisión automática

`.github/workflows/ci.yml` corre en GitHub en cada push y pull request.

- **Backend:** instala, revisa estilo y formato, corre las pruebas con cobertura contra PostgreSQL 16, regenera `docs/api/openapi.yaml` y falla si cambió, y busca librerías con fallas conocidas.
- **Frontend:** `npm ci`, `npm run build` y `npm test`.

Cada parte se revisa desde que su carpeta tiene un archivo en el repositorio. Antes de eso aparece como omitida; después, si le falta algo (por ejemplo, `requirements.lock`, `package-lock.json` o el contrato), la revisión falla.

## 8. Si algo falla

Para ver qué pasa: `podman ps` (todos deben decir «healthy») y `podman compose -f deploy/compose.yaml logs api`, o `web`, `db` y `mailpit`.

- **«Falta deploy/.env…»**: no existe el archivo. Para programar, cópialo del ejemplo (sección 1); para la revisión, corre `preparar-revision.sh` (sección 2).
- **«address already in use» en el 8025**: sigue encendido el Mailpit de desarrollo. Detenlo (sección 2, paso 3) y repite el comando.
- **«Tu sesión de seguridad caducó. Recarga la página.» al iniciar sesión, y recargar no lo arregla**: entraste por `http://127.0.0.1:8080`. El sistema solo acepta inicios de sesión desde `http://localhost:8080`.
- **«Demasiados intentos» al iniciar sesión o al recuperar la contraseña**: espera, o quita los bloqueos (sección 2).
- **El puerto 5432 está ocupado**: otro PostgreSQL lo está usando. Detenlo antes de levantar el de desarrollo.
- **La API no arranca y su registro dice que `deploy/.env` no es el de la revisión**: estás en la carpeta de desarrollo. Usa la copia nueva. Si ya corriste el comando ahí, quita lo que quedó con `podman compose -f deploy/compose.yaml rm -sf api web`; la base no se toca.
- **«password authentication failed»**: PostgreSQL solo lee la contraseña al crear la base, y `deploy/.env` cambió después. Recupera el archivo anterior. Si era la base de la revisión y no importa perderla, `down --volumes` en **esa** carpeta la borra y el siguiente `up` la crea de nuevo.
- **No encuentra `podman.sock`**: el socket de Podman está apagado. Repite la preparación de Fedora.
- **Reiniciaste la computadora y no están arriba**: repite el comando de levantar.
- **Nada de esto funcionó y la revisión es ahora**: plan B (sección 3).

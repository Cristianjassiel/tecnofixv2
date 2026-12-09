# Base de datos y correo de desarrollo

Para programar, PostgreSQL y Mailpit corren en contenedores. Todos los comandos se ejecutan en la raíz del repositorio.

## Preparación (una sola vez)

**Fedora con Podman.** `podman compose` necesita un proveedor de Compose instalado (por ejemplo, Docker Compose) y el socket de Podman de tu usuario encendido:

```bash
systemctl --user enable --now podman.socket
cp deploy/.env.example deploy/.env
```

**Windows con Docker Desktop (PowerShell).**

```powershell
copy deploy\.env.example deploy\.env
```

`deploy/.env` no se sube al repositorio. Sus datos de conexión deben coincidir con los de `backend/.env`.

## Levantar

```bash
podman compose -f deploy/compose.yaml up -d db mailpit
```

En Windows es el mismo comando con `docker` en lugar de `podman`, igual que en el resto de la guía.

| Servicio | Dirección |
|---|---|
| PostgreSQL 16 | `localhost:5432` |
| Mailpit, entrada de correos (SMTP) | `localhost:1025` |
| Mailpit, bandeja | `http://localhost:8025` |

Los tres puertos solo se alcanzan desde tu propia computadora.

## Uso diario

```bash
podman ps                                             # estado: ambos deben decir «healthy»
podman compose -f deploy/compose.yaml logs db         # mensajes de la base de datos
podman compose -f deploy/compose.yaml stop            # detener sin borrar nada
podman compose -f deploy/compose.yaml down            # quitar los contenedores; la base se conserva
podman compose -f deploy/compose.yaml down --volumes  # BORRA también la base de datos
```

Los correos de Mailpit son temporales: se pierden al quitar su contenedor.

## Si algo falla

- **«Falta DB_NAME…»**: no existe `deploy/.env`. Repite la preparación.
- **No encuentra `podman.sock`**: el socket de Podman está apagado. Repite la preparación.
- **El puerto 5432 está ocupado**: otro PostgreSQL lo está usando. Detenlo antes de levantar este.
- **Cambiaste la contraseña en `deploy/.env` y no entra**: PostgreSQL solo la lee al crear la base. Para usar la nueva hay que borrar la base con `down --volumes` y levantar de nuevo.
- **Reiniciaste la computadora y no están arriba**: repite el comando de levantar.

## Revisión automática

`.github/workflows/ci.yml` corre en GitHub en cada push y pull request.

- **Backend:** instala, revisa estilo y formato, corre las pruebas con cobertura contra PostgreSQL 16, regenera `docs/api/openapi.yaml` y falla si cambió, y busca librerías con fallas conocidas.
- **Frontend:** `npm ci` y `npm run build`.

Cada parte se revisa desde que su carpeta tiene un archivo en el repositorio. Antes de eso aparece como omitida; después, si le falta algo (por ejemplo, `requirements.lock`, `package-lock.json` o el contrato), la revisión falla.

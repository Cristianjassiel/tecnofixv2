#!/bin/sh
# Arranque del contenedor de la API: prepara la base y los estáticos, y deja
# corriendo el comando del contenedor (Gunicorn).
set -eu

# Con el deploy/.env de desarrollo, la API usaría la base de quien programa, y
# preparar_demo la borraría. Se detiene antes de tocarla.
if [ "${MODO_DESPLIEGUE:-}" != "revision" ] || [ -z "${SECRET_KEY:-}" ]; then
    echo "ERROR: deploy/.env no es el de la revisión (falta MODO_DESPLIEGUE=revision o SECRET_KEY)." >&2
    echo "En una copia nueva del repositorio, corre deploy/preparar-revision.sh (en Windows, deploy/preparar-revision.ps1). Ver deploy/README.md." >&2
    exit 1
fi

python manage.py migrate --no-input
python manage.py createcachetable
python manage.py collectstatic --no-input --verbosity 0

exec "$@"

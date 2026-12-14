#!/usr/bin/env bash
# Prepara deploy/.env para la revisión, con secretos aleatorios que nacen y se
# quedan en esta computadora. No los muestra y nunca reemplaza un deploy/.env.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

if [ -e .env ] || [ -L .env ]; then
    echo "Ya existe deploy/.env y no se cambió." >&2
    echo "Si es el de desarrollo, prepara la revisión en una copia nueva del repositorio." >&2
    echo "Si es el de una revisión anterior, ya sirve: su contraseña es la de esa base." >&2
    exit 1
fi

aleatorio() { # cantidad de letras y números
    # Solo letras y números, para que compose no interprete ningún símbolo.
    python3 -c 'import secrets, string, sys
print("".join(secrets.choice(string.ascii_letters + string.digits) for _ in range(int(sys.argv[1]))))' "$1"
}
clave_secreta="$(aleatorio 64)"
contrasena_de_la_base="$(aleatorio 40)"

umask 077      # el archivo nace legible solo por quien lo crea
set -o noclobber
cat > .env <<FIN
# Revisión. Lo generó deploy/preparar-revision.sh. No se sube al repositorio.
MODO_DESPLIEGUE=revision
COMPOSE_PROJECT_NAME=tecnofix-revision
DB_NAME=tecnofix
DB_USER=tecnofix
DB_PASSWORD=$contrasena_de_la_base
SECRET_KEY=$clave_secreta
FIN
echo "Listo: se creó deploy/.env con secretos nuevos (solo tu usuario puede leerlo)."
echo "Sigue con: podman compose -f deploy/compose.yaml up -d --build"

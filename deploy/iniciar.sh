#!/usr/bin/env bash
# Plan B sin contenedores, en Linux (documento técnico, sección 14.3).
#
#   bash deploy/iniciar.sh               borra los datos del plan B y empieza de cero
#   bash deploy/iniciar.sh --conservar   vuelve a levantar con los datos que ya tenía
#
# Usa SQLite (backend/db.sqlite3) y el correo en esta terminal, aunque exista un
# backend/.env con PostgreSQL: las variables de aquí mandan sobre ese archivo.
# Trae su propio entorno virtual (deploy/plan-b/venv); no toca los de backend/.
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENTORNO="$RAIZ/deploy/plan-b/venv"
PUERTO_API=8000
PUERTO_WEB=5173

fallar() { echo "ERROR: $*" >&2; exit 1; }

preparar=1
case "${1:-}" in
    "") ;;
    --conservar) preparar=0 ;;
    *) fallar "opción desconocida: $1. Solo existe --conservar." ;;
esac

# ---------- Comprobaciones ----------
python=""
for candidato in python3.13 python3.12 python3; do
    if "$candidato" -c 'import sys; sys.exit(sys.version_info[:2] not in ((3, 12), (3, 13)))' 2>/dev/null; then
        python="$candidato"
        break
    fi
done
[ -n "$python" ] || fallar "hace falta Python 3.12 o 3.13 (en Fedora: sudo dnf install python3.13)."
command -v npm >/dev/null || fallar "hace falta Node.js 22 con npm (en Fedora: sudo dnf install nodejs22)."
node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 22) ? 0 : 1)' \
    || fallar "hace falta Node.js 22.22 o posterior; tienes $(node --version)."

for puerto in "$PUERTO_API" "$PUERTO_WEB"; do
    if (exec 3<>"/dev/tcp/127.0.0.1/$puerto") 2>/dev/null; then
        fallar "el puerto $puerto está ocupado. Cierra el programa que lo usa y vuelve a intentar."
    fi
done

# ---------- Configuración: todo se fija aquí ----------
export DJANGO_SETTINGS_MODULE=config.settings.dev
export DEBUG=1
export ALLOWED_HOSTS=localhost,127.0.0.1
export CSRF_TRUSTED_ORIGINS="http://localhost:$PUERTO_WEB"
export FRONTEND_URL="http://localhost:$PUERTO_WEB"
export DB_ENGINE=sqlite
export EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend
export HTTPS=0
export CONFIAR_EN_X_FORWARDED_FOR=0
export PYTHONUNBUFFERED=1
export VITE_DATOS=api
# Nueva en cada arranque: al reiniciar hay que volver a iniciar sesión.
SECRET_KEY="$("$python" -c 'import secrets; print(secrets.token_urlsafe(64))')"
export SECRET_KEY

# ---------- Dependencias (con todo ya instalado no necesitan internet) ----------
echo "== Dependencias del backend"
if ! "$ENTORNO/bin/python" -c '' 2>/dev/null; then
    "$python" -m venv --clear "$ENTORNO"
fi
"$ENTORNO/bin/python" -m pip install --quiet --disable-pip-version-check \
    -r "$RAIZ/backend/requirements.txt" -c "$RAIZ/backend/requirements.lock"

echo "== Dependencias del frontend"
cd "$RAIZ/frontend"
if ! npm ls --all >/dev/null 2>&1; then
    npm ci --no-audit --no-fund
fi

# ---------- Base de datos ----------
cd "$RAIZ/backend"
# preparar_demo borra todo: antes se comprueba que la base sea la de SQLite.
"$ENTORNO/bin/python" manage.py shell --verbosity 0 -c '
from django.db import connection
if connection.vendor != "sqlite":
    raise SystemExit("La base no es SQLite: no se tocó nada.")
' || fallar "no se pudo comprobar la base de datos."
if [ "$preparar" = 1 ]; then
    echo "== Datos de demostración (SQLite)"
    "$ENTORNO/bin/python" manage.py preparar_demo --no-input
else
    echo "== Se conservan los datos de backend/db.sqlite3"
    "$ENTORNO/bin/python" manage.py migrate --no-input --verbosity 0
    "$ENTORNO/bin/python" manage.py createcachetable
fi

# ---------- Backend y frontend ----------
# Cada uno en su grupo de procesos, para cerrarlos completos al salir.
set -m
procesos=()
cerrar() {
    trap - EXIT INT TERM
    for proceso in "${procesos[@]}"; do
        kill -TERM -- "-$proceso" 2>/dev/null || true
    done
    wait 2>/dev/null || true
    echo
    echo "Plan B detenido. Para volver con los mismos datos: bash deploy/iniciar.sh --conservar"
}
trap cerrar EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

"$ENTORNO/bin/python" manage.py runserver --noreload "127.0.0.1:$PUERTO_API" </dev/null &
procesos+=("$!")
cd "$RAIZ/frontend"
npm run dev </dev/null &
procesos+=("$!")

listo() { "$python" -c 'import sys, urllib.request; urllib.request.urlopen(sys.argv[1], timeout=2)' "$1" 2>/dev/null; }
for intento in $(seq 1 60); do
    if listo "http://localhost:$PUERTO_WEB/api/salud/"; then
        echo
        echo "================================================================"
        echo "  Aplicación: http://localhost:$PUERTO_WEB"
        echo "  Correos: aparecen aquí mismo, en esta terminal"
        echo "  Para detener todo: Ctrl+C"
        echo "================================================================"
        break
    fi
    [ "$intento" -lt 60 ] || fallar "el sistema no respondió en un minuto. Revisa los mensajes de arriba."
    sleep 1
done

# Si uno de los dos termina, se cierra el otro.
wait -n || true
fallar "el backend o el frontend se detuvo. Revisa los mensajes de arriba."

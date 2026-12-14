# Plan B sin contenedores, en Windows (documento técnico, sección 14.3).
# AVISO: este script todavía no se ha probado en una computadora con Windows.
#
#   powershell -ExecutionPolicy Bypass -File deploy\iniciar.ps1              borra los datos del plan B y empieza de cero
#   powershell -ExecutionPolicy Bypass -File deploy\iniciar.ps1 -Conservar   vuelve a levantar con los datos que ya tenía
#
# Usa SQLite (backend\db.sqlite3) y el correo en la ventana del backend, aunque
# exista un backend\.env con PostgreSQL: las variables de aquí mandan.
param([switch]$Conservar)
$ErrorActionPreference = "Stop"

$Raiz = Split-Path -Parent $PSScriptRoot
$Entorno = Join-Path $Raiz "deploy\plan-b\venv"
$Python = Join-Path $Entorno "Scripts\python.exe"

function Comprobar([string]$Mensaje) {
    if ($LASTEXITCODE -ne 0) { throw $Mensaje }
}

foreach ($Puerto in 8000, 5173) {
    if (Get-NetTCPConnection -LocalPort $Puerto -State Listen -ErrorAction SilentlyContinue) {
        throw "El puerto $Puerto está ocupado. Cierra el programa que lo usa y vuelve a intentar."
    }
}

# ---------- Configuración: todo se fija aquí ----------
$env:DJANGO_SETTINGS_MODULE = "config.settings.dev"
$env:DEBUG = "1"
$env:ALLOWED_HOSTS = "localhost,127.0.0.1"
$env:CSRF_TRUSTED_ORIGINS = "http://localhost:5173"
$env:FRONTEND_URL = "http://localhost:5173"
$env:DB_ENGINE = "sqlite"
$env:EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"
$env:HTTPS = "0"
$env:CONFIAR_EN_X_FORWARDED_FOR = "0"
$env:PYTHONUNBUFFERED = "1"
$env:PYTHONUTF8 = "1"
$env:VITE_DATOS = "api"

# ---------- Dependencias ----------
Write-Host "== Dependencias del backend"
if (-not (Test-Path $Python)) {
    py -3.13 -m venv $Entorno
    Comprobar "No se pudo crear el entorno virtual. Hace falta Python 3.13."
}
# Nueva en cada arranque: al reiniciar hay que volver a iniciar sesión.
$env:SECRET_KEY = & $Python -c "import secrets; print(secrets.token_urlsafe(64))"
& $Python -m pip install --quiet --disable-pip-version-check -r "$Raiz\backend\requirements.txt" -c "$Raiz\backend\requirements.lock"
Comprobar "No se pudieron instalar las dependencias del backend."

Write-Host "== Dependencias del frontend"
Set-Location "$Raiz\frontend"
if (-not (Test-Path "node_modules\.package-lock.json")) {
    npm.cmd ci --no-audit --no-fund
    Comprobar "No se pudieron instalar las dependencias del frontend. Hace falta Node.js 22."
}

# ---------- Base de datos ----------
Set-Location "$Raiz\backend"
# preparar_demo borra todo: antes se comprueba que la base sea la de SQLite.
& $Python manage.py shell --verbosity 0 -c "from django.db import connection; raise SystemExit(connection.vendor != 'sqlite')"
Comprobar "La base no es SQLite: no se tocó nada."
if ($Conservar) {
    & $Python manage.py migrate --no-input --verbosity 0
    Comprobar "No se pudo actualizar la base de datos."
    & $Python manage.py createcachetable
} else {
    & $Python manage.py preparar_demo --no-input
}
Comprobar "No se pudo preparar la base de datos."

# ---------- Backend y frontend ----------
# El backend va en su propia ventana: ahí salen los correos.
$Backend = Start-Process -FilePath $Python -ArgumentList "manage.py", "runserver", "--noreload", "127.0.0.1:8000" -WorkingDirectory "$Raiz\backend" -PassThru
try {
    Write-Host ""
    Write-Host "  Aplicación: http://localhost:5173"
    Write-Host "  Correos: en la ventana del backend"
    Write-Host "  Para detener todo: Ctrl+C aquí"
    Write-Host ""
    Set-Location "$Raiz\frontend"
    npm.cmd run dev
} finally {
    if (-not $Backend.HasExited) { Stop-Process -Id $Backend.Id }
    Set-Location $Raiz
}

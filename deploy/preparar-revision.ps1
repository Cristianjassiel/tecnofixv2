# Prepara deploy\.env para la revisión en Windows, con secretos aleatorios que
# nacen y se quedan en esta computadora. No los muestra y nunca reemplaza un
# deploy\.env. Es el equivalente de preparar-revision.sh: si cambias uno, cambia
# el otro.
# AVISO: este script todavía no se ha probado en una computadora con Windows.
#
#   powershell -ExecutionPolicy Bypass -File deploy\preparar-revision.ps1
#
# Sirve en Windows PowerShell 5.1 y en PowerShell 7, sin instalar nada más.
$ErrorActionPreference = "Stop"

# Ruta completa: las funciones de .NET no siguen la carpeta actual de PowerShell.
$Destino = Join-Path $PSScriptRoot ".env"

if (Get-Item -LiteralPath $Destino -Force -ErrorAction SilentlyContinue) {
    Write-Host "Ya existe deploy\.env y no se cambió."
    Write-Host "Si es el de desarrollo, prepara la revisión en una copia nueva del repositorio."
    Write-Host "Si es el de una revisión anterior, ya sirve: su contraseña es la de esa base."
    exit 1
}

function Get-TextoAleatorio([int]$Cantidad) {
    # Solo letras y números, para que compose no interprete ningún símbolo.
    $Letras = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
    $Texto = New-Object System.Text.StringBuilder
    $Azar = New-Object byte[] 1
    $Generador = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        while ($Texto.Length -lt $Cantidad) {
            $Generador.GetBytes($Azar)
            # 248 = 62 x 4. Del 248 al 255 se descartan: con ellos, las primeras
            # letras saldrían más que las demás.
            if ($Azar[0] -lt 248) {
                [void]$Texto.Append($Letras[$Azar[0] % 62])
            }
        }
    } finally {
        $Generador.Dispose()
    }
    return $Texto.ToString()
}

$Contenido = @(
    "# Revisión. Lo generó deploy/preparar-revision.ps1. No se sube al repositorio."
    "MODO_DESPLIEGUE=revision"
    "COMPOSE_PROJECT_NAME=tecnofix-revision"
    "DB_NAME=tecnofix"
    "DB_USER=tecnofix"
    "DB_PASSWORD=$(Get-TextoAleatorio 40)"
    "SECRET_KEY=$(Get-TextoAleatorio 64)"
    ""
) -join "`n"

# Se escribe en un archivo temporal y al final se le cambia el nombre. Así nunca
# queda un .env a medias, y Move falla si entretanto apareció otro .env.
$Temporal = Join-Path $PSScriptRoot (".env." + [System.IO.Path]::GetRandomFileName())
$SoloTuUsuario = $false
try {
    [System.IO.File]::Open($Temporal, [System.IO.FileMode]::CreateNew).Close()

    # Permisos antes de escribir los secretos. Si el disco no los maneja (por
    # ejemplo, exFAT), se sigue con los de la carpeta y se avisa al final.
    try {
        $Usuario = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
        icacls.exe $Temporal /inheritance:r /grant:r "*${Usuario}:F" | Out-Null
        $SoloTuUsuario = ($LASTEXITCODE -eq 0)
    } catch {
        $SoloTuUsuario = $false
    }

    # UTF-8 sin BOM y con saltos de línea LF.
    [System.IO.File]::WriteAllText($Temporal, $Contenido, (New-Object System.Text.UTF8Encoding($false)))
    [System.IO.File]::Move($Temporal, $Destino)
} finally {
    if (Test-Path -LiteralPath $Temporal) { Remove-Item -LiteralPath $Temporal -Force }
}

Write-Host "Listo: se creó deploy\.env con secretos nuevos."
if (-not $SoloTuUsuario) {
    Write-Host "Aviso: no se pudo limitar a tu usuario. Lo puede leer quien tenga acceso a esta carpeta."
}
Write-Host "Sigue con: docker compose -f deploy/compose.yaml up -d --build"

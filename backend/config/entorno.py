"""Lectura de las variables de entorno del backend (sección 4.3).

Las variables reales del sistema siempre mandan. El archivo ``backend/.env``
(que nunca se sube al repositorio) solo completa las que falten, para que en
desarrollo baste con copiar ``.env.example`` como ``.env``.
"""

import os
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured

DIRECTORIO_BACKEND = Path(__file__).resolve().parent.parent
ARCHIVO_DE_ENTORNO = DIRECTORIO_BACKEND / ".env"

VALORES_VERDADEROS = {"1", "true", "si", "sí", "yes", "on"}
VALORES_FALSOS = {"0", "false", "no", "off", ""}


def cargar_archivo_de_entorno(ruta=ARCHIVO_DE_ENTORNO):
    """Agrega al entorno las variables de ``ruta`` que todavía no existan."""
    ruta = Path(ruta)
    if not ruta.is_file():
        return
    for numero_de_linea, linea in enumerate(
        ruta.read_text(encoding="utf-8").splitlines(), 1
    ):
        linea = linea.strip()
        if not linea or linea.startswith("#"):
            continue
        if linea.startswith("export "):
            linea = linea[len("export ") :].strip()
        nombre, separador, valor = linea.partition("=")
        nombre = nombre.strip()
        if not separador or not nombre:
            raise ImproperlyConfigured(
                f"La línea {numero_de_linea} de {ruta.name} no tiene la forma NOMBRE=valor."
            )
        valor = valor.strip()
        if len(valor) >= 2 and valor[0] == valor[-1] and valor[0] in {'"', "'"}:
            valor = valor[1:-1]
        os.environ.setdefault(nombre, valor)


def leer_texto(nombre, predeterminado=None):
    """Devuelve la variable como texto. Sin valor predeterminado, es obligatoria."""
    valor = os.environ.get(nombre)
    if valor is None or valor == "":
        if predeterminado is None:
            raise ImproperlyConfigured(
                f"Falta la variable de entorno {nombre}. Copia backend/.env.example como "
                "backend/.env o defínela en el entorno."
            )
        return predeterminado
    return valor


def leer_booleano(nombre, predeterminado=False):
    """Interpreta 1/0, true/false, si/no. Sin variable, usa el predeterminado."""
    valor = os.environ.get(nombre)
    if valor is None:
        return predeterminado
    valor = valor.strip().lower()
    if valor in VALORES_VERDADEROS:
        return True
    if valor in VALORES_FALSOS:
        return False
    raise ImproperlyConfigured(f"La variable {nombre} debe ser 1 o 0; tiene «{valor}».")


def leer_lista(nombre, predeterminado=""):
    """Lista separada por comas, sin elementos vacíos."""
    valor = os.environ.get(nombre, predeterminado)
    return [elemento.strip() for elemento in valor.split(",") if elemento.strip()]

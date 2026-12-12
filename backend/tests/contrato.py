"""Compara cada respuesta real con lo que promete ``docs/api/openapi.yaml``."""

import copy
import json
import re
from functools import cache

import yaml
from django.conf import settings
from jsonschema import Draft4Validator, FormatChecker
from rest_framework.test import APIClient

RUTA_DEL_CONTRATO = settings.BASE_DIR.parent / "docs" / "api" / "openapi.yaml"
METODOS = ("get", "post", "put", "patch", "delete")

# Errores del protocolo: tienen la forma única (5.4), pero el documento no pide
# declararlos operación por operación.
CODIGOS_GENERICOS = {405, 406, 415, 500}

CODIGOS_POR_ESTADO = {
    400: {"VALIDACION"},
    401: {"SESION_EXPIRADA", "CREDENCIALES_INVALIDAS"},
    403: {"SIN_PERMISO", "TOKEN_SEGURIDAD_INVALIDO"},
    404: {"NO_ENCONTRADO"},
    409: {"CONFLICTO"},
    429: {"DEMASIADAS_SOLICITUDES"},
    405: {"DESCONOCIDO"},
    406: {"DESCONOCIDO"},
    415: {"DESCONOCIDO"},
    500: {"DESCONOCIDO"},
}


def _estricto(nodo):
    """Pasa un esquema de OpenAPI 3.0 a JSON Schema: acepta ``null`` donde el
    contrato lo dice y rechaza las claves que el contrato no menciona."""
    if isinstance(nodo, list):
        return [_estricto(hijo) for hijo in nodo]
    if not isinstance(nodo, dict):
        return nodo
    nuevo = {clave: _estricto(valor) for clave, valor in nodo.items()}
    if nuevo.get("type") == "object" and "properties" in nuevo:
        nuevo.setdefault("additionalProperties", False)
    if nuevo.pop("nullable", False):
        nuevo = {"anyOf": [{"type": "null"}, nuevo]}
    return nuevo


@cache
def documento():
    return yaml.safe_load(RUTA_DEL_CONTRATO.read_text(encoding="utf-8"))


@cache
def _componentes():
    return _estricto(copy.deepcopy(documento()["components"]))


def operaciones():
    """Todas las operaciones: (método, ruta) -> definición."""
    return {
        (metodo, ruta): definicion
        for ruta, metodos in documento()["paths"].items()
        for metodo, definicion in metodos.items()
        if metodo in METODOS
    }


@cache
def _rutas():
    return [
        (re.compile("^" + re.sub(r"\{[^}]+\}", "[^/]+", ruta) + "$"), ruta)
        for ruta in sorted(documento()["paths"], key=lambda ruta: ruta.count("{"))
    ]


def operacion_de(metodo, url):
    for patron, ruta in _rutas():
        if patron.match(url):
            return ruta, documento()["paths"][ruta].get(metodo.lower())
    return None, None


def fallas_de_forma(respuesta):
    """Un error de la API solo puede tener la forma de la sección 5.4."""
    estado = respuesta.status_code
    try:
        cuerpo = json.loads(respuesta.content)
    except ValueError:
        return [f"{estado}: el cuerpo no es JSON: {respuesta.content[:80]!r}"]
    if not isinstance(cuerpo, dict):
        return [f"{estado}: el cuerpo no es un objeto: {cuerpo!r}"]
    esperadas = {"mensaje", "codigo"}
    if estado == 400:
        esperadas.add("errores")
    if estado == 429:
        esperadas.add("reintentarEn")
    fallas = []
    if set(cuerpo) != esperadas:
        fallas.append(f"{estado}: claves {sorted(cuerpo)} en vez de {esperadas}")
    if cuerpo.get("codigo") not in CODIGOS_POR_ESTADO.get(estado, {"DESCONOCIDO"}):
        fallas.append(f"{estado}: código {cuerpo.get('codigo')!r}")
    if not isinstance(cuerpo.get("mensaje"), str) or not cuerpo["mensaje"].strip():
        fallas.append(f"{estado}: mensaje {cuerpo.get('mensaje')!r}")
    if estado == 400:
        errores = cuerpo.get("errores")
        if not isinstance(errores, dict) or not errores:
            fallas.append(f"400 sin errores: {errores!r}")
        else:
            for campo, texto in errores.items():
                if not isinstance(texto, str) or not texto or "_" in campo:
                    fallas.append(f"400: error mal formado {campo!r}: {texto!r}")
    if estado == 429:
        segundos = cuerpo.get("reintentarEn")
        if not isinstance(segundos, int) or segundos < 0:
            fallas.append(f"429: reintentarEn {segundos!r}")
    return fallas


def fallas_de_contrato(metodo, url, respuesta):
    """Diferencias entre la respuesta y el contrato; lista vacía si coincide."""
    ruta, definicion = operacion_de(metodo, url)
    estado = respuesta.status_code
    fallas = fallas_de_forma(respuesta) if estado >= 400 and url != RUTA_SALUD else []
    if definicion is None or (
        estado in CODIGOS_GENERICOS and str(estado) not in definicion["responses"]
    ):
        return fallas
    quien = f"{metodo.upper()} {ruta} → {estado}"
    declarada = definicion["responses"].get(str(estado))
    if declarada is None:
        return [*fallas, f"{quien}: código no declarado en el contrato"]
    contenidos = declarada.get("content")
    if not contenidos:
        if getattr(respuesta, "content", b""):
            fallas.append(f"{quien}: el contrato no promete cuerpo")
        return fallas
    tipo = respuesta.headers.get("Content-Type", "").split(";")[0]
    if tipo not in contenidos:
        return [*fallas, f"{quien}: tipo {tipo!r} no declarado"]
    if tipo != "application/json":
        return fallas
    esquema = {
        **_estricto(copy.deepcopy(contenidos[tipo]["schema"])),
        "components": _componentes(),
    }
    validador = Draft4Validator(esquema, format_checker=FormatChecker())
    for error in validador.iter_errors(json.loads(respuesta.content)):
        lugar = ".".join(str(parte) for parte in error.absolute_path) or "(raíz)"
        fallas.append(f"{quien}: {lugar}: {error.message[:200]}")
    return fallas


RUTA_SALUD = "/api/salud/"


class ClienteDeContrato(APIClient):
    """``APIClient`` que compara **cada** respuesta de la API con el contrato.

    Con ``comparar=False`` solo se usa donde la prueba busca justamente una
    respuesta que no está en el contrato (por ejemplo, un error 500).
    """

    def __init__(self, *args, comparar=True, **opciones):
        self.comparar = comparar
        opciones.setdefault("raise_request_exception", False)
        super().__init__(*args, **opciones)

    def request(self, **entorno):
        respuesta = super().request(**entorno)
        metodo, url = entorno["REQUEST_METHOD"], entorno["PATH_INFO"]
        if self.comparar and url.startswith("/api/") and metodo.lower() in METODOS:
            fallas = fallas_de_contrato(metodo, url, respuesta)
            if fallas:
                raise AssertionError(
                    "La respuesta no coincide con el contrato:\n" + "\n".join(fallas)
                )
        return respuesta

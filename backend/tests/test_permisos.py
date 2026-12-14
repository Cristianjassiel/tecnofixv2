"""Matriz de permisos: cada permiso por cada rol contra un endpoint real, y las
copias de la matriz iguales (secciones 7.1 a 7.3 y 15.7)."""

import re

from django.conf import settings
from django.db import transaction
from django.test import SimpleTestCase
from django.urls import URLPattern, get_resolver

from apps.cuentas.models import Rol
from apps.cuentas.permisos import MATRIZ

from .contrato import operaciones
from .utilidades import PETICIONES, ROLES, PruebaTransversal, enviar, navegador

DOCUMENTOS = settings.BASE_DIR.parent / "docs" / "backend"
COLUMNAS = ROLES

# Decisión de Cristian: el administrador tiene estos permisos, pero el paso lo
# hace solo el técnico asignado (tabla 9.1), así que responde 403.
SOLO_EL_TECNICO_ASIGNADO = {
    "/api/ordenes/{folio}/cotizar/",
    "/api/ordenes/{folio}/terminar/",
    "/api/ordenes/{folio}/marcar-sin-reparacion/",
}


def matriz_de(texto):
    """Lee una tabla Markdown de permisos: permiso -> roles con palomita."""
    matriz = {}
    for linea in texto.splitlines():
        celdas = [celda.strip() for celda in linea.strip().strip("|").split("|")]
        if len(celdas) >= 5 and re.fullmatch(r"`[a-z]+:[a-z]+`", celdas[0]):
            matriz[celdas[0].strip("`")] = tuple(
                rol
                for rol, celda in zip(COLUMNAS, celdas[1:5], strict=True)
                if celda == "✔"
            )
    return matriz


class CopiasDeLaMatrizTests(SimpleTestCase):
    """Las tres copias: código, documentos y frontend."""

    def test_codigo_igual_al_documento_tecnico(self):
        texto = (DOCUMENTOS / "documento-tecnico.md").read_text(encoding="utf-8")
        seccion = texto.split("### 7.2 ", 1)[1].split("### 7.3 ", 1)[0]
        self.assertEqual(matriz_de(seccion), dict(MATRIZ))

    def test_codigo_igual_al_documento_de_permisos(self):
        texto = (DOCUMENTOS / "permisos.md").read_text(encoding="utf-8")
        seccion = texto.split("## Matriz", 1)[1].split("\n## ", 1)[0]
        self.assertEqual(matriz_de(seccion), dict(MATRIZ))

    def test_codigo_igual_a_la_copia_del_frontend(self):
        ruta = settings.BASE_DIR.parent / "frontend/src/domain/auth/permisos.js"
        texto = ruta.read_text(encoding="utf-8")
        letras = dict(re.findall(r'^const ([CRTA]) = "(\w+)";', texto, re.MULTILINE))
        tabla = texto.split("MATRIZ_DE_PERMISOS = Object.freeze({", 1)[1]
        tabla = tabla.split("\n});", 1)[0]
        copia = {
            permiso: tuple(letras[letra] for letra in re.findall(r"[A-Z]", roles))
            for permiso, roles in re.findall(r'"([a-z]+:[a-z]+)": \[([^\]]*)\]', tabla)
        }
        self.assertEqual(copia, dict(MATRIZ))

    def test_cada_permiso_protege_al_menos_un_endpoint(self):
        usados = {definicion["x-permiso"] for definicion in operaciones().values()}
        self.assertEqual(usados - {"publico", "sesion"}, set(MATRIZ))


class SinHuecosTests(SimpleTestCase):
    """Nada queda sin probar: rutas reales = contrato = peticiones de la suite."""

    def test_toda_operacion_con_sesion_tiene_su_peticion(self):
        con_sesion = {
            clave
            for clave, definicion in operaciones().items()
            if definicion["x-permiso"] != "publico"
        }
        self.assertEqual(con_sesion, set(PETICIONES))

    def test_toda_ruta_real_esta_en_el_contrato(self):
        reales = set()

        def recorrer(patrones, prefijo=""):
            for patron in patrones:
                ruta = prefijo + str(patron.pattern)
                if isinstance(patron, URLPattern):
                    reales.add(ruta)
                else:
                    recorrer(patron.url_patterns, ruta)

        recorrer(get_resolver().url_patterns)
        normalizar = lambda ruta: re.sub(
            r"<[^>]+>+|\{[^}]+\}|\(\?P<\w+>.*?\)(?=/|$)", "*", ruta
        )
        api = {
            "/" + re.sub(r"[\^$]|\\Z", "", normalizar(ruta)).lstrip("/")
            for ruta in reales
            if ruta.startswith("api/")
        }
        contrato = {normalizar(ruta) for _metodo, ruta in operaciones()}
        self.assertEqual({ruta for ruta in api if not ruta.endswith("/")}, set())
        self.assertEqual(api, contrato)


class MatrizPorRolTests(PruebaTransversal):
    def test_cada_permiso_con_cada_rol(self):
        """Con permiso responde el éxito del contrato; sin permiso, 403."""
        probados = 0
        for (metodo, ruta), definicion in operaciones().items():
            permiso = definicion["x-permiso"]
            if permiso in ("publico", "sesion"):
                continue
            for rol in ROLES:
                with (
                    self.subTest(permiso=permiso, rol=rol, ruta=ruta, metodo=metodo),
                    transaction.atomic(),
                ):
                    peticion = PETICIONES[metodo, ruta](self)
                    respuesta = enviar(navegador(self.por_rol[rol]), metodo, peticion)
                    negado = rol not in MATRIZ[permiso] or (
                        rol == Rol.ADMINISTRADOR and ruta in SOLO_EL_TECNICO_ASIGNADO
                    )
                    if negado:
                        self.assertError(respuesta, 403, "SIN_PERMISO")
                    else:
                        exitos = [c for c in definicion["responses"] if c < "300"]
                        self.assertEqual(
                            [str(respuesta.status_code)],
                            exitos,
                            respuesta.content[:300],
                        )
                    probados += 1
                    transaction.set_rollback(True)
        self.assertEqual(probados % len(ROLES), 0)
        self.assertGreaterEqual(probados, len(MATRIZ) * len(ROLES))

    def test_la_sesion_publica_los_permisos_de_la_matriz(self):
        for rol in ROLES:
            with self.subTest(rol=rol):
                datos = navegador(self.por_rol[rol]).get("/api/auth/me/").json()
                self.assertEqual(datos["usuario"]["rol"], rol)
                self.assertEqual(
                    set(datos["permisos"]),
                    {permiso for permiso, roles in MATRIZ.items() if rol in roles},
                )

    def test_un_usuario_sin_rol_no_puede_nada(self):
        self.recepcionista.groups.clear()
        cliente = navegador(self.recepcionista)
        for (metodo, ruta), preparar in PETICIONES.items():
            if operaciones()[metodo, ruta]["x-permiso"] == "sesion":
                continue
            with self.subTest(ruta=ruta, metodo=metodo):
                respuesta = enviar(cliente, metodo, preparar(self))
                self.assertError(respuesta, 403, "SIN_PERMISO")

    def test_el_cambio_de_rol_vale_en_la_sesion_abierta(self):
        """Quitar el rol corta el acceso aunque la sesión siga abierta."""
        sesion = navegador(self.recepcionista)
        self.assertEqual(sesion.get("/api/clientes/").status_code, 200)
        respuesta = navegador(self.administrador).patch(
            f"/api/usuarios/{self.recepcionista.pk}/",
            {"rol": "tecnico", "especialidad": "general"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertError(sesion.get("/api/clientes/"), 403, "SIN_PERMISO")

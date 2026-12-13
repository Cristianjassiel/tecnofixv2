"""``docs/backend/permisos.md`` y ``permisos.py`` tienen exactamente la misma matriz (7.1)."""

import re

from django.conf import settings
from django.test import SimpleTestCase

from apps.cuentas.models import Rol
from apps.cuentas.permisos import MATRIZ

RUTA_DEL_DOCUMENTO = settings.BASE_DIR.parent / "docs" / "backend" / "permisos.md"
COLUMNAS = (Rol.CLIENTE, Rol.RECEPCIONISTA, Rol.TECNICO, Rol.ADMINISTRADOR)
FILA = re.compile(r"^\|\s*`(?P<permiso>[a-z]+:[a-z]+)`\s*\|(?P<celdas>.*)\|\s*$")


def matriz_del_documento():
    """Lee la tabla de la sección «Matriz»: permiso -> roles marcados con ✔."""
    texto = RUTA_DEL_DOCUMENTO.read_text(encoding="utf-8")
    seccion = texto.split("## Matriz", 1)[1].split("\n## ", 1)[0]
    matriz = {}
    for linea in seccion.splitlines():
        coincidencia = FILA.match(linea.strip())
        if not coincidencia:
            continue
        celdas = [celda.strip() for celda in coincidencia["celdas"].split("|")]
        if len(celdas) != len(COLUMNAS):
            raise AssertionError(f"La fila no tiene 4 columnas de roles: {linea}")
        permiso = coincidencia["permiso"]
        if permiso in matriz:
            raise AssertionError(f"Permiso repetido en el documento: {permiso}")
        matriz[permiso] = tuple(
            rol for rol, celda in zip(COLUMNAS, celdas, strict=True) if celda == "✔"
        )
    return matriz


class DocumentoDePermisosTests(SimpleTestCase):
    def test_el_documento_y_el_codigo_tienen_la_misma_matriz(self):
        documento = matriz_del_documento()
        codigo = {permiso: tuple(roles) for permiso, roles in MATRIZ.items()}
        self.assertEqual(list(documento), list(codigo), "Mismos permisos, mismo orden")
        for permiso, roles in codigo.items():
            with self.subTest(permiso=permiso):
                self.assertEqual(set(documento[permiso]), set(roles))

    def test_las_celdas_solo_estan_vacias_o_con_palomita(self):
        texto = RUTA_DEL_DOCUMENTO.read_text(encoding="utf-8")
        seccion = texto.split("## Matriz", 1)[1].split("\n## ", 1)[0]
        for linea in seccion.splitlines():
            coincidencia = FILA.match(linea.strip())
            if coincidencia:
                for celda in coincidencia["celdas"].split("|"):
                    self.assertIn(celda.strip(), ("", "✔"), linea)

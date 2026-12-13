"""Fábrica de la bitácora de seguridad para las pruebas (secciones 3.1, 8.6 y 13.2).

Escribe siempre con ``registrar_auditoria()``, el único camino permitido.
"""

from apps.core.auditoria import registrar_auditoria
from apps.core.models import AccionAuditoria


def crear_registro_auditoria(
    accion=AccionAuditoria.LOGIN_CORRECTO,
    usuario=None,
    *,
    objeto=None,
    detalle=None,
    request=None,
):
    return registrar_auditoria(
        accion, usuario, objeto=objeto, detalle=detalle, request=request
    )

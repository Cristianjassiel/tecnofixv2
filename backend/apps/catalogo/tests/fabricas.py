"""Fábricas del catálogo para las pruebas de todos los agentes (secciones 3.1 y 13.2)."""

import itertools
from decimal import Decimal

from apps.catalogo.models import Accesorio, Servicio, TipoEquipo

_consecutivo = itertools.count(1)


def crear_servicio(
    nombre=None,
    *,
    tipo_equipo=TipoEquipo.CELULAR,
    precio_refaccion=Decimal("850.00"),
    precio_mano_obra=Decimal("400.00"),
    activo=True,
):
    return Servicio.objects.create(
        nombre=nombre or f"Servicio de prueba {next(_consecutivo)}",
        tipo_equipo=tipo_equipo,
        precio_refaccion=precio_refaccion,
        precio_mano_obra=precio_mano_obra,
        activo=activo,
    )


def crear_accesorio(nombre=None):
    """Crea el accesorio o devuelve el existente con ese nombre (el nombre es único)."""
    if nombre is None:
        nombre = f"Accesorio de prueba {next(_consecutivo)}"
    accesorio, _ = Accesorio.objects.get_or_create(nombre=nombre)
    return accesorio

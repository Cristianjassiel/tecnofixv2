"""Reglas del catálogo de servicios (documento técnico, secciones 8.6 y 10).

- Los servicios no se borran: se activan o se desactivan.
- Cada cambio de precio deja ``precio_cambiado`` en la bitácora de seguridad,
  con los dos precios antes y después.
- Cada activación o desactivación deja ``servicio_activado`` o
  ``servicio_desactivado``, con ``activo`` antes y después.

Todo ocurre en una transacción, con la fila bloqueada, para que el «antes» de
la bitácora sea el valor real en el momento del cambio.
"""

from django.db import transaction

from apps.catalogo.models import Servicio
from apps.core.auditoria import registrar_auditoria
from apps.core.models import AccionAuditoria

CAMPOS_EDITABLES = (
    "nombre",
    "tipo_equipo",
    "precio_refaccion",
    "precio_mano_obra",
    "activo",
)
CAMPOS_DE_PRECIO = ("precio_refaccion", "precio_mano_obra")


def _precios(servicio):
    return {campo: getattr(servicio, campo) for campo in CAMPOS_DE_PRECIO}


def _registrar_cambio_de_activo(servicio, activo_antes, usuario, request):
    accion = (
        AccionAuditoria.SERVICIO_ACTIVADO
        if servicio.activo
        else AccionAuditoria.SERVICIO_DESACTIVADO
    )
    registrar_auditoria(
        accion,
        usuario,
        objeto=servicio,
        detalle={
            "nombre": servicio.nombre,
            "antes": {"activo": activo_antes},
            "despues": {"activo": servicio.activo},
        },
        request=request,
    )


@transaction.atomic
def crear_servicio(datos, usuario, request=None):
    """Da de alta un servicio con los datos ya validados por el serializer."""
    valores = {campo: datos[campo] for campo in CAMPOS_EDITABLES if campo in datos}
    return Servicio.objects.create(**valores)


@transaction.atomic
def actualizar_servicio(servicio, datos, usuario, request=None):
    """Edita un servicio y deja en la bitácora los cambios de precio y de estado."""
    servicio = Servicio.objects.select_for_update().get(pk=servicio.pk)
    precios_antes = _precios(servicio)
    activo_antes = servicio.activo

    for campo in CAMPOS_EDITABLES:
        if campo in datos:
            setattr(servicio, campo, datos[campo])
    servicio.save()
    # El «después» se lee de la base: así guarda los precios como quedaron.
    servicio.refresh_from_db()

    precios_despues = _precios(servicio)
    if precios_despues != precios_antes:
        registrar_auditoria(
            AccionAuditoria.PRECIO_CAMBIADO,
            usuario,
            objeto=servicio,
            detalle={
                "nombre": servicio.nombre,
                "antes": precios_antes,
                "despues": precios_despues,
            },
            request=request,
        )
    if servicio.activo != activo_antes:
        _registrar_cambio_de_activo(servicio, activo_antes, usuario, request)
    return servicio


@transaction.atomic
def cambiar_activo(servicio, activo, usuario, request=None):
    """Activa o desactiva un servicio.

    Si ya estaba en ese estado no cambia nada ni deja registro: la bitácora
    solo guarda cambios reales.
    """
    servicio = Servicio.objects.select_for_update().get(pk=servicio.pk)
    activo_antes = servicio.activo
    if activo_antes == activo:
        return servicio
    servicio.activo = activo
    servicio.save(update_fields=["activo"])
    _registrar_cambio_de_activo(servicio, activo_antes, usuario, request)
    return servicio


def activar_servicio(servicio, usuario, request=None):
    return cambiar_activo(servicio, True, usuario, request)


def desactivar_servicio(servicio, usuario, request=None):
    return cambiar_activo(servicio, False, usuario, request)

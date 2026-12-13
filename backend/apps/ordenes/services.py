"""Servicios de la orden de servicio (documento técnico, secciones 9.1 a 9.3).

Cada acción corre en una transacción, bloquea la fila de la orden, revisa la
propiedad, asigna los campos extra y llama a ``flujo.cambiar_estado``. Si un
paso falla, no se guarda nada. Los servicios no saben de HTTP: lanzan las
excepciones de ``apps.core.errores`` o las de DRF (``NotFound`` y
``ValidationError``) y la vista responde.
"""

from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import NotFound, ValidationError

from apps.catalogo.models import Accesorio, Servicio
from apps.clientes.models import Equipo
from apps.core.errores import Conflicto
from apps.cuentas.models import Rol, Usuario, rol_de

from . import flujo
from .models import (
    Calificacion,
    Cotizacion,
    Estado,
    EvidenciaFoto,
    OrdenServicio,
    Prioridad,
)
from .selectors import ordenes_visibles

# Días que se dan por defecto a una orden de garantía para su fecha estimada:
# el cuerpo de ``garantia/`` no la trae (ver el reporte de la fase B3).
DIAS_ESTIMADOS_DE_GARANTIA = 5

CERO = Decimal("0.00")


# ---------------------------------------------------------------------------
# Piezas comunes
# ---------------------------------------------------------------------------


def bloquear_orden(usuario, folio):
    """Orden visible para ``usuario`` con la fila bloqueada hasta el fin de la
    transacción. Lo que no existe o no es del usuario responde 404."""
    try:
        return (
            ordenes_visibles(usuario).select_for_update(of=("self",)).get(folio=folio)
        )
    except OrdenServicio.DoesNotExist:
        raise NotFound() from None


def obtener_orden(usuario, folio):
    """Orden visible para ``usuario`` (sin bloquear); 404 si no lo es."""
    try:
        return ordenes_visibles(usuario).get(folio=folio)
    except OrdenServicio.DoesNotExist:
        raise NotFound() from None


def tecnico_valido(id_tecnico):
    """Usuario activo con rol de técnico, o ``None`` si no se asigna."""
    if id_tecnico is None:
        return None
    tecnico = Usuario.objects.filter(pk=id_tecnico, is_active=True).first()
    if tecnico is None or rol_de(tecnico) != Rol.TECNICO:
        raise ValidationError({"tecnico": "Elige un técnico activo de la lista."})
    return tecnico


# ---------------------------------------------------------------------------
# Alta y edición
# ---------------------------------------------------------------------------


@transaction.atomic
def registrar_orden(usuario, datos):
    """Registra una orden nueva en ``recibido``. ``datos`` viene validado del
    serializer (incluida la fecha estimada no anterior a hoy).

    La fila del equipo queda bloqueada hasta el fin de la transacción, igual
    que al editarlo o borrarlo en ``apps.clientes.services`` (QA-18): una
    edición o un borrado simultáneos esperan a la orden y entonces la ven, y si
    el equipo se borró antes, el alta responde como equipo inexistente. El
    cliente de la orden es el del equipo ya bloqueado."""
    try:
        equipo = Equipo.objects.select_for_update().get(pk=datos["equipo"])
    except Equipo.DoesNotExist:
        raise ValidationError({"equipo": "Elige un equipo registrado."}) from None
    tecnico = tecnico_valido(datos.get("tecnico"))
    ids_de_accesorios = set(datos.get("accesorios") or [])
    accesorios = list(Accesorio.objects.filter(pk__in=ids_de_accesorios))
    if len(accesorios) != len(ids_de_accesorios):
        raise ValidationError({"accesorios": "Elige accesorios de la lista."})
    return flujo.registrar_orden(
        usuario,
        accesorios=accesorios,
        equipo=equipo,
        tecnico=tecnico,
        falla_reportada=datos["falla_reportada"],
        categoria_falla=datos["categoria_falla"],
        otros_accesorios=datos.get("otros_accesorios", ""),
        prioridad=datos.get("prioridad", Prioridad.NORMAL),
        fecha_entrega_estimada=datos["fecha_entrega_estimada"],
    )


@transaction.atomic
def editar_orden(usuario, folio, datos):
    """Cambia técnico, prioridad o fecha estimada. 409 si la orden está cerrada."""
    orden = bloquear_orden(usuario, folio)
    if orden.esta_cerrada:
        raise Conflicto("La orden ya está cerrada y no se puede editar.")
    if "tecnico" in datos:
        orden.tecnico = tecnico_valido(datos["tecnico"])
    if "prioridad" in datos:
        orden.prioridad = datos["prioridad"]
    if "fecha_entrega_estimada" in datos:
        orden.fecha_entrega_estimada = datos["fecha_entrega_estimada"]
    orden.save(update_fields=["tecnico", "prioridad", "fecha_entrega_estimada"])
    return orden


# ---------------------------------------------------------------------------
# Transiciones (tabla 9.1)
# ---------------------------------------------------------------------------


@transaction.atomic
def iniciar_diagnostico(usuario, folio, comentario=""):
    orden = bloquear_orden(usuario, folio)
    flujo.validar_accion(orden, "iniciarDiagnostico", usuario)
    return flujo.cambiar_estado(orden, Estado.DIAGNOSTICO, usuario, comentario)


@transaction.atomic
def cotizar(usuario, folio, datos):
    """Guarda el diagnóstico, crea la cotización y pasa la orden a revisión.

    El servicio del catálogo es opcional, pero si viene debe estar activo y ser
    del tipo de equipo de la orden. En una orden de garantía el cargo de
    diagnóstico siempre es 0.
    """
    orden = bloquear_orden(usuario, folio)
    flujo.validar_accion(orden, "cotizar", usuario)

    servicio = None
    if datos.get("servicio") is not None:
        servicio = Servicio.objects.filter(
            pk=datos["servicio"], activo=True, tipo_equipo=orden.equipo.tipo
        ).first()
        if servicio is None:
            raise ValidationError(
                {"servicio": "Elige un servicio activo para este tipo de equipo."}
            )
    cargo_diagnostico = CERO if orden.es_de_garantia else datos["cargo_diagnostico"]

    orden.diagnostico_tecnico = datos["diagnostico_tecnico"]
    Cotizacion.objects.create(
        orden=orden,
        servicio=servicio,
        costo_refaccion=datos["costo_refaccion"],
        costo_mano_obra=datos["costo_mano_obra"],
        cargo_diagnostico=cargo_diagnostico,
    )
    return flujo.cambiar_estado(orden, Estado.REVISION, usuario)


def _responder_cotizacion(usuario, folio, accion, aprobada, comentario=""):
    orden = bloquear_orden(usuario, folio)
    nuevo_estado = flujo.validar_accion(orden, accion, usuario)
    cotizacion = Cotizacion.objects.select_for_update().get(orden=orden)
    cotizacion.aprobada = aprobada
    cotizacion.fecha_respuesta = timezone.now()
    cotizacion.save(update_fields=["aprobada", "fecha_respuesta"])
    return flujo.cambiar_estado(orden, nuevo_estado, usuario, comentario)


@transaction.atomic
def aprobar(usuario, folio):
    return _responder_cotizacion(usuario, folio, "aprobar", aprobada=True)


@transaction.atomic
def rechazar(usuario, folio, comentario=""):
    return _responder_cotizacion(
        usuario, folio, "rechazar", aprobada=False, comentario=comentario
    )


@transaction.atomic
def terminar(usuario, folio, notas_reparacion, costo_final):
    orden = bloquear_orden(usuario, folio)
    flujo.validar_accion(orden, "terminar", usuario)
    orden.notas_reparacion = notas_reparacion
    orden.costo_final = costo_final
    return flujo.cambiar_estado(orden, Estado.TERMINADO, usuario)


@transaction.atomic
def entregar(usuario, folio, metodo_pago):
    orden = bloquear_orden(usuario, folio)
    flujo.validar_accion(orden, "entregar", usuario)
    orden.metodo_pago = metodo_pago
    return flujo.cambiar_estado(orden, Estado.ENTREGADO, usuario)


@transaction.atomic
def marcar_sin_reparacion(usuario, folio, comentario):
    if not (comentario or "").strip():
        raise ValidationError({"comentario": "Escribe por qué no tiene arreglo."})
    orden = bloquear_orden(usuario, folio)
    flujo.validar_accion(orden, "marcarSinReparacion", usuario)
    return flujo.cambiar_estado(orden, Estado.RECHAZADO, usuario, comentario)


@transaction.atomic
def devolver(usuario, folio, metodo_pago):
    """Devuelve el equipo sin reparar y cobra el diagnóstico: ``costo_final`` es
    el cargo de diagnóstico de la cotización, o 0 si no hubo cotización."""
    orden = bloquear_orden(usuario, folio)
    flujo.validar_accion(orden, "devolver", usuario)
    cotizacion = Cotizacion.objects.filter(orden=orden).first()
    orden.costo_final = cotizacion.cargo_diagnostico if cotizacion else CERO
    orden.metodo_pago = metodo_pago
    return flujo.cambiar_estado(orden, Estado.DEVUELTO, usuario)


# ---------------------------------------------------------------------------
# Acciones que no cambian el estado
# ---------------------------------------------------------------------------


@transaction.atomic
def calificar(usuario, folio, puntuacion, comentario=""):
    """El cliente dueño califica una sola vez una orden entregada o devuelta."""
    orden = bloquear_orden(usuario, folio)
    if not flujo.es_dueno(orden, usuario):
        raise NotFound()
    if not orden.esta_cerrada:
        raise Conflicto("Solo puedes calificar una orden entregada o devuelta.")
    if Calificacion.objects.filter(orden=orden).exists():
        raise Conflicto("Esta orden ya tiene calificación.")
    Calificacion.objects.create(
        orden=orden, puntuacion=puntuacion, comentario=comentario or ""
    )
    return orden


@transaction.atomic
def registrar_garantia(usuario, folio, falla_reportada, categoria_falla):
    """Crea una orden de garantía ligada a una orden entregada y dentro de sus
    días de garantía. Una orden devuelta nunca tiene garantía."""
    original = bloquear_orden(usuario, folio)
    if original.estado != Estado.ENTREGADO:
        raise Conflicto("Solo una orden entregada tiene garantía.")
    if not original.en_garantia:
        raise Conflicto("La garantía de esta orden ya venció.")
    return flujo.registrar_orden(
        usuario,
        equipo=original.equipo,
        falla_reportada=falla_reportada,
        categoria_falla=categoria_falla,
        prioridad=Prioridad.NORMAL,
        fecha_entrega_estimada=timezone.localdate()
        + timedelta(days=DIAS_ESTIMADOS_DE_GARANTIA),
        orden_original=original,
    )


@transaction.atomic
def subir_evidencia(usuario, folio, imagen, momento):
    """Guarda una foto ya validada (JPG o PNG de máximo 5 MB). El nombre del
    archivo lo genera el modelo: aleatorio, nunca consecutivo ni basado en el folio."""
    orden = bloquear_orden(usuario, folio)
    return EvidenciaFoto.objects.create(orden=orden, imagen=imagen, momento=momento)

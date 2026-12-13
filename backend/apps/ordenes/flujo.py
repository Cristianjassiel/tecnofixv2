"""Máquina de estados de la orden (documento técnico, secciones 9.1 y 9.2).

Aquí vive el único camino para cambiar el estado de una orden
(``cambiar_estado``) y el cálculo de las acciones que el usuario actual puede
hacer sobre ella (``acciones_permitidas``). Los dos usan la misma tabla
``TRANSICIONES``, así que lo que se ofrece en ``accionesPermitidas`` es lo que
la API deja hacer.

Nadie escribe el estado de una orden fuera de este módulo. Única excepción:
las fábricas de datos de prueba y los comandos de datos de demostración, que
crean cada orden ya en su estado.
"""

from django.db import transaction
from django.db.models import Model, prefetch_related_objects
from django.utils import timezone

from apps.core.errores import SinPermiso, TransicionInvalida
from apps.cuentas.models import Rol, rol_de
from apps.cuentas.permisos import puede

from .models import Estado, HistorialEstado, OrdenServicio

TRANSICIONES = {
    (Estado.RECIBIDO, Estado.DIAGNOSTICO): "ordenes:diagnosticar",
    (Estado.DIAGNOSTICO, Estado.REVISION): "ordenes:cotizar",
    (Estado.REVISION, Estado.ARREGLANDO): "ordenes:aprobar",
    (Estado.REVISION, Estado.RECHAZADO): "ordenes:aprobar",
    (Estado.ARREGLANDO, Estado.TERMINADO): "ordenes:terminar",
    (Estado.TERMINADO, Estado.ENTREGADO): "ordenes:entregar",
    (Estado.DIAGNOSTICO, Estado.RECHAZADO): "ordenes:diagnosticar",
    (Estado.RECHAZADO, Estado.DEVUELTO): "ordenes:devolver",
}

# Nombre de cada transición en ``accionesPermitidas`` (tabla de 9.2).
ACCION_DE_TRANSICION = {
    (Estado.RECIBIDO, Estado.DIAGNOSTICO): "iniciarDiagnostico",
    (Estado.DIAGNOSTICO, Estado.REVISION): "cotizar",
    (Estado.REVISION, Estado.ARREGLANDO): "aprobar",
    (Estado.REVISION, Estado.RECHAZADO): "rechazar",
    (Estado.ARREGLANDO, Estado.TERMINADO): "terminar",
    (Estado.TERMINADO, Estado.ENTREGADO): "entregar",
    (Estado.DIAGNOSTICO, Estado.RECHAZADO): "marcarSinReparacion",
    (Estado.RECHAZADO, Estado.DEVUELTO): "devolver",
}

TRANSICION_DE_ACCION = {
    accion: transicion for transicion, accion in ACCION_DE_TRANSICION.items()
}

# Orden de la tabla de 9.2: así sale la lista de ``accionesPermitidas``.
ORDEN_DE_ACCIONES = (
    "editar",
    "iniciarDiagnostico",
    "cotizar",
    "aprobar",
    "rechazar",
    "terminar",
    "entregar",
    "marcarSinReparacion",
    "devolver",
    "calificar",
    "registrarGarantia",
    "subirEvidencia",
)

# Condición extra de propiedad de cada transición (tabla 9.1).
SOLO_TECNICO_ASIGNADO = "tecnico_asignado"
TECNICO_ASIGNADO_O_ADMINISTRADOR = "tecnico_asignado_o_administrador"
SOLO_DUENO = "dueno"

CONDICION_DE_TRANSICION = {
    (Estado.RECIBIDO, Estado.DIAGNOSTICO): TECNICO_ASIGNADO_O_ADMINISTRADOR,
    (Estado.DIAGNOSTICO, Estado.REVISION): SOLO_TECNICO_ASIGNADO,
    (Estado.REVISION, Estado.ARREGLANDO): SOLO_DUENO,
    (Estado.REVISION, Estado.RECHAZADO): SOLO_DUENO,
    (Estado.ARREGLANDO, Estado.TERMINADO): SOLO_TECNICO_ASIGNADO,
    (Estado.DIAGNOSTICO, Estado.RECHAZADO): SOLO_TECNICO_ASIGNADO,
}

MENSAJE_SOLO_TECNICO_ASIGNADO = "Solo el técnico asignado puede hacer este paso."


# ---------------------------------------------------------------------------
# Reglas de la tabla 9.1
# ---------------------------------------------------------------------------


def es_tecnico_asignado(orden, usuario):
    return orden.tecnico_id is not None and orden.tecnico_id == usuario.pk


def es_dueno(orden, usuario):
    return orden.equipo.cliente.usuario_id == usuario.pk


def cumple_condicion(orden, usuario, transicion):
    """``True`` si el usuario cumple la condición de propiedad de la transición."""
    condicion = CONDICION_DE_TRANSICION.get(transicion)
    if condicion == SOLO_TECNICO_ASIGNADO:
        return es_tecnico_asignado(orden, usuario)
    if condicion == TECNICO_ASIGNADO_O_ADMINISTRADOR:
        return es_tecnico_asignado(orden, usuario) or (
            rol_de(usuario) == Rol.ADMINISTRADOR
        )
    if condicion == SOLO_DUENO:
        return es_dueno(orden, usuario)
    return True


def validar_accion(orden, accion, usuario):
    """Revisa, sin tocar nada, que ``usuario`` pueda hacer la transición
    ``accion`` (un nombre de ``accionesPermitidas``) sobre la orden: que la
    orden esté en el estado de origen de esa acción (si no, 409), que el rol
    tenga el permiso y que el usuario cumpla la condición de propiedad (si no,
    403). Devuelve el estado de destino.

    Se revisa por acción y no solo por par de estados porque ``rechazar`` y
    ``marcarSinReparacion`` llegan los dos a ``rechazado`` desde estados
    distintos. Los servicios la llaman antes de asignar los campos extra, para
    que una acción inválida no deje rastros; ``cambiar_estado`` vuelve a
    revisar la tabla y el permiso.
    """
    origen, destino = TRANSICION_DE_ACCION[accion]
    if orden.estado != origen:
        raise TransicionInvalida()
    if not puede(usuario, TRANSICIONES[(origen, destino)]):
        raise SinPermiso()
    if not cumple_condicion(orden, usuario, (origen, destino)):
        raise SinPermiso(MENSAJE_SOLO_TECNICO_ASIGNADO)
    return destino


# ---------------------------------------------------------------------------
# Único camino para cambiar el estado (9.2)
# ---------------------------------------------------------------------------


@transaction.atomic
def cambiar_estado(orden, nuevo_estado, usuario, comentario=""):
    """Valida la transición y el permiso, guarda la orden completa y escribe
    exactamente un registro en el historial.

    Quien llama ya abrió la transacción, bloqueó la fila con
    ``select_for_update()``, revisó la propiedad y asignó los campos extra
    (``costo_final``, ``metodo_pago``...) para que este ``save()`` los guarde.
    """
    permiso = TRANSICIONES.get((orden.estado, nuevo_estado))
    if permiso is None:
        raise TransicionInvalida()
    if not puede(usuario, permiso):
        raise SinPermiso()

    anterior = orden.estado
    orden.estado = nuevo_estado
    if (
        nuevo_estado in (Estado.ENTREGADO, Estado.DEVUELTO)
        and orden.fecha_entrega is None
    ):
        orden.fecha_entrega = timezone.now()
    orden.save()

    HistorialEstado.objects.create(
        orden=orden,
        estado_anterior=anterior,
        estado_nuevo=nuevo_estado,
        usuario=usuario,
        comentario=comentario or "",
    )
    return orden


@transaction.atomic
def registrar_orden(usuario, accesorios=(), **campos):
    """Crea una orden nueva, que nace en ``recibido``, con el registro inicial
    del historial (de «sin estado» a ``recibido``). El folio lo asigna el modelo.

    ``campos`` son los del modelo (``equipo``, ``tecnico``, ``falla_reportada``...);
    ``recibida_por`` es ``usuario``.
    """
    orden = OrdenServicio.objects.create(recibida_por=usuario, **campos)
    if accesorios:
        orden.accesorios.add(*accesorios)
    HistorialEstado.objects.create(
        orden=orden,
        estado_anterior=None,
        estado_nuevo=Estado.RECIBIDO,
        usuario=usuario,
    )
    return orden


# ---------------------------------------------------------------------------
# Acciones permitidas (5.5 y 9.2)
# ---------------------------------------------------------------------------


def puede_editar(orden, usuario):
    return puede(usuario, "ordenes:editar") and not orden.esta_cerrada


def tiene_calificacion(orden):
    return hasattr(orden, "calificacion")


def puede_calificar(orden, usuario):
    return (
        puede(usuario, "ordenes:calificar")
        and es_dueno(orden, usuario)
        and orden.esta_cerrada
        and not tiene_calificacion(orden)
    )


def puede_registrar_garantia(orden, usuario):
    return puede(usuario, "ordenes:garantia") and orden.en_garantia


def puede_subir_evidencia(orden, usuario):
    return puede(usuario, "evidencias:subir")


def acciones_permitidas(orden, usuario):
    """Acciones que ``usuario`` puede hacer ahora sobre ``orden``, sin repetidos
    y en el orden de la tabla 9.2 (contrato 4.5).

    Supone que la orden salió de ``ordenes_visibles(usuario)``.
    """
    if usuario is None or not getattr(usuario, "is_authenticated", False):
        return []
    # Una sola consulta de grupos para todas las revisiones de permisos.
    if isinstance(usuario, Model):
        prefetch_related_objects([usuario], "groups")

    acciones = set()
    if puede_editar(orden, usuario):
        acciones.add("editar")
    for transicion, permiso in TRANSICIONES.items():
        if transicion[0] != orden.estado:
            continue
        if puede(usuario, permiso) and cumple_condicion(orden, usuario, transicion):
            acciones.add(ACCION_DE_TRANSICION[transicion])
    if puede_calificar(orden, usuario):
        acciones.add("calificar")
    if puede_registrar_garantia(orden, usuario):
        acciones.add("registrarGarantia")
    if puede_subir_evidencia(orden, usuario):
        acciones.add("subirEvidencia")
    return [accion for accion in ORDEN_DE_ACCIONES if accion in acciones]

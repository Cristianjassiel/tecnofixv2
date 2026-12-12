"""Reglas de negocio de clientes y equipos (secciones 2.3, 6.1, 6.3 y 10).

- El correo del cliente es opcional, pero único si existe (sin distinguir mayúsculas).
- El número de serie del equipo es único por cliente y se guarda en mayúsculas.
- Nada se borra en cascada: un cliente con equipos registrados no se elimina,
  aunque sus equipos no tengan órdenes, y un equipo con órdenes tampoco.
- Un cliente con cuenta activa del portal no se elimina: primero se desactiva.
- Un equipo con órdenes no cambia de cliente.

Las funciones no conocen ``request`` ni HTTP: reciben datos ya validados por el
serializer y lanzan ``ValidationError`` (400) o ``Conflicto`` (409).
"""

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.db.models import ProtectedError
from rest_framework.exceptions import ValidationError

from apps.core.errores import Conflicto

from .models import Cliente, Equipo

MENSAJE_CORREO_REPETIDO = "Ya existe un cliente con ese correo."
MENSAJE_SERIE_REPETIDA = "Este cliente ya tiene un equipo con ese número de serie."
MENSAJE_CLIENTE_CON_EQUIPOS = (
    "No se puede eliminar el cliente porque tiene equipos registrados. "
    "Elimina primero sus equipos."
)
MENSAJE_CLIENTE_CON_CUENTA = (
    "No se puede eliminar el cliente porque tiene una cuenta activa del portal. "
    "Desactiva primero su cuenta del portal."
)
MENSAJE_EQUIPO_CON_ORDENES_CAMBIA_CLIENTE = (
    "No se puede cambiar el cliente de este equipo porque tiene órdenes "
    "registradas. Para el otro cliente, da de alta un equipo nuevo."
)
MENSAJE_EQUIPO_CON_ORDENES = (
    "No se puede eliminar el equipo porque tiene órdenes registradas. "
    "Su historial se conserva."
)

CAMPOS_DE_CLIENTE = ("nombre_completo", "telefono", "correo", "direccion")
CAMPOS_DE_EQUIPO = ("cliente", "tipo", "marca", "modelo", "numero_serie", "color")


# ---------------------------------------------------------------------------
# Clientes
# ---------------------------------------------------------------------------


def _revisar_correo_libre(correo, *, excepto=None):
    if not correo:
        return
    otros = Cliente.objects.filter(correo__iexact=correo)
    if excepto is not None:
        otros = otros.exclude(pk=excepto.pk)
    if otros.exists():
        raise ValidationError({"correo": MENSAJE_CORREO_REPETIDO})


def _guardar_cliente(cliente):
    try:
        with transaction.atomic():
            cliente.save()
    except IntegrityError as error:
        # Dos altas simultáneas con el mismo correo: lo detiene la restricción.
        raise ValidationError({"correo": MENSAJE_CORREO_REPETIDO}) from error
    return cliente


@transaction.atomic
def crear_cliente(*, datos):
    """Registra un cliente. ``datos``: campos validados de 6.4."""
    _revisar_correo_libre(datos.get("correo"))
    cliente = Cliente(
        **{campo: datos[campo] for campo in CAMPOS_DE_CLIENTE if campo in datos}
    )
    return _guardar_cliente(cliente)


@transaction.atomic
def actualizar_cliente(cliente, *, datos):
    """Edita un cliente; solo cambia los campos presentes en ``datos`` (PUT o PATCH)."""
    if "correo" in datos:
        _revisar_correo_libre(datos["correo"], excepto=cliente)
    for campo in CAMPOS_DE_CLIENTE:
        if campo in datos:
            setattr(cliente, campo, datos[campo])
    return _guardar_cliente(cliente)


@transaction.atomic
def eliminar_cliente(cliente):
    """Elimina un cliente sin equipos ni cuenta activa del portal; si no, 409.

    Con equipos, aunque no tengan órdenes: 409. Con una cuenta activa del portal:
    409, primero se desactiva (los usuarios no se borran, sección 6.3).
    """
    cliente = Cliente.objects.select_for_update().get(pk=cliente.pk)
    if cliente.equipos.exists():
        raise Conflicto(MENSAJE_CLIENTE_CON_EQUIPOS)
    if cliente.usuario_id is not None:
        # Se bloquea la cuenta para que no la reactiven mientras se elimina.
        usuario = (
            get_user_model().objects.select_for_update().get(pk=cliente.usuario_id)
        )
        if usuario.is_active:
            raise Conflicto(MENSAJE_CLIENTE_CON_CUENTA)
    try:
        with transaction.atomic():
            cliente.delete()
    except (ProtectedError, IntegrityError) as error:
        # Un equipo registrado al mismo tiempo: la base no deja borrar.
        raise Conflicto(MENSAJE_CLIENTE_CON_EQUIPOS) from error


# ---------------------------------------------------------------------------
# Equipos
# ---------------------------------------------------------------------------


def _revisar_serie_libre(numero_serie, *, cliente, excepto=None):
    """El número de serie es único por cliente, no en todo el taller."""
    otros = Equipo.objects.filter(cliente=cliente, numero_serie__iexact=numero_serie)
    if excepto is not None:
        otros = otros.exclude(pk=excepto.pk)
    if otros.exists():
        raise ValidationError({"numero_serie": MENSAJE_SERIE_REPETIDA})


def _guardar_equipo(equipo):
    equipo.numero_serie = equipo.numero_serie.upper()
    try:
        with transaction.atomic():
            equipo.save()
    except IntegrityError as error:
        # Dos altas simultáneas con la misma serie: lo detiene la restricción.
        raise ValidationError({"numero_serie": MENSAJE_SERIE_REPETIDA}) from error
    return equipo


@transaction.atomic
def crear_equipo(*, datos):
    """Registra un equipo de un cliente. ``datos``: campos validados de 6.5."""
    _revisar_serie_libre(datos["numero_serie"], cliente=datos["cliente"])
    equipo = Equipo(
        **{campo: datos[campo] for campo in CAMPOS_DE_EQUIPO if campo in datos}
    )
    return _guardar_equipo(equipo)


@transaction.atomic
def actualizar_equipo(equipo, *, datos):
    """Edita un equipo; solo cambia los campos presentes en ``datos`` (PUT o PATCH).

    Un equipo con órdenes no cambia de cliente (409): el cliente nuevo vería las
    órdenes y las fotos del anterior. Mandar el mismo cliente no es un cambio.
    """
    # El bloqueo detiene una orden que se registre al mismo tiempo para este
    # equipo hasta que la edición termine, y al revés.
    equipo = Equipo.objects.select_for_update().get(pk=equipo.pk)
    cliente_nuevo = datos.get("cliente")
    if (
        cliente_nuevo is not None
        and cliente_nuevo.pk != equipo.cliente_id
        and equipo.ordenes.exists()
    ):
        raise Conflicto(MENSAJE_EQUIPO_CON_ORDENES_CAMBIA_CLIENTE)
    # Si cambia la serie o el cliente, la serie se revisa contra el cliente con
    # el que queda el equipo (el nuevo, si se lo cambian).
    if "numero_serie" in datos or cliente_nuevo is not None:
        _revisar_serie_libre(
            datos.get("numero_serie", equipo.numero_serie),
            cliente=cliente_nuevo if cliente_nuevo is not None else equipo.cliente,
            excepto=equipo,
        )
    for campo in CAMPOS_DE_EQUIPO:
        if campo in datos:
            setattr(equipo, campo, datos[campo])
    return _guardar_equipo(equipo)


@transaction.atomic
def eliminar_equipo(equipo):
    """Elimina un equipo sin órdenes. Con órdenes: 409, para no perder su historial."""
    equipo = Equipo.objects.select_for_update().get(pk=equipo.pk)
    if equipo.ordenes.exists():
        raise Conflicto(MENSAJE_EQUIPO_CON_ORDENES)
    try:
        with transaction.atomic():
            equipo.delete()
    except (ProtectedError, IntegrityError) as error:
        # Una orden registrada al mismo tiempo: la base no deja borrar.
        raise Conflicto(MENSAJE_EQUIPO_CON_ORDENES) from error

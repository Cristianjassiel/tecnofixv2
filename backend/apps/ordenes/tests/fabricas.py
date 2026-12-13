"""Fábricas de órdenes para las pruebas de todos los agentes (secciones 3.1, 9.2 y 13.2).

Junto con los datos de demostración, son la única excepción a la regla del
estado: crean cada orden **ya en su estado**, con un historial que recorre la
tabla 9.1 paso a paso (fechas en orden, cotización si pasó por revisión,
costo final y método de pago donde corresponde). Nunca cambian el estado de
una orden que ya existe.

Reciben usuarios y fechas para que las pruebas (y los datos de demostración)
decidan quién hizo cada paso y cuándo. Lo que no se da, se crea.
"""

import io
from datetime import timedelta
from decimal import Decimal

from django.core.files.base import ContentFile
from django.utils import timezone
from PIL import Image

from apps.clientes.tests.fabricas import crear_equipo, dar_cuenta
from apps.cuentas.tests.fabricas import crear_recepcionista, crear_tecnico
from apps.ordenes.models import (
    Calificacion,
    CategoriaFalla,
    Cotizacion,
    Estado,
    EvidenciaFoto,
    HistorialEstado,
    MetodoPago,
    MomentoEvidencia,
    OrdenServicio,
    Prioridad,
)

# Caminos de la tabla 9.1. Cada orden recorre uno de ellos hasta su estado.
CAMINO_REPARACION = (
    Estado.RECIBIDO,
    Estado.DIAGNOSTICO,
    Estado.REVISION,
    Estado.ARREGLANDO,
    Estado.TERMINADO,
    Estado.ENTREGADO,
)
CAMINO_RECHAZO_DEL_CLIENTE = (
    Estado.RECIBIDO,
    Estado.DIAGNOSTICO,
    Estado.REVISION,
    Estado.RECHAZADO,
    Estado.DEVUELTO,
)
CAMINO_SIN_REPARACION = (
    Estado.RECIBIDO,
    Estado.DIAGNOSTICO,
    Estado.RECHAZADO,
    Estado.DEVUELTO,
)

FALLA_REPORTADA = "La pantalla tiene líneas verdes y no responde al tacto."
DIAGNOSTICO_TECNICO = "Display dañado por golpe. Requiere cambio de módulo."
NOTAS_REPARACION = "Se cambió el módulo de pantalla y se probó el táctil."
MOTIVO_SIN_REPARACION = "La placa está dañada y no hay refacción disponible."

COSTO_REFACCION = Decimal("850.00")
COSTO_MANO_OBRA = Decimal("400.00")
CARGO_DIAGNOSTICO = Decimal("150.00")


def camino_hasta(estado, *, sin_reparacion=False):
    """Estados que recorre una orden hasta ``estado``, empezando en ``recibido``.

    ``rechazado`` y ``devuelto`` llegan por el rechazo del cliente, o por
    «sin reparación» desde el diagnóstico si ``sin_reparacion=True``.
    """
    estado = Estado(estado)
    if sin_reparacion:
        if estado not in (Estado.RECHAZADO, Estado.DEVUELTO):
            raise ValueError(
                "«sin_reparacion» solo aplica a órdenes rechazadas o devueltas."
            )
        camino = CAMINO_SIN_REPARACION
    elif estado in (Estado.RECHAZADO, Estado.DEVUELTO):
        camino = CAMINO_RECHAZO_DEL_CLIENTE
    else:
        camino = CAMINO_REPARACION
    return camino[: camino.index(estado) + 1]


def crear_orden(
    estado=Estado.RECIBIDO,
    *,
    sin_reparacion=False,
    equipo=None,
    cliente=None,
    tecnico=None,
    recibida_por=None,
    entregada_por=None,
    fecha_recepcion=None,
    intervalo=timedelta(days=1),
    fecha_entrega_estimada=None,
    prioridad=Prioridad.NORMAL,
    categoria_falla=CategoriaFalla.PANTALLA,
    falla_reportada=FALLA_REPORTADA,
    accesorios=(),
    otros_accesorios="",
    servicio=None,
    costo_refaccion=None,
    costo_mano_obra=None,
    cargo_diagnostico=None,
    diagnostico_tecnico=DIAGNOSTICO_TECNICO,
    notas_reparacion=NOTAS_REPARACION,
    motivo_sin_reparacion=MOTIVO_SIN_REPARACION,
    costo_final=None,
    metodo_pago=MetodoPago.EFECTIVO,
    garantia_dias=30,
    orden_original=None,
    comentarios=None,
):
    """Crea una orden ya en ``estado`` con todo lo que su camino deja.

    Personas (si faltan, se crean):
    - ``recibida_por``: quien la registró (recepcionista).
    - ``tecnico``: el técnico asignado; obligatorio desde el diagnóstico. En
      ``recibido`` se queda sin asignar si no se da.
    - ``entregada_por``: quien entrega o devuelve; por defecto ``recibida_por``.
    - El cliente aprueba o rechaza con su cuenta: si la orden pasó por esa
      respuesta y el cliente no tiene cuenta, se le crea una (regla de 9.1).

    Fechas: el paso ``i`` del camino ocurre en ``fecha_recepcion + i * intervalo``.
    Si falta ``fecha_recepcion``, se calcula para que el último paso haya sido
    hace una hora. ``fecha_entrega_estimada`` por defecto: 5 días después de
    recibirla.

    Montos: la cotización toma los precios de ``servicio`` si se da, o 850,
    400 y 150. En una orden de garantía el cargo de diagnóstico es 0. El
    ``costo_final`` de una orden terminada es el total de la cotización salvo
    que se indique otro; el de una devuelta es el cargo de diagnóstico (o 0 sin
    cotización), como en 9.1.

    ``comentarios``: diccionario opcional ``{estado_nuevo: comentario}`` para el
    historial.
    """
    camino = camino_hasta(estado, sin_reparacion=sin_reparacion)
    final = camino[-1]
    comentarios = dict(comentarios or {})

    if orden_original is not None:
        if orden_original.estado not in (Estado.ENTREGADO,):
            raise ValueError("Solo una orden entregada puede tener orden de garantía.")
        if equipo is None:
            equipo = orden_original.equipo
    if equipo is None:
        equipo = crear_equipo(cliente)
    cliente = equipo.cliente

    if recibida_por is None:
        recibida_por = crear_recepcionista()
    if entregada_por is None:
        entregada_por = recibida_por
    if tecnico is None and len(camino) > 1:
        tecnico = crear_tecnico()

    paso_revision = camino.index(Estado.REVISION) if Estado.REVISION in camino else None
    respondio_el_cliente = paso_revision is not None and len(camino) > paso_revision + 1
    if respondio_el_cliente:
        dar_cuenta(cliente)

    if fecha_recepcion is None:
        fecha_recepcion = (
            timezone.now() - intervalo * (len(camino) - 1) - timedelta(hours=1)
        )
    fechas = [fecha_recepcion + intervalo * paso for paso in range(len(camino))]
    if fecha_entrega_estimada is None:
        fecha_entrega_estimada = timezone.localdate(fecha_recepcion) + timedelta(days=5)

    # Cotización (si pasó por revisión).
    datos_de_cotizacion = None
    if paso_revision is not None:
        if cargo_diagnostico is None:
            cargo_diagnostico = (
                Decimal("0.00") if orden_original is not None else CARGO_DIAGNOSTICO
            )
        datos_de_cotizacion = {
            "servicio": servicio,
            "costo_refaccion": _primero(
                costo_refaccion,
                servicio and servicio.precio_refaccion,
                COSTO_REFACCION,
            ),
            "costo_mano_obra": _primero(
                costo_mano_obra,
                servicio and servicio.precio_mano_obra,
                COSTO_MANO_OBRA,
            ),
            "cargo_diagnostico": cargo_diagnostico,
            "fecha_creacion": fechas[paso_revision],
            "aprobada": None,
            "fecha_respuesta": None,
        }
        if respondio_el_cliente:
            datos_de_cotizacion["aprobada"] = (
                camino[paso_revision + 1] == Estado.ARREGLANDO
            )
            datos_de_cotizacion["fecha_respuesta"] = fechas[paso_revision + 1]

    # Cobro y entrega.
    if Estado.TERMINADO in camino:
        if costo_final is None:
            costo_final = (
                datos_de_cotizacion["costo_refaccion"]
                + datos_de_cotizacion["costo_mano_obra"]
                + datos_de_cotizacion["cargo_diagnostico"]
            )
    elif Estado.DEVUELTO in camino:
        costo_final = (
            datos_de_cotizacion["cargo_diagnostico"]
            if datos_de_cotizacion is not None
            else Decimal("0.00")
        )
    else:
        costo_final = None
    cerrada = final in (Estado.ENTREGADO, Estado.DEVUELTO)

    orden = OrdenServicio.objects.create(
        estado=final,
        equipo=equipo,
        tecnico=tecnico,
        recibida_por=recibida_por,
        falla_reportada=falla_reportada,
        categoria_falla=categoria_falla,
        diagnostico_tecnico=diagnostico_tecnico if paso_revision is not None else "",
        notas_reparacion=notas_reparacion if Estado.TERMINADO in camino else "",
        otros_accesorios=otros_accesorios,
        prioridad=prioridad,
        fecha_recepcion=fecha_recepcion,
        fecha_entrega_estimada=fecha_entrega_estimada,
        fecha_entrega=fechas[-1] if cerrada else None,
        costo_final=costo_final,
        metodo_pago=metodo_pago if cerrada else None,
        garantia_dias=garantia_dias,
        orden_original=orden_original,
    )
    if accesorios:
        orden.accesorios.add(*accesorios)
    if datos_de_cotizacion is not None:
        Cotizacion.objects.create(orden=orden, **datos_de_cotizacion)

    if sin_reparacion:
        comentarios.setdefault(Estado.RECHAZADO, motivo_sin_reparacion)
    actores = {
        Estado.RECIBIDO: recibida_por,
        Estado.DIAGNOSTICO: tecnico,
        Estado.REVISION: tecnico,
        Estado.ARREGLANDO: cliente.usuario,
        Estado.TERMINADO: tecnico,
        Estado.ENTREGADO: entregada_por,
        Estado.RECHAZADO: tecnico if sin_reparacion else cliente.usuario,
        Estado.DEVUELTO: entregada_por,
    }
    anterior = None
    for paso, estado_nuevo in enumerate(camino):
        HistorialEstado.objects.create(
            orden=orden,
            estado_anterior=anterior,
            estado_nuevo=estado_nuevo,
            usuario=actores[estado_nuevo],
            fecha=fechas[paso],
            comentario=comentarios.get(estado_nuevo, ""),
        )
        anterior = estado_nuevo
    return orden


def crear_orden_de_garantia(orden_original, estado=Estado.RECIBIDO, **opciones):
    """Orden de garantía ligada a ``orden_original`` (que debe estar entregada):
    mismo equipo y sin cargo de diagnóstico."""
    return crear_orden(estado, orden_original=orden_original, **opciones)


def crear_calificacion(orden, puntuacion=5, comentario="", fecha=None):
    """Calificación de una orden entregada o devuelta (sección 9.3)."""
    if not orden.esta_cerrada:
        raise ValueError("Solo se califica una orden entregada o devuelta.")
    if fecha is None:
        fecha = min(orden.fecha_entrega + timedelta(hours=2), timezone.now())
    return Calificacion.objects.create(
        orden=orden, puntuacion=puntuacion, comentario=comentario, fecha=fecha
    )


def imagen_de_prueba(nombre="evidencia.png", formato="PNG"):
    """Imagen pequeña generada en memoria, lista para un ``ImageField``."""
    contenido = io.BytesIO()
    Image.new("RGB", (8, 8), color=(33, 99, 165)).save(contenido, format=formato)
    return ContentFile(contenido.getvalue(), name=nombre)


def crear_evidencia(orden, momento=MomentoEvidencia.RECEPCION, fecha=None):
    """Foto de evidencia con una imagen generada en memoria.

    Al guardarse, el archivo se escribe en ``MEDIA_ROOT``: las pruebas que la
    usen deben apuntar ``MEDIA_ROOT`` a una carpeta temporal.
    """
    if fecha is None:
        if momento == MomentoEvidencia.ENTREGA and orden.fecha_entrega is not None:
            fecha = orden.fecha_entrega
        else:
            fecha = orden.fecha_recepcion
    return EvidenciaFoto.objects.create(
        orden=orden, imagen=imagen_de_prueba(), momento=momento, fecha=fecha
    )


def _primero(*valores):
    for valor in valores:
        if valor is not None and valor is not False and valor != "":
            return valor
    return None

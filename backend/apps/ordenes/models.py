"""Órdenes de servicio y todo lo que cuelga de ellas (documento técnico,
secciones 6.1, 6.2 y 6.3).

Los modelos guardan datos y se protegen; no cambian estados ni revisan
permisos. El estado de una orden solo cambia con ``apps.ordenes.flujo.cambiar_estado``
(sección 9.2). Las únicas excepciones son las fábricas de datos de prueba y
los comandos de datos de demostración, que crean cada orden ya en su estado.

Nada de lo que cuelga de una orden se borra en cascada (``PROTECT``).
"""

import os
import uuid
from datetime import timedelta

from django.conf import settings
from django.db import models, transaction
from django.db.models import F
from django.utils import timezone

from apps.catalogo.models import Accesorio, Servicio
from apps.clientes.models import Equipo
from apps.core.models import monto_valido

FOLIO_INICIAL = 1001


class Estado(models.TextChoices):
    RECIBIDO = "recibido", "Recibido"
    DIAGNOSTICO = "diagnostico", "En diagnóstico"
    REVISION = "revision", "En revisión"
    ARREGLANDO = "arreglando", "Arreglando"
    TERMINADO = "terminado", "Terminado"
    ENTREGADO = "entregado", "Entregado"
    RECHAZADO = "rechazado", "Rechazado"
    DEVUELTO = "devuelto", "Devuelto sin reparar"


# Estados finales: la orden está cerrada (sección 9.1).
ESTADOS_CERRADOS = (Estado.ENTREGADO, Estado.DEVUELTO)


class Prioridad(models.TextChoices):
    NORMAL = "normal", "Normal"
    URGENTE = "urgente", "Urgente"


class CategoriaFalla(models.TextChoices):
    PANTALLA = "pantalla", "Pantalla"
    BATERIA = "bateria", "Batería"
    CARGA = "carga", "Carga"
    SOFTWARE = "software", "Software"
    TECLADO = "teclado", "Teclado"
    HUMEDAD = "humedad", "Humedad"
    AUDIO = "audio", "Audio"
    CAMARA = "camara", "Cámara"
    OTRO = "otro", "Otro"


class MetodoPago(models.TextChoices):
    EFECTIVO = "efectivo", "Efectivo"
    TARJETA = "tarjeta", "Tarjeta"
    TRANSFERENCIA = "transferencia", "Transferencia"


class MomentoEvidencia(models.TextChoices):
    RECEPCION = "recepcion", "Recepción"
    ENTREGA = "entrega", "Entrega"


# ---------------------------------------------------------------------------
# Folio
# ---------------------------------------------------------------------------


class ContadorFolio(models.Model):
    """Una sola fila con el último folio entregado. Uso interno del modelo de
    órdenes: sin API y de solo lectura en el panel."""

    valor = models.PositiveIntegerField(default=FOLIO_INICIAL - 1)

    class Meta:
        verbose_name = "contador de folios"
        verbose_name_plural = "contador de folios"
        constraints = (
            models.CheckConstraint(
                condition=models.Q(valor__gte=FOLIO_INICIAL - 1),
                name="contador_folio_desde_1000",
            ),
        )

    def __str__(self):
        return f"Último folio: {self.valor}"


ID_DEL_CONTADOR = 1


def siguiente_folio():
    """Reserva y devuelve el siguiente folio. Debe llamarse dentro de una transacción.

    El ``UPDATE valor = valor + 1`` bloquea la fila del contador (en PostgreSQL)
    o toma el candado de escritura de la base (en SQLite) hasta que la
    transacción termina; por eso dos órdenes creadas al mismo tiempo se forman
    en fila y nunca reciben el mismo folio. La unicidad del folio en la base es
    el respaldo.
    """
    contador = ContadorFolio.objects.filter(pk=ID_DEL_CONTADOR)
    if not contador.update(valor=F("valor") + 1):
        # La fila la crea una migración; si alguien vació la tabla, se recrea.
        ContadorFolio.objects.get_or_create(
            pk=ID_DEL_CONTADOR, defaults={"valor": FOLIO_INICIAL - 1}
        )
        contador.update(valor=F("valor") + 1)
    return contador.values_list("valor", flat=True).get()


# ---------------------------------------------------------------------------
# Orden de servicio
# ---------------------------------------------------------------------------


class OrdenServicio(models.Model):
    """Orden de servicio. El folio (identificador público) lo asigna el modelo
    al crearla.

    Las órdenes se crean de una en una con ``save()`` o ``objects.create()``;
    nunca con ``bulk_create``, que no pasa por ``save()`` y dejaría la orden
    sin folio.
    """

    folio = models.PositiveIntegerField(
        editable=False, help_text="Lo asigna el modelo, desde 1001."
    )
    equipo = models.ForeignKey(Equipo, on_delete=models.PROTECT, related_name="ordenes")
    tecnico = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="ordenes_asignadas",
        verbose_name="técnico",
    )
    recibida_por = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="ordenes_recibidas",
    )
    falla_reportada = models.CharField(max_length=500)
    categoria_falla = models.CharField(max_length=20, choices=CategoriaFalla.choices)
    diagnostico_tecnico = models.CharField(
        "diagnóstico técnico", max_length=1000, blank=True
    )
    notas_reparacion = models.CharField(
        "notas de reparación", max_length=1000, blank=True
    )
    accesorios = models.ManyToManyField(
        Accesorio, through="AccesorioDeOrden", related_name="ordenes", blank=True
    )
    otros_accesorios = models.CharField(max_length=200, blank=True)
    estado = models.CharField(
        max_length=20, choices=Estado.choices, default=Estado.RECIBIDO
    )
    prioridad = models.CharField(
        max_length=10, choices=Prioridad.choices, default=Prioridad.NORMAL
    )
    fecha_recepcion = models.DateTimeField("fecha de recepción", default=timezone.now)
    fecha_entrega_estimada = models.DateField(
        help_text="No anterior a hoy al capturarla (lo valida el flujo de órdenes)."
    )
    fecha_entrega = models.DateTimeField(null=True, blank=True)
    costo_final = models.DecimalField(
        max_digits=8, decimal_places=2, null=True, blank=True
    )
    metodo_pago = models.CharField(
        "método de pago",
        max_length=20,
        choices=MetodoPago.choices,
        null=True,
        blank=True,
    )
    garantia_dias = models.PositiveSmallIntegerField("días de garantía", default=30)
    orden_original = models.ForeignKey(
        "self",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="ordenes_de_garantia",
        help_text="Solo en órdenes de garantía.",
    )

    class Meta:
        verbose_name = "orden de servicio"
        verbose_name_plural = "órdenes de servicio"
        ordering = ("-fecha_recepcion", "-folio")
        indexes = (
            models.Index(fields=["estado"], name="orden_estado"),
            models.Index(fields=["tecnico", "estado"], name="orden_tecnico_estado"),
            models.Index(fields=["fecha_recepcion"], name="orden_fecha_recepcion"),
        )
        constraints = (
            models.UniqueConstraint(fields=["folio"], name="orden_folio_unico"),
            models.CheckConstraint(
                condition=models.Q(folio__gte=FOLIO_INICIAL),
                name="orden_folio_desde_1001",
            ),
            models.CheckConstraint(
                condition=models.Q(estado__in=Estado.values),
                name="orden_estado_valido",
            ),
            models.CheckConstraint(
                condition=models.Q(prioridad__in=Prioridad.values),
                name="orden_prioridad_valida",
            ),
            models.CheckConstraint(
                condition=models.Q(categoria_falla__in=CategoriaFalla.values),
                name="orden_categoria_falla_valida",
            ),
            models.CheckConstraint(
                condition=models.Q(metodo_pago__isnull=True)
                | models.Q(metodo_pago__in=MetodoPago.values),
                name="orden_metodo_pago_valido",
            ),
            models.CheckConstraint(
                condition=monto_valido("costo_final", opcional=True),
                name="orden_costo_final_en_rango",
            ),
            models.CheckConstraint(
                condition=models.Q(orden_original__isnull=True)
                | ~models.Q(orden_original=F("id")),
                name="orden_original_no_es_ella_misma",
            ),
            # Coherencia por estado: lo que el flujo fija al terminar, entregar
            # o devolver ya está guardado cuando la orden llega a ese estado.
            models.CheckConstraint(
                condition=~models.Q(estado=Estado.TERMINADO)
                | models.Q(costo_final__isnull=False),
                name="orden_terminada_con_costo_final",
            ),
            models.CheckConstraint(
                condition=~models.Q(estado__in=ESTADOS_CERRADOS)
                | models.Q(
                    costo_final__isnull=False,
                    metodo_pago__isnull=False,
                    fecha_entrega__isnull=False,
                ),
                name="orden_cerrada_con_cobro_y_entrega",
            ),
        )

    def __str__(self):
        return f"#{self.folio}"

    def save(self, *args, **kwargs):
        """Al crear la orden, el folio siempre sale del contador: cualquier
        valor que traiga se ignora. Al guardar una orden existente, el folio
        guardado en la base no cambia."""
        if self._state.adding:
            try:
                with transaction.atomic():
                    self.folio = siguiente_folio()
                    super().save(*args, **kwargs)
            except Exception:
                # La transacción deshizo el aumento del contador, así que ese
                # folio no se gastó: la orden se queda sin folio hasta que se
                # vuelva a guardar con éxito.
                self.folio = None
                raise
            return
        campos = kwargs.pop("update_fields", None)
        if campos is None:
            campos = [
                campo.name
                for campo in self._meta.concrete_fields
                if not campo.primary_key
            ]
        kwargs["update_fields"] = [campo for campo in campos if campo != "folio"]
        super().save(*args, **kwargs)

    @property
    def es_de_garantia(self):
        return self.orden_original_id is not None

    @property
    def esta_cerrada(self):
        """Entregada o devuelta."""
        return self.estado in ESTADOS_CERRADOS

    @property
    def en_garantia(self):
        """Entregada y dentro de sus días de garantía, contados en hora de México
        desde el día de la entrega (el último día cuenta). Una orden devuelta
        nunca tiene garantía."""
        if self.estado not in (Estado.ENTREGADO,) or self.fecha_entrega is None:
            return False
        ultimo_dia = timezone.localdate(self.fecha_entrega) + timedelta(
            days=self.garantia_dias
        )
        return timezone.localdate() <= ultimo_dia


class AccesorioDeOrden(models.Model):
    """Accesorios que dejó el cliente con la orden. Tabla intermedia explícita
    para que borrar un accesorio no lo quite de las órdenes históricas."""

    orden = models.ForeignKey(
        OrdenServicio, on_delete=models.PROTECT, related_name="accesorios_de_orden"
    )
    accesorio = models.ForeignKey(
        Accesorio, on_delete=models.PROTECT, related_name="accesorios_de_orden"
    )

    class Meta:
        verbose_name = "accesorio de la orden"
        verbose_name_plural = "accesorios de la orden"
        constraints = (
            models.UniqueConstraint(
                fields=["orden", "accesorio"], name="accesorio_de_orden_unico"
            ),
        )

    def __str__(self):
        return f"{self.orden} · {self.accesorio}"


# ---------------------------------------------------------------------------
# Lo que cuelga de una orden
# ---------------------------------------------------------------------------


class Cotizacion(models.Model):
    orden = models.OneToOneField(
        OrdenServicio, on_delete=models.PROTECT, related_name="cotizacion"
    )
    servicio = models.ForeignKey(
        Servicio,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="cotizaciones",
    )
    costo_refaccion = models.DecimalField(max_digits=8, decimal_places=2)
    costo_mano_obra = models.DecimalField(max_digits=8, decimal_places=2)
    cargo_diagnostico = models.DecimalField(max_digits=8, decimal_places=2)
    aprobada = models.BooleanField(
        null=True, blank=True, default=None, help_text="Vacío = pendiente."
    )
    fecha_creacion = models.DateTimeField(default=timezone.now)
    fecha_respuesta = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "cotización"
        verbose_name_plural = "cotizaciones"
        constraints = (
            models.CheckConstraint(
                condition=monto_valido("costo_refaccion"),
                name="cotizacion_costo_refaccion_en_rango",
            ),
            models.CheckConstraint(
                condition=monto_valido("costo_mano_obra"),
                name="cotizacion_costo_mano_obra_en_rango",
            ),
            models.CheckConstraint(
                condition=monto_valido("cargo_diagnostico"),
                name="cotizacion_cargo_diagnostico_en_rango",
            ),
            models.CheckConstraint(
                condition=models.Q(aprobada__isnull=True, fecha_respuesta__isnull=True)
                | models.Q(aprobada__isnull=False, fecha_respuesta__isnull=False),
                name="cotizacion_respuesta_con_fecha",
            ),
        )

    def __str__(self):
        return f"Cotización de {self.orden}"

    @property
    def total(self):
        """Refacción más mano de obra más cargo de diagnóstico."""
        return self.costo_refaccion + self.costo_mano_obra + self.cargo_diagnostico


class HistorialEstado(models.Model):
    """Bitácora de cambios de estado. En el sistema solo la escribe
    ``flujo.cambiar_estado`` (y la creación de la orden, con el primer registro
    de «sin estado» a ``recibido``)."""

    orden = models.ForeignKey(
        OrdenServicio, on_delete=models.PROTECT, related_name="historial"
    )
    estado_anterior = models.CharField(
        max_length=20,
        choices=Estado.choices,
        null=True,
        blank=True,
        help_text="Vacío en el primer registro de la orden.",
    )
    estado_nuevo = models.CharField(max_length=20, choices=Estado.choices)
    usuario = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="cambios_de_estado",
    )
    fecha = models.DateTimeField(default=timezone.now)
    comentario = models.CharField(max_length=500, blank=True)

    class Meta:
        verbose_name = "cambio de estado"
        verbose_name_plural = "historial de estados"
        ordering = ("fecha", "id")
        indexes = (
            models.Index(fields=["orden", "fecha"], name="historial_orden_fecha"),
        )
        constraints = (
            models.CheckConstraint(
                condition=models.Q(estado_anterior__isnull=True)
                | models.Q(estado_anterior__in=Estado.values),
                name="historial_estado_anterior_valido",
            ),
            models.CheckConstraint(
                condition=models.Q(estado_nuevo__in=Estado.values),
                name="historial_estado_nuevo_valido",
            ),
        )

    def __str__(self):
        return f"{self.orden}: {self.estado_anterior or '—'} → {self.estado_nuevo}"


def ruta_de_evidencia(instancia, nombre_original):
    """Nombre aleatorio, imposible de adivinar: nunca consecutivo ni basado en el folio."""
    extension = os.path.splitext(nombre_original)[1].lower()[:5]
    return f"evidencias/{uuid.uuid4().hex}{extension}"


class EvidenciaFoto(models.Model):
    orden = models.ForeignKey(
        OrdenServicio, on_delete=models.PROTECT, related_name="evidencias"
    )
    imagen = models.ImageField(
        upload_to=ruta_de_evidencia,
        max_length=200,
        help_text="JPG o PNG de máximo 5 MB (lo valida el flujo de órdenes).",
    )
    momento = models.CharField(max_length=10, choices=MomentoEvidencia.choices)
    fecha = models.DateTimeField(default=timezone.now)

    class Meta:
        verbose_name = "evidencia"
        verbose_name_plural = "evidencias"
        ordering = ("fecha", "id")
        constraints = (
            models.CheckConstraint(
                condition=models.Q(momento__in=MomentoEvidencia.values),
                name="evidencia_momento_valido",
            ),
        )

    def __str__(self):
        return f"Evidencia de {self.orden} ({self.get_momento_display()})"


class Calificacion(models.Model):
    orden = models.OneToOneField(
        OrdenServicio, on_delete=models.PROTECT, related_name="calificacion"
    )
    puntuacion = models.PositiveSmallIntegerField("puntuación")
    comentario = models.CharField(max_length=500, blank=True)
    fecha = models.DateTimeField(default=timezone.now)

    class Meta:
        verbose_name = "calificación"
        verbose_name_plural = "calificaciones"
        constraints = (
            models.CheckConstraint(
                condition=models.Q(puntuacion__gte=1, puntuacion__lte=5),
                name="calificacion_puntuacion_de_1_a_5",
            ),
        )

    def __str__(self):
        return f"{self.orden}: {self.puntuacion} de 5"

"""Clientes y sus equipos (documento técnico, sección 6.1).

Un cliente puede no tener cuenta. Nada de lo que cuelga de un cliente se borra
en cascada: un cliente con equipos no se puede borrar (sección 10).
"""

from django.conf import settings
from django.db import models
from django.db.models.functions import Lower, Upper
from django.utils import timezone

from apps.catalogo.models import TipoEquipo

MENSAJE_SERIE_REPETIDA_DEL_CLIENTE = (
    "Este cliente ya tiene un equipo con ese número de serie."
)


class Cliente(models.Model):
    usuario = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="cliente",
        help_text="Cuenta del portal; vacío si el cliente no tiene cuenta.",
    )
    nombre_completo = models.CharField(max_length=120)
    telefono = models.CharField("teléfono", max_length=10, help_text="10 dígitos.")
    correo = models.EmailField(
        max_length=254, null=True, blank=True, help_text="Opcional; único si existe."
    )
    direccion = models.CharField("dirección", max_length=250, blank=True)
    fecha_registro = models.DateTimeField(default=timezone.now)

    class Meta:
        verbose_name = "cliente"
        verbose_name_plural = "clientes"
        ordering = ("nombre_completo", "id")
        constraints = (
            models.UniqueConstraint(
                Lower("correo"),
                condition=models.Q(correo__isnull=False),
                name="cliente_correo_unico",
                violation_error_message="Ya existe un cliente con ese correo.",
            ),
            models.CheckConstraint(
                condition=~models.Q(correo=""), name="cliente_correo_nulo_si_vacio"
            ),
        )

    def __str__(self):
        return self.nombre_completo


class Equipo(models.Model):
    cliente = models.ForeignKey(
        Cliente, on_delete=models.PROTECT, related_name="equipos"
    )
    tipo = models.CharField(max_length=10, choices=TipoEquipo.choices)
    marca = models.CharField(max_length=50)
    modelo = models.CharField(max_length=80)
    numero_serie = models.CharField(
        "número de serie",
        max_length=60,
        help_text="Único por cliente; se guarda en mayúsculas.",
    )
    color = models.CharField(max_length=30, blank=True)

    class Meta:
        verbose_name = "equipo"
        verbose_name_plural = "equipos"
        ordering = ("marca", "modelo", "id")
        constraints = (
            # Por cliente y no en todo el taller: un aparato vendido se da de alta
            # otra vez con su dueño nuevo. Va con expresiones y no con ``fields``
            # a propósito: con ``fields``, DRF agrega por su cuenta un validador
            # a los serializers y el error sale fuera de ``numeroSerie``.
            models.UniqueConstraint(
                models.F("cliente"),
                models.F("numero_serie"),
                name="equipo_serie_unica_por_cliente",
                violation_error_message=MENSAJE_SERIE_REPETIDA_DEL_CLIENTE,
            ),
            models.CheckConstraint(
                condition=models.Q(numero_serie=Upper("numero_serie")),
                name="equipo_numero_serie_en_mayusculas",
            ),
            models.CheckConstraint(
                condition=models.Q(tipo__in=TipoEquipo.values),
                name="equipo_tipo_valido",
            ),
        )

    def save(self, *args, **kwargs):
        # Normalización de dato (no regla de negocio): la serie siempre en mayúsculas.
        if self.numero_serie:
            self.numero_serie = self.numero_serie.upper()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.marca} {self.modelo} ({self.numero_serie})"

"""Catálogo de servicios y accesorios (documento técnico, sección 6.1).

Los servicios no se borran: se desactivan (sección 10). Los accesorios son una
lista corta que carga ``seed_demo``.
"""

from django.db import models

from apps.core.models import monto_valido


class TipoEquipo(models.TextChoices):
    CELULAR = "celular", "Celular"
    LAPTOP = "laptop", "Laptop"
    TABLET = "tablet", "Tablet"


class Servicio(models.Model):
    nombre = models.CharField(max_length=120)
    tipo_equipo = models.CharField(max_length=10, choices=TipoEquipo.choices)
    precio_refaccion = models.DecimalField(max_digits=8, decimal_places=2)
    precio_mano_obra = models.DecimalField(max_digits=8, decimal_places=2)
    activo = models.BooleanField(default=True)

    class Meta:
        verbose_name = "servicio"
        verbose_name_plural = "servicios"
        ordering = ("nombre", "id")
        constraints = (
            models.CheckConstraint(
                condition=models.Q(tipo_equipo__in=TipoEquipo.values),
                name="servicio_tipo_equipo_valido",
            ),
            models.CheckConstraint(
                condition=monto_valido("precio_refaccion"),
                name="servicio_precio_refaccion_en_rango",
            ),
            models.CheckConstraint(
                condition=monto_valido("precio_mano_obra"),
                name="servicio_precio_mano_obra_en_rango",
            ),
        )

    def __str__(self):
        return f"{self.nombre} ({self.get_tipo_equipo_display()})"


class Accesorio(models.Model):
    nombre = models.CharField(max_length=60)

    class Meta:
        verbose_name = "accesorio"
        verbose_name_plural = "accesorios"
        ordering = ("nombre", "id")
        constraints = (
            models.UniqueConstraint(fields=["nombre"], name="accesorio_nombre_unico"),
        )

    def __str__(self):
        return self.nombre

"""Bitácora de seguridad y piezas comunes de los modelos (documento técnico,
secciones 6.1, 6.3 y 8.6).

``RegistroAuditoria`` solo se escribe con ``apps.core.auditoria.registrar_auditoria``
(del arquitecto). No tiene endpoints de escritura y en el panel de
administración es de solo lectura.
"""

from decimal import Decimal

from django.conf import settings
from django.db import models
from django.utils import timezone

# Cada monto capturado va de 0 a 100,000 (sección 6.1 y tablas de formularios).
MONTO_MINIMO = Decimal(0)
MONTO_MAXIMO = Decimal(100000)


def monto_valido(campo, *, opcional=False):
    """Condición de base de datos: ``campo`` entre 0 y 100,000 (o nulo si es opcional)."""
    condicion = models.Q(
        **{f"{campo}__gte": MONTO_MINIMO, f"{campo}__lte": MONTO_MAXIMO}
    )
    if opcional:
        condicion |= models.Q(**{f"{campo}__isnull": True})
    return condicion


class AccionAuditoria(models.TextChoices):
    LOGIN_CORRECTO = "login_correcto", "Inicio de sesión correcto"
    LOGIN_FALLIDO = "login_fallido", "Inicio de sesión fallido"
    CUENTA_BLOQUEADA = "cuenta_bloqueada", "Cuenta bloqueada"
    LOGOUT = "logout", "Cierre de sesión"
    RECUPERACION_SOLICITADA = (
        "recuperacion_solicitada",
        "Recuperación de contraseña solicitada",
    )
    CONTRASENA_CAMBIADA = "contrasena_cambiada", "Contraseña cambiada"
    USUARIO_CREADO = "usuario_creado", "Usuario creado"
    USUARIO_EDITADO = "usuario_editado", "Usuario editado"
    USUARIO_ACTIVADO = "usuario_activado", "Usuario activado"
    USUARIO_DESACTIVADO = "usuario_desactivado", "Usuario desactivado"
    PRECIO_CAMBIADO = "precio_cambiado", "Precio cambiado"
    SERVICIO_ACTIVADO = "servicio_activado", "Servicio activado"
    SERVICIO_DESACTIVADO = "servicio_desactivado", "Servicio desactivado"
    REPORTE_EXPORTADO = "reporte_exportado", "Reporte exportado"


class RegistroAuditoria(models.Model):
    fecha = models.DateTimeField(default=timezone.now)
    usuario = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="registros_de_auditoria",
        help_text="Vacío si no hubo usuario (por ejemplo, un login fallido).",
    )
    usuario_texto = models.CharField(
        max_length=150,
        blank=True,
        help_text="Lo que se tecleó en un login fallido, o el nombre de usuario.",
    )
    accion = models.CharField(max_length=40, choices=AccionAuditoria.choices)
    objeto_tipo = models.CharField(
        max_length=100, blank=True, help_text="«app.modelo» o vacío."
    )
    objeto_id = models.CharField(max_length=64, blank=True)
    detalle = models.JSONField(default=dict, blank=True)
    ip = models.GenericIPAddressField(null=True, blank=True)

    class Meta:
        verbose_name = "registro de auditoría"
        verbose_name_plural = "bitácora de seguridad"
        ordering = ("-fecha", "-id")
        indexes = (
            models.Index(fields=["fecha"], name="auditoria_fecha"),
            models.Index(fields=["accion", "fecha"], name="auditoria_accion_fecha"),
        )
        constraints = (
            models.CheckConstraint(
                condition=models.Q(accion__in=AccionAuditoria.values),
                name="auditoria_accion_valida",
            ),
        )

    def __str__(self):
        return f"{self.get_accion_display()} · {self.usuario_texto or 'sin usuario'}"

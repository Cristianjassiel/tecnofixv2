"""Usuarios y roles (documento técnico, sección 6.1).

El rol de cada usuario es su único grupo de Django. Los cuatro grupos los crea
la migración de datos ``0003_grupos_de_roles``; no hay un comando aparte.

Reglas que la base no puede proteger y que valida el agente de autenticación:
la especialidad es obligatoria para un técnico (y vacía en los demás roles) y
cada usuario tiene exactamente un grupo.
"""

from django.contrib.auth.models import AbstractUser
from django.core.validators import RegexValidator
from django.db import models
from django.db.models.functions import Lower


class Rol(models.TextChoices):
    CLIENTE = "cliente", "Cliente"
    RECEPCIONISTA = "recepcionista", "Recepcionista"
    TECNICO = "tecnico", "Técnico"
    ADMINISTRADOR = "administrador", "Administrador"


class Especialidad(models.TextChoices):
    CELULARES = "celulares", "Celulares"
    LAPTOPS_TABLETS = "laptops_tablets", "Laptops y tablets"
    GENERAL = "general", "General"


# Nombre del grupo de Django de cada rol (sección 6.1: «Tecnico» sin acento).
GRUPO_POR_ROL = {
    Rol.CLIENTE: "Cliente",
    Rol.RECEPCIONISTA: "Recepcionista",
    Rol.TECNICO: "Tecnico",
    Rol.ADMINISTRADOR: "Administrador",
}
ROL_POR_GRUPO = {grupo: rol for rol, grupo in GRUPO_POR_ROL.items()}

formato_de_usuario = RegexValidator(
    r"^[a-z0-9._]+$", "Usa solo minúsculas, dígitos, punto y guion bajo."
)


class Usuario(AbstractUser):
    """Usuario del sistema. En la API: nombre, apellidos, usuario, correo,
    telefono, rol, especialidad y activo."""

    username = models.CharField(
        "usuario",
        max_length=30,
        unique=True,
        validators=[formato_de_usuario],
        help_text="De 3 a 30: minúsculas, dígitos, punto y guion bajo.",
        error_messages={"unique": "Ya existe un usuario con ese nombre."},
    )
    first_name = models.CharField("nombre", max_length=60, blank=True)
    last_name = models.CharField("apellidos", max_length=80, blank=True)
    email = models.EmailField("correo", max_length=254)
    telefono = models.CharField(
        "teléfono", max_length=10, blank=True, default="", help_text="10 dígitos."
    )
    especialidad = models.CharField(
        max_length=20,
        choices=Especialidad.choices,
        null=True,
        blank=True,
        help_text="Solo para técnicos; vacía en los demás roles.",
    )

    class Meta:
        verbose_name = "usuario"
        verbose_name_plural = "usuarios"
        constraints = (
            models.UniqueConstraint(
                Lower("email"),
                name="usuario_correo_unico",
                violation_error_message="Ya existe un usuario con ese correo.",
            ),
            models.CheckConstraint(
                condition=~models.Q(email=""), name="usuario_correo_obligatorio"
            ),
            models.CheckConstraint(
                condition=models.Q(especialidad__isnull=True)
                | models.Q(especialidad__in=Especialidad.values),
                name="usuario_especialidad_valida",
            ),
        )

    def __str__(self):
        nombre = self.get_full_name()
        return f"{nombre} ({self.username})" if nombre else self.username


def rol_de(usuario):
    """Rol del usuario según su único grupo: ``"cliente"``, ``"recepcionista"``,
    ``"tecnico"`` o ``"administrador"``.

    Devuelve ``None`` si no hay usuario, si no está autenticado o si no tiene
    exactamente un grupo de rol. Aprovecha ``prefetch_related("groups")`` si
    quien llama ya lo hizo.
    """
    if usuario is None or not getattr(usuario, "is_authenticated", False):
        return None
    grupos = [grupo.name for grupo in usuario.groups.all()]
    if len(grupos) != 1:
        return None
    return ROL_POR_GRUPO.get(grupos[0])

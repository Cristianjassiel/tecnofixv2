"""Panel de administración de usuarios y grupos de roles (sección 6.3).

Las cuentas de demostración no entran al panel: quien lo necesite crea su
superusuario con ``createsuperuser``.

Cuentas y grupos (de donde sale el rol) solo se consultan: todo cambio va por la
API, que lo registra en la bitácora de seguridad (8.6). El primer administrador
se crea con ``crear_administrador``.
"""

from django.contrib import admin
from django.contrib.auth.admin import GroupAdmin, UserAdmin
from django.contrib.auth.models import Group

from apps.core.admin import SoloLecturaAdmin
from apps.cuentas.models import Usuario
from apps.cuentas.panel import (
    FormularioDeAccesoAlPanel,
    cambio_de_contrasena_cerrado,
)

# QA-03: el panel inicia sesión con el bloqueo y la bitácora de la API, y la
# contraseña propia no se cambia desde aquí.
admin.site.login_form = FormularioDeAccesoAlPanel
admin.site.password_change = cambio_de_contrasena_cerrado
admin.site.password_change_done = cambio_de_contrasena_cerrado


@admin.register(Usuario)
class UsuarioAdmin(SoloLecturaAdmin, UserAdmin):
    list_display = (
        "username",
        "first_name",
        "last_name",
        "email",
        "especialidad",
        "is_active",
        "is_staff",
    )
    list_filter = ("groups", "is_active", "especialidad", "is_staff", "is_superuser")
    search_fields = ("username", "first_name", "last_name", "email", "telefono")
    ordering = ("username",)
    # Sin la contraseña: ni su resumen se muestra.
    fieldsets = (
        (None, {"fields": ["username"]}),
        *UserAdmin.fieldsets[1:],
        ("Datos del taller", {"fields": ["telefono", "especialidad"]}),
    )


# Django ya registró los grupos con su panel editable.
admin.site.unregister(Group)


@admin.register(Group)
class GrupoDeRolAdmin(SoloLecturaAdmin, GroupAdmin):
    pass

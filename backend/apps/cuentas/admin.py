"""Panel de administración de usuarios (sección 6.3).

Las cuentas de demostración no entran al panel: quien lo necesite crea su
superusuario con ``createsuperuser``.
"""

from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from apps.cuentas.models import Usuario


@admin.register(Usuario)
class UsuarioAdmin(UserAdmin):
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
    fieldsets = (
        *UserAdmin.fieldsets,
        ("Datos del taller", {"fields": ["telefono", "especialidad"]}),
    )
    add_fieldsets = (
        (
            None,
            {
                "classes": ["wide"],
                "fields": [
                    "username",
                    "email",
                    "first_name",
                    "last_name",
                    "password1",
                    "password2",
                ],
            },
        ),
    )

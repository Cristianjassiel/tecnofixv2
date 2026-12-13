"""Acceso al panel de administración (``/django-admin/``) con las reglas de la API.

QA-03: el inicio de sesión del panel usa el mismo bloqueo de 8.3 que la API
(una cuenta bloqueada no entra y los fallos del panel cuentan para el bloqueo)
y deja en la bitácora los mismos eventos de 8.6. El cambio de contraseña del
panel se cierra: cambiaba la contraseña sin dejar rastro.

Aquí solo están las piezas. Conectarlas al panel (``admin.site``) es de quien
es dueño del panel y de las rutas.
"""

import math
from typing import ClassVar

from django.contrib.admin.forms import AdminAuthenticationForm
from django.core.exceptions import ValidationError
from django.http import Http404
from rest_framework.exceptions import AuthenticationFailed, Throttled

from apps.core.auditoria import registrar_auditoria
from apps.core.models import AccionAuditoria
from apps.cuentas import services

ORIGEN_PANEL = {"origen": "panel"}


class FormularioDeAccesoAlPanel(AdminAuthenticationForm):
    """Formulario de inicio de sesión del panel que pasa por ``services.autenticar``."""

    error_messages: ClassVar[dict[str, str]] = {
        **AdminAuthenticationForm.error_messages,
        "bloqueada": (
            "Demasiados intentos fallidos. Intenta de nuevo en %(minutos)s minutos."
        ),
    }

    def clean(self):
        texto_usuario = self.cleaned_data.get("username")
        contrasena = self.cleaned_data.get("password")
        if texto_usuario is None or not contrasena:
            return self.cleaned_data
        try:
            usuario = services.autenticar(
                self.request, texto_usuario, contrasena, detalle_extra=ORIGEN_PANEL
            )
        except Throttled as error:
            raise ValidationError(
                self.error_messages["bloqueada"],
                code="bloqueada",
                params={"minutos": max(1, math.ceil((error.wait or 0) / 60))},
            ) from error
        except AuthenticationFailed as error:
            raise self.get_invalid_login_error() from error
        try:
            # Sin acceso al panel (no es del personal): mismo error que un fallo.
            self.confirm_login_allowed(usuario)
        except ValidationError:
            # QA-19 (8.6): queda como ``login_fallido`` del panel. La contraseña
            # era correcta, así que ``autenticar`` ya reinició el contador del
            # usuario y no ocupó lugar en el de la IP.
            registrar_auditoria(
                AccionAuditoria.LOGIN_FALLIDO,
                texto_usuario,
                detalle={"usuario_tecleado": texto_usuario, **ORIGEN_PANEL},
                request=self.request,
            )
            raise
        self.user_cache = usuario
        # La vista del panel abre la sesión justo después de validar el formulario.
        registrar_auditoria(
            AccionAuditoria.LOGIN_CORRECTO,
            usuario,
            detalle=ORIGEN_PANEL,
            request=self.request,
        )
        return self.cleaned_data


def cambio_de_contrasena_cerrado(request, *args, **kwargs):
    """Sustituye ``password_change`` y ``password_change_done`` del panel: 404."""
    raise Http404

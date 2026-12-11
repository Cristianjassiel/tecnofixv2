"""Crea una cuenta con rol Administrador (documento técnico, secciones 6.1 y 8.5).

``python manage.py crear_administrador``

Es la forma de crear el primer administrador fuera de los datos de
demostración, y la salida de emergencia si nadie puede entrar. Pide usuario,
correo y contraseña en la terminal. La cuenta entra a la aplicación, no al
panel de Django; para el panel está ``createsuperuser``.

Usa el mismo alta que la API, así que valida igual, deja el mismo
``usuario_creado`` en la bitácora y, si algo falla, no crea nada.
"""

import getpass
import sys
import warnings

from django.contrib.auth.models import Group
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.cuentas.models import GRUPO_POR_ROL, Rol
from apps.cuentas.serializers import UsuarioCrearSerializer
from apps.cuentas.services import crear_usuario

# La API exige nombre y apellidos, y este comando no los pide: se corrigen
# después en la aplicación.
NOMBRE = "Administrador"
APELLIDOS = "Principal"

# Aparece en la bitácora como autor: aquí no hay una sesión iniciada.
AUTOR = "comando crear_administrador"

ETIQUETAS = {"usuario": "Usuario", "correo": "Correo", "contrasena": "Contraseña"}


class Command(BaseCommand):
    help = (
        "Crea una cuenta con rol Administrador para entrar a la aplicación. Pide "
        "en la terminal usuario, correo y contraseña (dos veces, sin mostrarla); "
        "ninguno se pasa como argumento. Usuario: de 3 a 30 minúsculas, dígitos, "
        "punto o guion bajo. No da acceso al panel de Django. Uso: python "
        "manage.py crear_administrador. Necesita una terminal interactiva; dentro "
        "de un contenedor: docker compose exec -it <servicio de la API> python "
        "manage.py crear_administrador."
    )

    def handle(self, *args, **opciones):
        if not sys.stdin.isatty():
            raise CommandError(
                "Este comando necesita una terminal interactiva para pedir la "
                "contraseña. No se creó ninguna cuenta."
            )
        try:
            usuario = input("Usuario: ")
            correo = input("Correo: ")
            contrasena = self.pedir_sin_mostrar("Contraseña: ")
            confirmacion = self.pedir_sin_mostrar("Repite la contraseña: ")
        except (KeyboardInterrupt, EOFError):
            raise CommandError("Cancelado: no se creó ninguna cuenta.") from None
        if contrasena != confirmacion:
            raise CommandError(
                "Las contraseñas no coinciden. No se creó ninguna cuenta."
            )

        try:
            cuenta = self.crear(usuario, correo, contrasena)
        except ValidationError as error:
            raise CommandError(
                "No se creó ninguna cuenta.\n" + self.texto_de(error.detail)
            ) from None
        self.stdout.write(
            self.style.SUCCESS(f"Cuenta de administrador creada: {cuenta.username}")
        )

    def pedir_sin_mostrar(self, mensaje):
        # Si no se puede ocultar, ``getpass`` solo avisa y la muestra: se impide.
        with warnings.catch_warnings():
            warnings.simplefilter("error", getpass.GetPassWarning)
            try:
                return getpass.getpass(mensaje)
            except getpass.GetPassWarning:
                raise CommandError(
                    "Esta terminal no permite ocultar la contraseña. No se creó "
                    "ninguna cuenta."
                ) from None

    @transaction.atomic
    def crear(self, usuario, correo, contrasena):
        # Por si alguien vació la base sin volver a migrar.
        Group.objects.get_or_create(name=GRUPO_POR_ROL[Rol.ADMINISTRADOR])
        datos = UsuarioCrearSerializer(
            data={
                "nombre": NOMBRE,
                "apellidos": APELLIDOS,
                "usuario": usuario,
                "correo": correo,
                "rol": Rol.ADMINISTRADOR,
                "contrasena": contrasena,
            }
        )
        datos.is_valid(raise_exception=True)
        return crear_usuario(datos.validated_data, AUTOR)

    def texto_de(self, errores):
        return "\n".join(
            f"{ETIQUETAS.get(campo, campo)}: {mensaje}"
            for campo, mensajes in errores.items()
            for mensaje in (mensajes if isinstance(mensajes, list) else [mensajes])
        )

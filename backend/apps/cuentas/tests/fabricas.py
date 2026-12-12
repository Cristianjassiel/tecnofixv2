"""Fábricas de usuarios para las pruebas de todos los agentes (secciones 3.1 y 13.2).

Crean datos válidos que respetan las restricciones de la base. Los usuarios se
crean con su rol (su único grupo) y la contraseña de prueba ``prueba1234``.
"""

import itertools

from django.contrib.auth.models import Group

from apps.cuentas.models import GRUPO_POR_ROL, Especialidad, Rol, Usuario

CONTRASENA_DE_PRUEBA = "prueba1234"

_consecutivo = itertools.count(1)

# Letras que no lleva ninguna contraseña de las pruebas (salvo la «x» suelta de
# relleno): lo que cambia de un usuario a otro nunca lo acerca a una contraseña.
LETRAS_DEL_CODIGO = "fhjkxy"


def grupo_de(rol):
    """Grupo de Django del rol. Lo crea si alguien vació la tabla (por ejemplo,
    un ``TransactionTestCase``); normalmente ya existe por la migración."""
    grupo, _ = Group.objects.get_or_create(name=GRUPO_POR_ROL[Rol(rol)])
    return grupo


def en_letras(numero):
    """El número escrito solo con letras (1 → A, 26 → Z, 27 → AA): distingue
    nombres de personas, que en la API no llevan dígitos."""
    letras = ""
    while numero > 0:
        numero, resto = divmod(numero - 1, 26)
        letras = chr(ord("A") + resto) + letras
    return letras


def codigo_de(numero):
    """El número escrito con ``LETRAS_DEL_CODIGO`` (1 → fffffh, 6 → ffffhf).

    Distingue a los usuarios que se generan. Con dígitos o con cualquier letra,
    el validador de parecido de Django rechazaba contraseñas buenas según cuántos
    usuarios se hubieran creado antes («recepcionista179»).
    """
    codigo = ""
    while numero > 0:
        numero, resto = divmod(numero, len(LETRAS_DEL_CODIGO))
        codigo = LETRAS_DEL_CODIGO[resto] + codigo
    return codigo.rjust(6, LETRAS_DEL_CODIGO[0])


def crear_usuario(
    rol=Rol.RECEPCIONISTA,
    *,
    usuario=None,
    contrasena=CONTRASENA_DE_PRUEBA,
    especialidad=None,
    **campos,
):
    """Crea un usuario activo con su rol.

    - ``rol``: un valor de ``Rol``; ``None`` crea un usuario sin grupo.
    - ``usuario``: nombre de usuario; si falta, se genera uno único que no se
      parece a ninguna contraseña de las pruebas, igual que los nombres y el correo.
    - ``especialidad``: para técnicos; si falta, ``general``. En los demás
      roles se queda vacía.
    - ``campos``: cualquier otro campo del modelo (``first_name``, ``email``,
      ``telefono``, ``is_active``, ``date_joined``...).

    Nunca crea cuentas con acceso al panel de administración.
    """
    codigo = codigo_de(next(_consecutivo))
    nombre_de_usuario = usuario or f"{rol or 'usuario'}_{codigo}"
    if rol == Rol.TECNICO and especialidad is None:
        especialidad = Especialidad.GENERAL
    if rol != Rol.TECNICO:
        especialidad = None
    datos = {
        "first_name": "Ejemplo",
        "last_name": f"Usuario {codigo.capitalize()}",
        "email": f"{nombre_de_usuario}@example.com",
        "telefono": "",
        **campos,
        "is_staff": False,
        "is_superuser": False,
    }
    nuevo = Usuario(username=nombre_de_usuario, especialidad=especialidad, **datos)
    nuevo.set_password(contrasena)
    nuevo.save()
    if rol is not None:
        nuevo.groups.add(grupo_de(rol))
    return nuevo


def crear_cliente_usuario(**opciones):
    return crear_usuario(Rol.CLIENTE, **opciones)


def crear_recepcionista(**opciones):
    return crear_usuario(Rol.RECEPCIONISTA, **opciones)


def crear_tecnico(**opciones):
    return crear_usuario(Rol.TECNICO, **opciones)


def crear_administrador(**opciones):
    return crear_usuario(Rol.ADMINISTRADOR, **opciones)

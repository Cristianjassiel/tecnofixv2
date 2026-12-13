"""Fábricas de clientes y equipos para las pruebas de todos los agentes
(secciones 3.1 y 13.2)."""

import itertools

from apps.catalogo.models import TipoEquipo
from apps.clientes.models import Cliente, Equipo
from apps.cuentas.tests.fabricas import crear_cliente_usuario, en_letras

_consecutivo = itertools.count(1)


def crear_cliente(*, usuario=None, con_cuenta=False, **campos):
    """Crea un cliente.

    - ``usuario``: su cuenta del portal (un usuario con rol Cliente).
    - ``con_cuenta=True``: si no se da ``usuario``, le crea una cuenta nueva.
    - ``campos``: ``nombre_completo``, ``telefono``, ``correo``, ``direccion``,
      ``fecha_registro``. Sin cuenta ni correo indicado, el correo queda vacío
      (``None``); con cuenta, toma el correo de la cuenta.
    """
    numero = next(_consecutivo)
    if usuario is None and con_cuenta:
        usuario = crear_cliente_usuario()
    datos = {
        "nombre_completo": f"Cliente de Prueba {en_letras(numero)}",
        "telefono": f"418{numero:07d}"[-10:],
        "correo": usuario.email if usuario is not None else None,
        **campos,
    }
    return Cliente.objects.create(usuario=usuario, **datos)


def dar_cuenta(cliente, **opciones):
    """Liga una cuenta nueva de rol Cliente a un cliente que no la tiene y lo devuelve."""
    if cliente.usuario_id is None:
        cliente.usuario = crear_cliente_usuario(**opciones)
        cliente.save(update_fields=["usuario"])
    return cliente


def crear_equipo(cliente=None, *, tipo=TipoEquipo.CELULAR, **campos):
    """Crea un equipo (con un cliente nuevo si no se da uno) y número de serie único."""
    numero = next(_consecutivo)
    if cliente is None:
        cliente = crear_cliente()
    datos = {
        "marca": "Samsung",
        "modelo": "Galaxy A54",
        "numero_serie": f"PRUEBA-{numero:06d}",
        "color": "Negro",
        **campos,
    }
    return Equipo.objects.create(cliente=cliente, tipo=tipo, **datos)

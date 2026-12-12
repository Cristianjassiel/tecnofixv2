"""Personas, peticiones y ayudas comunes de la suite transversal.

Los datos salen de las fábricas del agente de base de datos. Las sesiones son
reales (cookie de Django), no autenticación forzada, para pasar por el mismo
camino que el navegador.
"""

import logging

from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.catalogo.tests.fabricas import crear_accesorio, crear_servicio
from apps.clientes.tests.fabricas import crear_cliente, crear_equipo
from apps.cuentas.models import Rol
from apps.cuentas.tests.fabricas import (
    CONTRASENA_DE_PRUEBA,
    crear_administrador,
    crear_cliente_usuario,
    crear_recepcionista,
    crear_tecnico,
)
from apps.ordenes.models import Estado
from apps.ordenes.tests.fabricas import crear_orden
from apps.ordenes.tests.utilidades import archivo_de_imagen, peticion_de_accion

from .contrato import ClienteDeContrato

ROLES = (Rol.CLIENTE, Rol.RECEPCIONISTA, Rol.TECNICO, Rol.ADMINISTRADOR)
CONTRASENA_NUEVA = "Taller.Dolores.26"


def manana():
    return (timezone.localdate() + timezone.timedelta(days=1)).isoformat()


def navegador(usuario=None, **opciones):
    """Un navegador con la sesión del usuario (o anónimo)."""
    cliente = ClienteDeContrato(**opciones)
    if usuario is not None:
        cliente.force_login(usuario)
    return cliente


def iniciar_sesion(cliente, usuario, contrasena=CONTRASENA_DE_PRUEBA, **extra):
    return cliente.post(
        "/api/auth/login/",
        {"usuario": usuario, "contrasena": contrasena},
        format="json",
        **extra,
    )


def con_token(cliente):
    """Cabecera con el token de seguridad vigente, como la manda el frontend."""
    if "csrftoken" not in cliente.cookies:
        cliente.get("/api/auth/csrf/")
    return {"HTTP_X_CSRFTOKEN": cliente.cookies["csrftoken"].value}


class SinRuido:
    """Calla los avisos de errores esperados y limpia los contadores."""

    def setUp(self):
        super().setUp()
        logging.disable(logging.CRITICAL)
        self.addCleanup(logging.disable, logging.NOTSET)
        cache.clear()


class PruebaTransversal(SinRuido, APITestCase):
    """El personal del taller, dos clientes con cuenta y dos técnicos."""

    @classmethod
    def setUpTestData(cls):
        cls.recepcionista = crear_recepcionista()
        cls.tecnico = crear_tecnico()
        cls.otro_tecnico = crear_tecnico()
        cls.administrador = crear_administrador()
        cls.usuario_cliente = crear_cliente_usuario()
        cls.cliente = crear_cliente(
            usuario=cls.usuario_cliente, nombre_completo="María López"
        )
        cls.usuario_ajeno = crear_cliente_usuario()
        cls.cliente_ajeno = crear_cliente(
            usuario=cls.usuario_ajeno, nombre_completo="Jorge Téllez"
        )
        cls.por_rol = {
            Rol.CLIENTE: cls.usuario_cliente,
            Rol.RECEPCIONISTA: cls.recepcionista,
            Rol.TECNICO: cls.tecnico,
            Rol.ADMINISTRADOR: cls.administrador,
        }

    def orden(self, estado=Estado.RECIBIDO, **opciones):
        opciones.setdefault("cliente", self.cliente)
        opciones.setdefault("tecnico", self.tecnico)
        opciones.setdefault("recibida_por", self.recepcionista)
        return crear_orden(estado, **opciones)

    def accion(self, cliente, accion, folio, **extra):
        metodo, ruta, cuerpo, formato = peticion_de_accion(accion, folio)
        return getattr(cliente, metodo)(ruta, cuerpo, format=formato, **extra)

    def assertError(self, respuesta, estado, codigo):
        self.assertEqual(
            (respuesta.status_code, respuesta.json().get("codigo")),
            (estado, codigo),
            respuesta.content[:300],
        )


# ---------------------------------------------------------------------------
# Una petición válida para cada operación del contrato
# ---------------------------------------------------------------------------

DATOS_CLIENTE = {"nombreCompleto": "Rosa Hernández", "telefono": "4181234567"}
DATOS_SERVICIO = {
    "nombre": "Cambio de batería",
    "tipoEquipo": "celular",
    "precioRefaccion": 300,
    "precioManoObra": 200,
}


def _datos_equipo(prueba):
    return {
        "cliente": prueba.cliente.pk,
        "tipo": "celular",
        "marca": "Motorola",
        "modelo": "G54",
        "numeroSerie": "QA123456",
    }


def _datos_usuario():
    return {
        "nombre": "Elena",
        "apellidos": "Ruiz",
        "usuario": "elena.ruiz",
        "correo": "elena@example.com",
        "rol": "recepcionista",
        "contrasena": CONTRASENA_NUEVA,
    }


def _accion(accion, estado):
    def preparar(prueba):
        folio = prueba.orden(estado).folio
        _metodo, ruta, cuerpo, formato = peticion_de_accion(accion, folio)
        return ruta, cuerpo, formato

    return preparar


def _fija(ruta, cuerpo=None):
    return lambda prueba: (ruta, cuerpo, "json")


def _con(creador, ruta, cuerpo=None):
    def preparar(prueba):
        datos = cuerpo(prueba) if callable(cuerpo) else cuerpo
        return ruta.format(creador(prueba).pk), datos, "json"

    return preparar


def _de_orden(sufijo=""):
    return lambda prueba: (
        f"/api/ordenes/{prueba.orden().folio}/{sufijo}",
        None,
        "json",
    )


def _cliente_suelto(prueba):
    return crear_cliente()


def _equipo_suelto(prueba):
    return crear_equipo(prueba.cliente)


def _servicio(prueba):
    return crear_servicio()


def _usuario_suelto(prueba):
    return crear_recepcionista()


def _usuario_inactivo(prueba):
    return crear_recepcionista(is_active=False)


# (método, ruta del contrato) -> función(prueba) -> (url, cuerpo, formato)
PETICIONES = {
    ("get", "/api/accesorios/"): _fija("/api/accesorios/"),
    ("get", "/api/auditoria/"): _fija("/api/auditoria/"),
    ("get", "/api/bitacora/"): _fija("/api/bitacora/"),
    ("get", "/api/clientes/"): _fija("/api/clientes/"),
    ("post", "/api/clientes/"): _fija("/api/clientes/", DATOS_CLIENTE),
    ("get", "/api/clientes/{id}/"): _con(_cliente_suelto, "/api/clientes/{}/"),
    ("put", "/api/clientes/{id}/"): _con(
        _cliente_suelto, "/api/clientes/{}/", DATOS_CLIENTE
    ),
    ("patch", "/api/clientes/{id}/"): _con(
        _cliente_suelto, "/api/clientes/{}/", {"direccion": "Calle Nueva 1"}
    ),
    ("delete", "/api/clientes/{id}/"): _con(_cliente_suelto, "/api/clientes/{}/"),
    ("get", "/api/clientes/{id}/ordenes/"): _con(
        _cliente_suelto, "/api/clientes/{}/ordenes/"
    ),
    ("get", "/api/dashboard/resumen/"): _fija("/api/dashboard/resumen/"),
    ("get", "/api/equipos/"): _fija("/api/equipos/"),
    ("post", "/api/equipos/"): lambda prueba: (
        "/api/equipos/",
        _datos_equipo(prueba),
        "json",
    ),
    ("get", "/api/equipos/{id}/"): _con(_equipo_suelto, "/api/equipos/{}/"),
    ("put", "/api/equipos/{id}/"): _con(
        _equipo_suelto, "/api/equipos/{}/", _datos_equipo
    ),
    ("patch", "/api/equipos/{id}/"): _con(
        _equipo_suelto, "/api/equipos/{}/", {"color": "Azul"}
    ),
    ("delete", "/api/equipos/{id}/"): _con(_equipo_suelto, "/api/equipos/{}/"),
    ("get", "/api/equipos/{id}/ordenes/"): _con(
        _equipo_suelto, "/api/equipos/{}/ordenes/"
    ),
    ("get", "/api/ordenes/"): _fija("/api/ordenes/"),
    ("post", "/api/ordenes/"): lambda prueba: (
        "/api/ordenes/",
        {
            "equipo": crear_equipo(prueba.cliente).pk,
            "tecnico": prueba.tecnico.pk,
            "fallaReportada": "No enciende desde ayer por la tarde.",
            "categoriaFalla": "carga",
            "accesorios": [crear_accesorio().pk],
            "fechaEntregaEstimada": manana(),
        },
        "json",
    ),
    ("get", "/api/ordenes/{folio}/"): _de_orden(),
    ("patch", "/api/ordenes/{folio}/"): _accion("editar", Estado.RECIBIDO),
    ("post", "/api/ordenes/{folio}/aprobar/"): _accion("aprobar", Estado.REVISION),
    ("post", "/api/ordenes/{folio}/rechazar/"): _accion("rechazar", Estado.REVISION),
    ("post", "/api/ordenes/{folio}/calificar/"): _accion("calificar", Estado.ENTREGADO),
    ("post", "/api/ordenes/{folio}/cotizar/"): _accion("cotizar", Estado.DIAGNOSTICO),
    ("post", "/api/ordenes/{folio}/devolver/"): _accion("devolver", Estado.RECHAZADO),
    ("post", "/api/ordenes/{folio}/entregar/"): _accion("entregar", Estado.TERMINADO),
    ("get", "/api/ordenes/{folio}/evidencias/"): _de_orden("evidencias/"),
    ("post", "/api/ordenes/{folio}/evidencias/"): _accion(
        "subirEvidencia", Estado.RECIBIDO
    ),
    ("post", "/api/ordenes/{folio}/garantia/"): _accion(
        "registrarGarantia", Estado.ENTREGADO
    ),
    ("get", "/api/ordenes/{folio}/historial/"): _de_orden("historial/"),
    ("post", "/api/ordenes/{folio}/iniciar-diagnostico/"): _accion(
        "iniciarDiagnostico", Estado.RECIBIDO
    ),
    ("post", "/api/ordenes/{folio}/marcar-sin-reparacion/"): _accion(
        "marcarSinReparacion", Estado.DIAGNOSTICO
    ),
    ("post", "/api/ordenes/{folio}/terminar/"): _accion("terminar", Estado.ARREGLANDO),
    ("get", "/api/reportes/fallas-frecuentes/"): _fija(
        "/api/reportes/fallas-frecuentes/"
    ),
    ("get", "/api/reportes/ingresos/"): _fija("/api/reportes/ingresos/"),
    ("get", "/api/reportes/ordenes-por-tecnico/"): _fija(
        "/api/reportes/ordenes-por-tecnico/"
    ),
    ("get", "/api/reportes/tiempo-promedio/"): _fija("/api/reportes/tiempo-promedio/"),
    ("get", "/api/servicios/"): _fija("/api/servicios/"),
    ("post", "/api/servicios/"): _fija("/api/servicios/", DATOS_SERVICIO),
    ("get", "/api/servicios/{id}/"): _con(_servicio, "/api/servicios/{}/"),
    ("put", "/api/servicios/{id}/"): _con(
        _servicio, "/api/servicios/{}/", DATOS_SERVICIO
    ),
    ("patch", "/api/servicios/{id}/"): _con(
        _servicio, "/api/servicios/{}/", {"precioManoObra": 250}
    ),
    ("post", "/api/servicios/{id}/activar/"): _con(
        _servicio, "/api/servicios/{}/activar/"
    ),
    ("post", "/api/servicios/{id}/desactivar/"): _con(
        _servicio, "/api/servicios/{}/desactivar/"
    ),
    ("get", "/api/tecnicos/"): _fija("/api/tecnicos/"),
    ("get", "/api/usuarios/"): _fija("/api/usuarios/"),
    ("post", "/api/usuarios/"): lambda prueba: (
        "/api/usuarios/",
        _datos_usuario(),
        "json",
    ),
    ("get", "/api/usuarios/{id}/"): _con(_usuario_suelto, "/api/usuarios/{}/"),
    ("patch", "/api/usuarios/{id}/"): _con(
        _usuario_suelto, "/api/usuarios/{}/", {"nombre": "Elena"}
    ),
    ("post", "/api/usuarios/{id}/activar/"): _con(
        _usuario_inactivo, "/api/usuarios/{}/activar/"
    ),
    ("post", "/api/usuarios/{id}/desactivar/"): _con(
        _usuario_suelto, "/api/usuarios/{}/desactivar/"
    ),
    # Con sesión, sin permiso de la matriz.
    ("post", "/api/auth/logout/"): _fija("/api/auth/logout/"),
    ("get", "/api/auth/me/"): _fija("/api/auth/me/"),
}


def enviar(cliente, metodo, peticion, **extra):
    url, cuerpo, formato = peticion
    if metodo == "get":
        return cliente.get(url, **extra)
    return getattr(cliente, metodo)(url, cuerpo, format=formato, **extra)


__all__ = [
    "CONTRASENA_DE_PRUEBA",
    "CONTRASENA_NUEVA",
    "PETICIONES",
    "ROLES",
    "PruebaTransversal",
    "SinRuido",
    "archivo_de_imagen",
    "con_token",
    "enviar",
    "iniciar_sesion",
    "manana",
    "navegador",
]

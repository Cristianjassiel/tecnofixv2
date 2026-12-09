"""Ayudas para las pruebas del flujo de órdenes. Los datos salen de las fábricas
del agente de base de datos."""

import io

from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APIClient, APITestCase

from apps.clientes.tests.fabricas import crear_cliente
from apps.cuentas.tests.fabricas import (
    crear_administrador,
    crear_cliente_usuario,
    crear_recepcionista,
    crear_tecnico,
)
from apps.ordenes.models import Estado
from apps.ordenes.tests.fabricas import crear_orden

DIAGNOSTICO = "Puerto de carga dañado por humedad. Requiere cambio."
NOTAS = "Se cambió el puerto de carga y se probó con 2 cargadores."
MOTIVO = "La placa está dañada y no hay refacción disponible."
FALLA = "La pantalla volvió a parpadear después de la reparación."


def url_orden(folio, accion=None):
    if accion is None:
        return f"/api/ordenes/{folio}/"
    return f"/api/ordenes/{folio}/{accion}/"


def archivo_de_imagen(formato="PNG", nombre="foto.png", tamano=(8, 8)):
    contenido = io.BytesIO()
    Image.new("RGB", tamano, color=(10, 120, 200)).save(contenido, format=formato)
    tipo = {"PNG": "image/png", "JPEG": "image/jpeg", "GIF": "image/gif"}[formato]
    return SimpleUploadedFile(nombre, contenido.getvalue(), content_type=tipo)


# Cuerpo válido de cada acción de ``accionesPermitidas``: (método, ruta, cuerpo, formato).
def peticion_de_accion(accion, folio):
    cuerpos = {
        "editar": ("patch", url_orden(folio), {"prioridad": "urgente"}, "json"),
        "iniciarDiagnostico": (
            "post",
            url_orden(folio, "iniciar-diagnostico"),
            {},
            "json",
        ),
        "cotizar": (
            "post",
            url_orden(folio, "cotizar"),
            {
                "diagnosticoTecnico": DIAGNOSTICO,
                "costoRefaccion": 300,
                "costoManoObra": 200,
                "cargoDiagnostico": 100,
            },
            "json",
        ),
        "aprobar": ("post", url_orden(folio, "aprobar"), {}, "json"),
        "rechazar": ("post", url_orden(folio, "rechazar"), {}, "json"),
        "terminar": (
            "post",
            url_orden(folio, "terminar"),
            {"notasReparacion": NOTAS, "costoFinal": 600},
            "json",
        ),
        "entregar": (
            "post",
            url_orden(folio, "entregar"),
            {"metodoPago": "efectivo"},
            "json",
        ),
        "marcarSinReparacion": (
            "post",
            url_orden(folio, "marcar-sin-reparacion"),
            {"comentario": MOTIVO},
            "json",
        ),
        "devolver": (
            "post",
            url_orden(folio, "devolver"),
            {"metodoPago": "tarjeta"},
            "json",
        ),
        "calificar": ("post", url_orden(folio, "calificar"), {"puntuacion": 5}, "json"),
        "registrarGarantia": (
            "post",
            url_orden(folio, "garantia"),
            {"fallaReportada": FALLA, "categoriaFalla": "pantalla"},
            "json",
        ),
        "subirEvidencia": (
            "post",
            url_orden(folio, "evidencias"),
            {"imagen": archivo_de_imagen(), "momento": "recepcion"},
            "multipart",
        ),
    }
    return cuerpos[accion]


class PruebaDeOrdenes(APITestCase):
    """Personas de un taller: un cliente con cuenta, otro cliente, recepción,
    dos técnicos y un administrador."""

    @classmethod
    def setUpTestData(cls):
        cls.recepcionista = crear_recepcionista()
        cls.tecnico = crear_tecnico()
        cls.otro_tecnico = crear_tecnico()
        cls.administrador = crear_administrador()
        cls.usuario_cliente = crear_cliente_usuario()
        cls.cliente = crear_cliente(usuario=cls.usuario_cliente)
        cls.usuario_otro_cliente = crear_cliente_usuario()
        cls.otro_cliente = crear_cliente(usuario=cls.usuario_otro_cliente)

    def orden(self, estado=Estado.RECIBIDO, **opciones):
        opciones.setdefault("cliente", self.cliente)
        opciones.setdefault("tecnico", self.tecnico)
        opciones.setdefault("recibida_por", self.recepcionista)
        return crear_orden(estado, **opciones)

    def como(self, usuario):
        cliente = APIClient()
        if usuario is not None:
            cliente.force_authenticate(usuario)
        return cliente

    def accion(self, usuario, accion, folio):
        metodo, ruta, cuerpo, formato = peticion_de_accion(accion, folio)
        return getattr(self.como(usuario), metodo)(ruta, cuerpo, format=formato)

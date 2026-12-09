"""Servicios de clientes y equipos: la restricción de la base como segunda línea.

Si dos peticiones llegan al mismo tiempo, la revisión previa no alcanza a ver
a la otra; la base lo detiene y el servicio responde igual que siempre.
"""

from unittest import mock

from django.db.models import ProtectedError
from django.test import TestCase
from rest_framework.exceptions import ValidationError

from apps.clientes import services
from apps.clientes.models import Cliente, Equipo
from apps.clientes.tests.fabricas import crear_cliente, crear_equipo
from apps.core.errores import Conflicto


class CarrerasTests(TestCase):
    def test_correo_repetido_al_mismo_tiempo_es_error_de_correo(self):
        crear_cliente(correo="ana@correo.com")
        with (
            mock.patch.object(services, "_revisar_correo_libre"),
            self.assertRaises(ValidationError) as error,
        ):
            services.crear_cliente(
                datos={
                    "nombre_completo": "Ana Ruiz",
                    "telefono": "4181112233",
                    "correo": "ANA@correo.com",
                }
            )
        self.assertEqual(
            error.exception.detail, {"correo": services.MENSAJE_CORREO_REPETIDO}
        )

    def test_serie_repetida_al_mismo_tiempo_es_error_de_serie(self):
        existente = crear_equipo(numero_serie="CARRERA-1")
        with (
            mock.patch.object(services, "_revisar_serie_libre"),
            self.assertRaises(ValidationError) as error,
        ):
            services.crear_equipo(
                datos={
                    "cliente": existente.cliente,
                    "tipo": "celular",
                    "marca": "Motorola",
                    "modelo": "G84",
                    "numero_serie": "carrera-1",
                }
            )
        self.assertEqual(
            error.exception.detail, {"numero_serie": services.MENSAJE_SERIE_REPETIDA}
        )

    def test_equipo_registrado_al_borrar_el_cliente_es_conflicto(self):
        cliente = crear_cliente()
        with (
            mock.patch.object(Cliente, "delete", side_effect=ProtectedError("", set())),
            self.assertRaises(Conflicto),
        ):
            services.eliminar_cliente(cliente)
        self.assertTrue(Cliente.objects.filter(pk=cliente.pk).exists())

    def test_orden_registrada_al_borrar_el_equipo_es_conflicto(self):
        equipo = crear_equipo()
        with (
            mock.patch.object(Equipo, "delete", side_effect=ProtectedError("", set())),
            self.assertRaises(Conflicto),
        ):
            services.eliminar_equipo(equipo)
        self.assertTrue(Equipo.objects.filter(pk=equipo.pk).exists())

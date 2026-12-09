"""Pruebas directas de selectors.py y services.py del catálogo."""

from decimal import Decimal

from django.test import TestCase

from apps.catalogo import selectors, services
from apps.catalogo.models import Servicio
from apps.catalogo.tests.fabricas import crear_accesorio, crear_servicio
from apps.core.models import AccionAuditoria, RegistroAuditoria
from apps.cuentas.tests.fabricas import (
    crear_administrador,
    crear_cliente_usuario,
    crear_recepcionista,
    crear_tecnico,
    crear_usuario,
)


class ServiciosVisiblesTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.activo = crear_servicio("Activo")
        cls.inactivo = crear_servicio("Inactivo", activo=False)

    def test_por_rol(self):
        todos = {self.activo, self.inactivo}
        casos = [
            (crear_administrador(), todos),
            (crear_recepcionista(), todos),
            (crear_tecnico(), {self.activo}),
            (crear_cliente_usuario(), set()),
            (crear_usuario(None), set()),
        ]
        for usuario, esperado in casos:
            with self.subTest(usuario=usuario.username):
                self.assertEqual(set(selectors.servicios_visibles(usuario)), esperado)

    def test_accesorios_por_nombre(self):
        crear_accesorio("Memoria SD")
        crear_accesorio("Cargador")
        self.assertEqual(
            [a.nombre for a in selectors.accesorios()], ["Cargador", "Memoria SD"]
        )


class ServiciosDelCatalogoTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.administrador = crear_administrador()

    def test_crear_servicio(self):
        servicio = services.crear_servicio(
            {
                "nombre": "Cambio de puerto",
                "tipo_equipo": "celular",
                "precio_refaccion": Decimal(150),
                "precio_mano_obra": Decimal(200),
            },
            self.administrador,
        )
        self.assertTrue(servicio.activo)
        self.assertEqual(Servicio.objects.get().nombre, "Cambio de puerto")

    def test_cambiar_los_dos_precios_deja_un_solo_registro(self):
        servicio = crear_servicio(
            precio_refaccion=Decimal(100), precio_mano_obra=Decimal(200)
        )
        services.actualizar_servicio(
            servicio,
            {"precio_refaccion": Decimal(110), "precio_mano_obra": Decimal(220)},
            self.administrador,
        )
        registro = RegistroAuditoria.objects.get()
        self.assertEqual(registro.accion, AccionAuditoria.PRECIO_CAMBIADO)
        self.assertEqual(
            registro.detalle["antes"],
            {"precio_refaccion": "100.00", "precio_mano_obra": "200.00"},
        )
        self.assertEqual(
            registro.detalle["despues"],
            {"precio_refaccion": "110.00", "precio_mano_obra": "220.00"},
        )

    def test_el_antes_sale_de_la_base_y_no_del_objeto_recibido(self):
        servicio = crear_servicio(precio_refaccion=Decimal(100))
        Servicio.objects.filter(pk=servicio.pk).update(precio_refaccion=Decimal(120))
        services.actualizar_servicio(
            servicio, {"precio_refaccion": Decimal(130)}, self.administrador
        )
        registro = RegistroAuditoria.objects.get()
        self.assertEqual(registro.detalle["antes"]["precio_refaccion"], "120.00")

    def test_activar_un_servicio_inactivo(self):
        servicio = crear_servicio(activo=False)
        resultado = services.activar_servicio(servicio, self.administrador)
        self.assertTrue(resultado.activo)
        registro = RegistroAuditoria.objects.get()
        self.assertEqual(registro.accion, AccionAuditoria.SERVICIO_ACTIVADO)
        self.assertIsNone(registro.ip)

    def test_desactivar_dos_veces_deja_un_solo_registro(self):
        servicio = crear_servicio()
        services.desactivar_servicio(servicio, self.administrador)
        services.desactivar_servicio(servicio, self.administrador)
        self.assertEqual(RegistroAuditoria.objects.count(), 1)

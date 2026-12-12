"""Dos personas a la vez: ninguna regla se rompe y nada responde 500."""

import threading
from unittest import expectedFailure, mock

from django.db import connections
from django.test import TransactionTestCase

from apps.clientes.models import Cliente, Equipo
from apps.clientes.tests.fabricas import crear_cliente, crear_equipo
from apps.cuentas.models import Usuario
from apps.cuentas.tests.fabricas import (
    crear_administrador,
    crear_recepcionista,
    crear_tecnico,
)
from apps.ordenes.models import Calificacion, Estado, HistorialEstado, OrdenServicio
from apps.ordenes.tests.fabricas import crear_orden

from .utilidades import CONTRASENA_NUEVA, SinRuido, manana, navegador


class SimultaneasTests(SinRuido, TransactionTestCase):
    # Sin esto, vaciar las tablas al terminar rompe las pruebas que siguen.
    serialized_rollback = True

    def setUp(self):
        super().setUp()
        self.recepcionista = crear_recepcionista()
        self.tecnico = crear_tecnico()
        self.administrador = crear_administrador()
        self.cliente = crear_cliente(con_cuenta=True, nombre_completo="María López")

    def a_la_vez(self, *peticiones):
        """Cada petición: (usuario, ruta, datos). Devuelve los códigos."""
        salida, codigos = threading.Barrier(len(peticiones)), []

        def una(sesion, ruta, datos):
            try:
                salida.wait()
                codigos.append(
                    sesion.post(f"/api/{ruta}", datos, format="json").status_code
                )
            finally:
                connections.close_all()

        hilos = [
            threading.Thread(target=una, args=(navegador(u), ruta, datos))
            for u, ruta, datos in peticiones
        ]
        for hilo in hilos:
            hilo.start()
        for hilo in hilos:
            hilo.join()
        self.assertEqual(len(codigos), len(peticiones))
        return sorted(codigos)

    def orden(self, estado):
        return crear_orden(
            estado,
            cliente=self.cliente,
            tecnico=self.tecnico,
            recibida_por=self.recepcionista,
        )

    def test_los_folios_no_se_repiten(self):
        equipo = crear_equipo(self.cliente)
        datos = {
            "equipo": equipo.pk,
            "fallaReportada": "No enciende desde ayer.",
            "categoriaFalla": "carga",
            "fechaEntregaEstimada": manana(),
        }
        codigos = self.a_la_vez(*[(self.recepcionista, "ordenes/", datos)] * 10)
        self.assertEqual(codigos, [201] * 10)
        folios = sorted(OrdenServicio.objects.values_list("folio", flat=True))
        self.assertEqual(folios, list(range(folios[0], folios[0] + 10)))

    def test_aprobar_y_rechazar(self):
        orden = self.orden(Estado.REVISION)
        dueno = self.cliente.usuario
        ruta = f"ordenes/{orden.folio}/"
        codigos = self.a_la_vez(
            (dueno, f"{ruta}aprobar/", {}), (dueno, f"{ruta}rechazar/", {})
        )
        self.assertEqual(codigos, [200, 409])
        orden.refresh_from_db()
        self.assertEqual(orden.cotizacion.aprobada, orden.estado == Estado.ARREGLANDO)

    def test_un_solo_cobro_y_una_sola_calificacion(self):
        por_entregar = self.orden(Estado.TERMINADO)
        pago = {"metodoPago": "efectivo"}
        codigos = self.a_la_vez(
            *[(self.recepcionista, f"ordenes/{por_entregar.folio}/entregar/", pago)] * 4
        )
        self.assertEqual(codigos, [200, 409, 409, 409])
        self.assertEqual(
            HistorialEstado.objects.filter(
                orden=por_entregar, estado_nuevo=Estado.ENTREGADO
            ).count(),
            1,
        )
        nota = {"puntuacion": 5}
        codigos = self.a_la_vez(
            *[(self.cliente.usuario, f"ordenes/{por_entregar.folio}/calificar/", nota)]
            * 4
        )
        self.assertEqual(codigos, [200, 409, 409, 409])
        self.assertEqual(Calificacion.objects.count(), 1)

    def test_dos_cotizaciones(self):
        orden = self.orden(Estado.DIAGNOSTICO)
        datos = {
            "diagnosticoTecnico": "Hay que cambiar el módulo completo.",
            "costoRefaccion": 1,
            "costoManoObra": 1,
            "cargoDiagnostico": 1,
        }
        codigos = self.a_la_vez(
            *[(self.tecnico, f"ordenes/{orden.folio}/cotizar/", datos)] * 3
        )
        self.assertEqual(codigos, [200, 409, 409])

    def test_duplicados_responden_400_no_500(self):
        casos = (
            (
                self.recepcionista,
                "clientes/",
                {
                    "nombreCompleto": "Rosa Díaz",
                    "telefono": "4181234567",
                    "correo": "rosa@example.com",
                },
                lambda: Cliente.objects.filter(correo="rosa@example.com").count(),
            ),
            (
                self.recepcionista,
                "equipos/",
                {
                    "cliente": self.cliente.pk,
                    "tipo": "celular",
                    "marca": "Motorola",
                    "modelo": "G54",
                    "numeroSerie": "IGUAL123",
                },
                lambda: Equipo.objects.filter(numero_serie="IGUAL123").count(),
            ),
            (
                self.administrador,
                "usuarios/",
                {
                    "nombre": "Elena",
                    "apellidos": "Ruiz",
                    "usuario": "elena.ruiz",
                    "correo": "elena@example.com",
                    "rol": "recepcionista",
                    "contrasena": CONTRASENA_NUEVA,
                },
                lambda: Usuario.objects.filter(username="elena.ruiz").count(),
            ),
        )
        for usuario, ruta, datos, cuantos in casos:
            with self.subTest(ruta=ruta):
                codigos = self.a_la_vez(*[(usuario, ruta, datos)] * 4)
                self.assertEqual(codigos, [201, 400, 400, 400])
                self.assertEqual(cuantos(), 1)

    def test_una_ficha_de_cliente_no_queda_con_dos_cuentas(self):
        ficha = crear_cliente(nombre_completo="Sin Cuenta")
        datos = {
            "nombre": "Sin",
            "apellidos": "Cuenta",
            "rol": "cliente",
            "cliente": ficha.pk,
            "contrasena": CONTRASENA_NUEVA,
        }
        codigos = self.a_la_vez(
            *[
                (
                    self.administrador,
                    "usuarios/",
                    {**datos, "usuario": f"cuenta{n}", "correo": f"c{n}@example.com"},
                )
                for n in range(3)
            ]
        )
        self.assertEqual(codigos, [201, 400, 400])

    def durante_el_alta(self, equipo, editar):
        """Registra una orden del equipo y, con la orden ya insertada pero sin
        confirmar, corre ``editar``. Devuelve los códigos de los dos."""
        guardar, insertada, codigos = OrdenServicio.save, threading.Event(), {}
        termino = threading.Event()

        def guardar_y_esperar(orden, *args, **opciones):
            guardar(orden, *args, **opciones)
            insertada.set()
            termino.wait(2)

        def registrar():
            return navegador(self.recepcionista).post(
                "/api/ordenes/",
                {
                    "equipo": equipo.pk,
                    "fallaReportada": "No enciende desde ayer.",
                    "categoriaFalla": "carga",
                    "fechaEntregaEstimada": manana(),
                },
                format="json",
            )

        def en_hilo(nombre, peticion):
            try:
                codigos[nombre] = peticion().status_code
            finally:
                connections.close_all()

        alta = threading.Thread(target=en_hilo, args=("alta", registrar))
        edicion = threading.Thread(target=en_hilo, args=("edicion", editar))
        with mock.patch.object(OrdenServicio, "save", guardar_y_esperar):
            alta.start()
            self.assertTrue(insertada.wait(10))
            edicion.start()
            edicion.join(2)
            termino.set()
            alta.join()
            edicion.join()
        return codigos

    # QA-18 está abierto: quitar las marcas al corregirlo.

    @expectedFailure
    def test_qa18_cambiar_el_cliente_mientras_se_registra_una_orden(self):
        """QA-18: la edición debe esperar a la orden y entonces responder 409."""
        equipo = crear_equipo(self.cliente)
        otro = crear_cliente(con_cuenta=True, nombre_completo="Jorge Téllez")
        codigos = self.durante_el_alta(
            equipo,
            lambda: navegador(self.recepcionista).patch(
                f"/api/equipos/{equipo.pk}/", {"cliente": otro.pk}, format="json"
            ),
        )
        self.assertEqual(codigos, {"alta": 201, "edicion": 409})

    @expectedFailure
    def test_qa18_borrar_el_equipo_mientras_se_registra_una_orden(self):
        """QA-18: ninguna de las dos peticiones responde 500."""
        equipo = crear_equipo(self.cliente)
        codigos = self.durante_el_alta(
            equipo,
            lambda: navegador(self.administrador).delete(f"/api/equipos/{equipo.pk}/"),
        )
        self.assertEqual(codigos, {"alta": 201, "edicion": 409})

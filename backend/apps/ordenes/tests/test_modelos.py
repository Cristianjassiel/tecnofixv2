"""Pruebas de los modelos de órdenes: folio, restricciones de la base,
propiedades calculadas, fábricas y panel de solo lectura (secciones 6, 9.1 y 13).

Las restricciones se prueban contra la base, sin pasar por serializers.
"""

import itertools
import shutil
import tempfile
import threading
import time
import unittest
from datetime import timedelta
from decimal import Decimal

from django.db import IntegrityError, connection, transaction
from django.db.models import ProtectedError
from django.test import TestCase, TransactionTestCase, override_settings
from django.utils import timezone

from apps.catalogo.tests.fabricas import crear_servicio
from apps.clientes.tests.fabricas import crear_equipo
from apps.cuentas.models import Rol, Usuario, rol_de
from apps.cuentas.tests.fabricas import crear_recepcionista
from apps.ordenes.models import (
    Calificacion,
    ContadorFolio,
    Cotizacion,
    Estado,
    HistorialEstado,
    MomentoEvidencia,
    OrdenServicio,
)
from apps.ordenes.tests.fabricas import (
    crear_calificacion,
    crear_evidencia,
    crear_orden,
    crear_orden_de_garantia,
)

# Tabla 9.1: transiciones válidas y el rol de quien las hace.
TRANSICIONES = {
    (Estado.RECIBIDO, Estado.DIAGNOSTICO): Rol.TECNICO,
    (Estado.DIAGNOSTICO, Estado.REVISION): Rol.TECNICO,
    (Estado.REVISION, Estado.ARREGLANDO): Rol.CLIENTE,
    (Estado.REVISION, Estado.RECHAZADO): Rol.CLIENTE,
    (Estado.ARREGLANDO, Estado.TERMINADO): Rol.TECNICO,
    (Estado.TERMINADO, Estado.ENTREGADO): Rol.RECEPCIONISTA,
    (Estado.DIAGNOSTICO, Estado.RECHAZADO): Rol.TECNICO,
    (Estado.RECHAZADO, Estado.DEVUELTO): Rol.RECEPCIONISTA,
}


def nueva_orden_sin_fabrica(**campos):
    """Orden recién recibida creada directo con el ORM (sin la fábrica)."""
    datos = {
        "equipo": crear_equipo(),
        "recibida_por": crear_recepcionista(),
        "falla_reportada": "No enciende desde ayer.",
        "categoria_falla": "otro",
        "fecha_entrega_estimada": timezone.localdate(),
        **campos,
    }
    return OrdenServicio.objects.create(**datos)


class FolioTests(TestCase):
    def test_el_primer_folio_es_1001_y_los_siguientes_son_consecutivos(self):
        primera = nueva_orden_sin_fabrica()
        segunda = nueva_orden_sin_fabrica()
        self.assertEqual((primera.folio, segunda.folio), (1001, 1002))

    def test_guardar_otra_vez_no_cambia_el_folio(self):
        orden = nueva_orden_sin_fabrica()
        orden.prioridad = "urgente"
        orden.save()
        orden.refresh_from_db()
        self.assertEqual(orden.folio, 1001)

    def test_al_crear_se_ignora_el_folio_que_venga_y_se_usa_el_del_contador(self):
        con_folio_propio = nueva_orden_sin_fabrica(folio=5000)
        con_folio_siguiente = nueva_orden_sin_fabrica(folio=1002)
        self.assertEqual(
            (con_folio_propio.folio, con_folio_siguiente.folio), (1001, 1002)
        )
        sin_folio = OrdenServicio(
            equipo=crear_equipo(),
            recibida_por=crear_recepcionista(),
            falla_reportada="No enciende desde ayer.",
            categoria_falla="otro",
            fecha_entrega_estimada=timezone.localdate(),
            folio=1001,
        )
        sin_folio.save()
        self.assertEqual(sin_folio.folio, 1003)
        # La siguiente orden normal no choca con ningún folio pedido a mano.
        self.assertEqual(nueva_orden_sin_fabrica().folio, 1004)
        self.assertFalse(OrdenServicio.objects.filter(folio=5000).exists())

    def test_guardar_una_orden_existente_no_cambia_su_folio(self):
        orden = nueva_orden_sin_fabrica()
        orden.folio = 9999
        orden.prioridad = "urgente"
        orden.save()
        orden.refresh_from_db()
        self.assertEqual((orden.folio, orden.prioridad), (1001, "urgente"))
        orden.folio = 9999
        orden.save(update_fields=["folio", "prioridad"])
        orden.refresh_from_db()
        self.assertEqual(orden.folio, 1001)

    def test_una_creacion_fallida_no_gasta_folio(self):
        nueva_orden_sin_fabrica()
        fallida = OrdenServicio(
            equipo=crear_equipo(),
            recibida_por=crear_recepcionista(),
            falla_reportada="No enciende desde ayer.",
            categoria_falla="inventada",
            fecha_entrega_estimada=timezone.localdate(),
        )
        with self.assertRaises(IntegrityError), transaction.atomic():
            fallida.save()
        self.assertIsNone(fallida.folio)
        self.assertEqual(nueva_orden_sin_fabrica().folio, 1002)

    def test_la_base_rechaza_un_folio_repetido(self):
        primera = nueva_orden_sin_fabrica()
        segunda = nueva_orden_sin_fabrica()
        with self.assertRaises(IntegrityError), transaction.atomic():
            OrdenServicio.objects.filter(pk=segunda.pk).update(folio=primera.folio)

    def test_la_base_rechaza_un_folio_menor_a_1001(self):
        orden = nueva_orden_sin_fabrica()
        with self.assertRaises(IntegrityError), transaction.atomic():
            OrdenServicio.objects.filter(pk=orden.pk).update(folio=1000)

    def test_si_alguien_vacio_el_contador_se_recrea(self):
        ContadorFolio.objects.all().delete()
        self.assertEqual(nueva_orden_sin_fabrica().folio, 1001)


@unittest.skipUnless(
    connection.vendor == "postgresql",
    "Las creaciones simultáneas necesitan una base compartida entre hilos "
    "(PostgreSQL); SQLite en memoria no la comparte. La aprobación de fase "
    "corre contra PostgreSQL.",
)
class FolioConCreacionesSimultaneasTests(TransactionTestCase):
    serialized_rollback = True
    HILOS = 8

    def test_ordenes_creadas_al_mismo_tiempo_no_repiten_folio(self):
        equipo = crear_equipo()
        recepcionista = crear_recepcionista()
        salida = threading.Barrier(self.HILOS)
        folios = []
        errores = []

        def crear():
            try:
                salida.wait()
                with transaction.atomic():
                    orden = OrdenServicio.objects.create(
                        equipo=equipo,
                        recibida_por=recepcionista,
                        falla_reportada="No enciende desde ayer.",
                        categoria_falla="otro",
                        fecha_entrega_estimada=timezone.localdate(),
                    )
                    # Mantiene abierta la transacción para forzar el choque.
                    time.sleep(0.05)
                folios.append(orden.folio)
            except IntegrityError as error:  # pragma: no cover - solo si falla
                errores.append(error)
            finally:
                connection.close()

        hilos = [threading.Thread(target=crear) for _ in range(self.HILOS)]
        for hilo in hilos:
            hilo.start()
        for hilo in hilos:
            hilo.join()

        self.assertEqual(errores, [])
        self.assertEqual(sorted(folios), list(range(1001, 1001 + self.HILOS)))
        self.assertEqual(
            sorted(OrdenServicio.objects.values_list("folio", flat=True)),
            list(range(1001, 1001 + self.HILOS)),
        )


class RestriccionesDeLaOrdenTests(TestCase):
    def actualizar(self, orden, **campos):
        with self.assertRaises(IntegrityError), transaction.atomic():
            OrdenServicio.objects.filter(pk=orden.pk).update(**campos)

    def test_las_opciones_solo_aceptan_sus_valores(self):
        orden = nueva_orden_sin_fabrica()
        for campo, valor in (
            ("estado", "perdido"),
            ("prioridad", "altisima"),
            ("categoria_falla", "inventada"),
            ("metodo_pago", "trueque"),
        ):
            with self.subTest(campo=campo):
                self.actualizar(orden, **{campo: valor})

    def test_el_costo_final_va_de_0_a_100000(self):
        orden = crear_orden(Estado.TERMINADO)
        self.actualizar(orden, costo_final=Decimal(-1))
        self.actualizar(orden, costo_final=Decimal("100000.01"))
        OrdenServicio.objects.filter(pk=orden.pk).update(costo_final=Decimal(100000))

    def test_una_orden_terminada_tiene_costo_final(self):
        self.actualizar(crear_orden(Estado.TERMINADO), costo_final=None)

    def test_una_orden_cerrada_tiene_cobro_y_fecha_de_entrega(self):
        for estado in (Estado.ENTREGADO, Estado.DEVUELTO):
            orden = crear_orden(estado)
            for campo in ("costo_final", "metodo_pago", "fecha_entrega"):
                with self.subTest(estado=estado, campo=campo):
                    self.actualizar(orden, **{campo: None})

    def test_una_orden_no_es_su_propia_orden_original(self):
        orden = nueva_orden_sin_fabrica()
        self.actualizar(orden, orden_original=orden)

    def test_nada_de_lo_que_cuelga_de_una_orden_se_borra_en_cascada(self):
        orden = crear_orden(Estado.ENTREGADO)
        crear_calificacion(orden)
        with self.assertRaises(ProtectedError):
            orden.delete()

    def test_la_base_impide_borrar_una_orden_con_historial_aunque_se_salte_django(
        self,
    ):
        orden = crear_orden(Estado.DIAGNOSTICO)
        with self.assertRaises(IntegrityError), transaction.atomic():
            with connection.cursor() as cursor:
                cursor.execute(
                    "DELETE FROM ordenes_ordenservicio WHERE id = %s", [orden.pk]
                )
            connection.check_constraints()

    def test_una_orden_original_con_garantias_no_se_borra(self):
        original = crear_orden(Estado.ENTREGADO)
        crear_orden_de_garantia(original)
        with self.assertRaises(ProtectedError):
            OrdenServicio.objects.filter(pk=original.pk).delete()


class RestriccionesDeLoQueCuelgaDeLaOrdenTests(TestCase):
    def test_los_montos_de_la_cotizacion_van_de_0_a_100000(self):
        orden = crear_orden(Estado.REVISION)
        for campo in ("costo_refaccion", "costo_mano_obra", "cargo_diagnostico"):
            for valor in (Decimal("-0.01"), Decimal("100000.01")):
                with (
                    self.subTest(campo=campo, valor=valor),
                    self.assertRaises(IntegrityError),
                    transaction.atomic(),
                ):
                    Cotizacion.objects.filter(orden=orden).update(**{campo: valor})

    def test_una_respuesta_de_la_cotizacion_lleva_fecha_y_al_reves(self):
        orden = crear_orden(Estado.REVISION)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Cotizacion.objects.filter(orden=orden).update(aprobada=True)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Cotizacion.objects.filter(orden=orden).update(
                fecha_respuesta=timezone.now()
            )

    def test_la_puntuacion_va_de_1_a_5(self):
        orden = crear_orden(Estado.ENTREGADO)
        for puntuacion in (0, 6):
            with (
                self.subTest(puntuacion=puntuacion),
                self.assertRaises(IntegrityError),
                transaction.atomic(),
            ):
                Calificacion.objects.create(orden=orden, puntuacion=puntuacion)
        Calificacion.objects.create(orden=orden, puntuacion=5)

    def test_una_orden_tiene_una_sola_cotizacion_y_una_sola_calificacion(self):
        orden = crear_orden(Estado.ENTREGADO)
        crear_calificacion(orden)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Calificacion.objects.create(orden=orden, puntuacion=3)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Cotizacion.objects.create(
                orden=orden,
                costo_refaccion=1,
                costo_mano_obra=1,
                cargo_diagnostico=1,
            )

    def test_el_historial_solo_acepta_estados_validos(self):
        orden = crear_orden()
        with self.assertRaises(IntegrityError), transaction.atomic():
            HistorialEstado.objects.filter(orden=orden).update(estado_nuevo="perdido")
        with self.assertRaises(IntegrityError), transaction.atomic():
            HistorialEstado.objects.filter(orden=orden).update(
                estado_anterior="perdido"
            )

    def test_la_evidencia_solo_acepta_sus_momentos(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            crear_evidencia(crear_orden(), momento="despues")


class PropiedadesTests(TestCase):
    def test_esta_cerrada_solo_si_esta_entregada_o_devuelta(self):
        for estado in Estado:
            with self.subTest(estado=estado):
                orden = crear_orden(estado)
                self.assertEqual(
                    orden.esta_cerrada, estado in (Estado.ENTREGADO, Estado.DEVUELTO)
                )

    def test_es_de_garantia_si_tiene_orden_original(self):
        original = crear_orden(Estado.ENTREGADO)
        self.assertFalse(original.es_de_garantia)
        self.assertTrue(crear_orden_de_garantia(original).es_de_garantia)

    def test_en_garantia_cuenta_hasta_el_ultimo_dia_inclusive(self):
        ahora = timezone.now()
        dentro = crear_orden(
            Estado.ENTREGADO,
            fecha_recepcion=ahora - timedelta(days=30) - timedelta(hours=5),
        )
        dentro.fecha_entrega = ahora - timedelta(days=30)
        self.assertTrue(dentro.en_garantia)
        dentro.fecha_entrega = ahora - timedelta(days=31)
        self.assertFalse(dentro.en_garantia)

    def test_en_garantia_respeta_los_dias_de_garantia_de_la_orden(self):
        orden = crear_orden(Estado.ENTREGADO, garantia_dias=0)
        orden.fecha_entrega = timezone.now() - timedelta(days=1)
        self.assertFalse(orden.en_garantia)

    def test_solo_una_orden_entregada_puede_estar_en_garantia(self):
        for estado in Estado:
            with self.subTest(estado=estado):
                orden = crear_orden(estado)
                self.assertEqual(orden.en_garantia, estado == Estado.ENTREGADO)

    def test_el_total_de_la_cotizacion_suma_los_tres_montos(self):
        orden = crear_orden(
            Estado.REVISION,
            costo_refaccion=Decimal("850.00"),
            costo_mano_obra=Decimal("400.00"),
            cargo_diagnostico=Decimal("150.00"),
        )
        self.assertEqual(orden.cotizacion.total, Decimal("1400.00"))


class RevisaCoherencia:
    """Revisa que una orden respete la tabla 9.1. Lo usan también las pruebas
    de los datos de demostración."""

    # Folios cuyo costo final difiere del total de la cotización a propósito.
    folios_con_ajuste = ()

    def revisar_coherencia(self, orden):
        historial = list(orden.historial.order_by("fecha", "id"))
        primero = historial[0]
        self.assertIsNone(primero.estado_anterior)
        self.assertEqual(primero.estado_nuevo, Estado.RECIBIDO)
        self.assertEqual(primero.usuario, orden.recibida_por)
        self.assertEqual(primero.fecha, orden.fecha_recepcion)
        for anterior, actual in itertools.pairwise(historial):
            self.assertEqual(actual.estado_anterior, anterior.estado_nuevo)
            self.assertLess(anterior.fecha, actual.fecha)
            transicion = (actual.estado_anterior, actual.estado_nuevo)
            self.assertIn(transicion, TRANSICIONES)
            self.assertEqual(rol_de(actual.usuario), TRANSICIONES[transicion])
            if TRANSICIONES[transicion] == Rol.CLIENTE:
                self.assertEqual(actual.usuario, orden.equipo.cliente.usuario)
            if transicion[0] in (Estado.DIAGNOSTICO, Estado.ARREGLANDO) or (
                transicion[0] == Estado.RECIBIDO
            ):
                self.assertEqual(actual.usuario, orden.tecnico)
        self.assertEqual(historial[-1].estado_nuevo, orden.estado)
        self.assertLessEqual(historial[-1].fecha, timezone.now())

        estados = [registro.estado_nuevo for registro in historial]
        tiene_cotizacion = Cotizacion.objects.filter(orden=orden).exists()
        self.assertEqual(tiene_cotizacion, Estado.REVISION in estados)
        if tiene_cotizacion:
            cotizacion = orden.cotizacion
            self.assertTrue(orden.diagnostico_tecnico)
            if orden.estado in (Estado.REVISION,):
                self.assertIsNone(cotizacion.aprobada)
            else:
                self.assertEqual(cotizacion.aprobada, Estado.ARREGLANDO in estados)
        if Estado.TERMINADO in estados:
            self.assertTrue(orden.notas_reparacion)
            if orden.folio in self.folios_con_ajuste:
                # Ajuste explicado en las notas (decisión A6 del paso 2).
                self.assertNotEqual(orden.costo_final, orden.cotizacion.total)
                self.assertIn("Se descontaron", orden.notas_reparacion)
            else:
                self.assertEqual(orden.costo_final, orden.cotizacion.total)
        if orden.estado in (Estado.DEVUELTO,):
            esperado = (
                orden.cotizacion.cargo_diagnostico if tiene_cotizacion else Decimal(0)
            )
            self.assertEqual(orden.costo_final, esperado)
        if orden.esta_cerrada:
            self.assertIsNotNone(orden.metodo_pago)
            self.assertEqual(orden.fecha_entrega, historial[-1].fecha)
        else:
            self.assertIsNone(orden.metodo_pago)
            self.assertIsNone(orden.fecha_entrega)


class FabricaDeOrdenesTests(RevisaCoherencia, TestCase):
    """Cada orden de la fábrica respeta la tabla 9.1."""

    VARIANTES = [(estado, False) for estado in Estado] + [
        (Estado.RECHAZADO, True),
        (Estado.DEVUELTO, True),
    ]

    def test_crea_ordenes_validas_en_cualquier_estado(self):
        for estado, sin_reparacion in self.VARIANTES:
            with self.subTest(estado=estado, sin_reparacion=sin_reparacion):
                orden = crear_orden(estado, sin_reparacion=sin_reparacion)
                orden.full_clean()
                self.assertEqual(orden.estado, estado)
                self.revisar_coherencia(orden)

    def test_sin_reparacion_deja_el_motivo_en_el_historial_y_no_cotiza(self):
        orden = crear_orden(Estado.DEVUELTO, sin_reparacion=True)
        rechazo = orden.historial.get(estado_nuevo=Estado.RECHAZADO)
        self.assertGreaterEqual(len(rechazo.comentario), 10)
        self.assertEqual(orden.costo_final, Decimal(0))

    def test_sin_reparacion_solo_aplica_a_rechazadas_o_devueltas(self):
        with self.assertRaises(ValueError):
            crear_orden(Estado.TERMINADO, sin_reparacion=True)

    def test_usa_las_personas_y_las_fechas_que_recibe(self):
        recepcionista = crear_recepcionista()
        fecha = timezone.now() - timedelta(days=10)
        orden = crear_orden(
            Estado.ENTREGADO,
            recibida_por=recepcionista,
            fecha_recepcion=fecha,
            intervalo=timedelta(hours=6),
        )
        self.assertEqual(orden.fecha_recepcion, fecha)
        self.assertEqual(orden.fecha_entrega, fecha + timedelta(hours=30))
        self.assertEqual(
            orden.historial.get(estado_nuevo=Estado.ENTREGADO).usuario, recepcionista
        )

    def test_un_cliente_que_respondio_una_cotizacion_tiene_cuenta(self):
        equipo = crear_equipo()
        self.assertIsNone(equipo.cliente.usuario)
        crear_orden(Estado.ARREGLANDO, equipo=equipo)
        equipo.cliente.refresh_from_db()
        self.assertEqual(rol_de(equipo.cliente.usuario), Rol.CLIENTE)

    def test_toma_los_precios_del_servicio(self):
        servicio = crear_servicio(
            precio_refaccion=Decimal(1200), precio_mano_obra=Decimal(300)
        )
        orden = crear_orden(Estado.REVISION, servicio=servicio)
        self.assertEqual(orden.cotizacion.servicio, servicio)
        self.assertEqual(orden.cotizacion.costo_refaccion, Decimal(1200))
        self.assertEqual(orden.cotizacion.costo_mano_obra, Decimal(300))

    def test_la_orden_de_garantia_no_cobra_diagnostico(self):
        original = crear_orden(Estado.ENTREGADO)
        garantia = crear_orden_de_garantia(original, Estado.TERMINADO)
        self.assertEqual(garantia.orden_original, original)
        self.assertEqual(garantia.equipo, original.equipo)
        self.assertEqual(garantia.cotizacion.cargo_diagnostico, Decimal(0))
        self.revisar_coherencia(garantia)

    def test_solo_una_orden_entregada_tiene_orden_de_garantia(self):
        with self.assertRaises(ValueError):
            crear_orden_de_garantia(crear_orden(Estado.DEVUELTO))

    def test_solo_se_califica_una_orden_cerrada(self):
        with self.assertRaises(ValueError):
            crear_calificacion(crear_orden(Estado.TERMINADO))
        calificacion = crear_calificacion(crear_orden(Estado.DEVUELTO), puntuacion=4)
        self.assertEqual(calificacion.puntuacion, 4)


class FabricaDeEvidenciasTests(TestCase):
    def setUp(self):
        self.carpeta = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.carpeta, ignore_errors=True)
        ajuste = override_settings(MEDIA_ROOT=self.carpeta)
        ajuste.enable()
        self.addCleanup(ajuste.disable)

    def test_guarda_la_foto_con_un_nombre_aleatorio(self):
        orden = crear_orden(Estado.ENTREGADO)
        primera = crear_evidencia(orden)
        segunda = crear_evidencia(orden, momento=MomentoEvidencia.ENTREGA)
        self.assertTrue(primera.imagen.name.startswith("evidencias/"))
        self.assertNotEqual(primera.imagen.name, segunda.imagen.name)
        self.assertNotIn(str(orden.folio), primera.imagen.name)
        self.assertEqual(segunda.fecha, orden.fecha_entrega)
        self.assertTrue(primera.imagen.storage.exists(primera.imagen.name))


class PanelDeOrdenesTests(TestCase):
    def setUp(self):
        self.client.force_login(
            Usuario.objects.create_superuser("jefe", "jefe@example.com", "x")
        )
        carpeta = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, carpeta, ignore_errors=True)
        ajuste = override_settings(MEDIA_ROOT=carpeta)
        ajuste.enable()
        self.addCleanup(ajuste.disable)
        self.orden = crear_orden(Estado.ENTREGADO)
        crear_calificacion(self.orden)
        crear_evidencia(self.orden)

    def test_todos_los_modelos_aparecen_con_busqueda_y_filtros(self):
        consultas = {
            "ordenservicio": {"q": str(self.orden.folio), "estado": "entregado"},
            "cotizacion": {"q": str(self.orden.folio), "aprobada__exact": "1"},
            "historialestado": {"q": str(self.orden.folio), "estado_nuevo": "recibido"},
            "evidenciafoto": {"q": str(self.orden.folio), "momento": "recepcion"},
            "calificacion": {"q": str(self.orden.folio), "puntuacion": "5"},
            "contadorfolio": {},
        }
        for modelo, consulta in consultas.items():
            with self.subTest(modelo=modelo):
                respuesta = self.client.get(
                    f"/django-admin/ordenes/{modelo}/", consulta
                )
                self.assertEqual(respuesta.status_code, 200)
                self.assertNotContains(respuesta, "0 resultados")

    def test_buscar_texto_en_el_folio_no_falla(self):
        respuesta = self.client.get(
            "/django-admin/ordenes/ordenservicio/", {"q": "pantalla"}
        )
        self.assertEqual(respuesta.status_code, 200)

    def test_la_orden_se_consulta_pero_su_estado_no_se_edita(self):
        ruta = f"/django-admin/ordenes/ordenservicio/{self.orden.pk}/change/"
        respuesta = self.client.get(ruta)
        self.assertEqual(respuesta.status_code, 200)
        self.assertNotContains(respuesta, 'name="estado"')
        self.assertNotContains(respuesta, 'name="_save"')
        edicion = self.client.post(ruta, {"estado": Estado.RECIBIDO})
        self.assertEqual(edicion.status_code, 403)
        self.orden.refresh_from_db()
        self.assertEqual(self.orden.estado, Estado.ENTREGADO)

    def test_lo_historico_no_se_agrega_ni_se_edita_ni_se_borra(self):
        objetos = {
            "ordenservicio": self.orden.pk,
            "cotizacion": self.orden.cotizacion.pk,
            "historialestado": self.orden.historial.first().pk,
            "evidenciafoto": self.orden.evidencias.first().pk,
            "calificacion": self.orden.calificacion.pk,
            "contadorfolio": ContadorFolio.objects.get().pk,
        }
        for modelo, pk in objetos.items():
            ruta = f"/django-admin/ordenes/{modelo}/"
            with self.subTest(modelo=modelo):
                self.assertEqual(self.client.get(f"{ruta}add/").status_code, 403)
                self.assertEqual(
                    self.client.post(f"{ruta}{pk}/change/").status_code, 403
                )
                borrado = self.client.post(f"{ruta}{pk}/delete/", {"post": "yes"})
                self.assertEqual(borrado.status_code, 403)
        self.assertEqual(self.orden.historial.count(), 6)

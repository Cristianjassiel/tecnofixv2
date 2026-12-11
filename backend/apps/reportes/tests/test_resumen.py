"""Resumen del dashboard (sección 11.1) con los datos de demostración.

Cada indicador se compara con el cálculo manual de ``calculo_manual``.
"""

import io
from datetime import date, datetime, timedelta

from django.core.management import call_command
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.cuentas.models import Usuario
from apps.ordenes.models import Estado, HistorialEstado, OrdenServicio, Prioridad
from apps.ordenes.tests.fabricas import crear_orden

from . import calculo_manual as manual

RUTA = "/api/dashboard/resumen/"

FILA_DEL_ADMINISTRADOR = [
    "ordenesAbiertas",
    "ingresos",
    "tiempoPromedio",
    "calificacionPromedio",
    "cotizacionesPendientes",
]
FILA_DE_RECEPCION = [
    "listasParaEntregar",
    "cotizacionesPendientes",
    "fechaVencida",
    "recibidasHoy",
    "cobradoHoy",
]
FILA_DEL_TECNICO = [
    "misAbiertas",
    "misUrgentes",
    "porDiagnosticar",
    "enReparacion",
    "terminadasEnPeriodo",
]
# Existencias del momento (variación siempre null) y hechos del periodo.
EXISTENCIAS_DEL_ADMINISTRADOR = ["ordenesAbiertas", "cotizacionesPendientes"]
EXISTENCIAS_DE_RECEPCION = [
    "listasParaEntregar",
    "cotizacionesPendientes",
    "fechaVencida",
]
EXISTENCIAS_DEL_TECNICO = [
    "misAbiertas",
    "misUrgentes",
    "porDiagnosticar",
    "enReparacion",
]
HECHOS_DEL_ADMINISTRADOR = ["ingresos", "tiempoPromedio", "calificacionPromedio"]
HECHOS_DE_RECEPCION = ["recibidasHoy", "cobradoHoy"]
HECHOS_DEL_TECNICO = ["terminadasEnPeriodo"]
UNIDADES = {
    "ingresos": "mxn",
    "cobradoHoy": "mxn",
    "tiempoPromedio": "dias",
    "calificacionPromedio": "estrellas",
}


class ConDatosDeDemostracion(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_demo", stdout=io.StringIO())
        cls.roberto = Usuario.objects.get(username="roberto")
        cls.ana = Usuario.objects.get(username="ana")
        cls.luis = Usuario.objects.get(username="luis")
        cls.jorge = Usuario.objects.get(username="jorge")
        cls.maria = Usuario.objects.get(username="maria")

    def pedir(self, usuario, periodo=None):
        self.client.force_authenticate(usuario)
        parametros = {"periodo": periodo} if periodo else {}
        return self.client.get(RUTA, parametros)

    def comparar(self, indicadores, esperado):
        self.assertEqual([indicador["id"] for indicador in indicadores], list(esperado))
        for indicador in indicadores:
            valor, cambio = esperado[indicador["id"]]
            with self.subTest(indicador=indicador["id"]):
                self.assertEqual(indicador["valor"], valor)
                self.assertEqual(indicador["variacion"], cambio)
                self.assertEqual(
                    indicador["unidad"], UNIDADES.get(indicador["id"], "ordenes")
                )
                self.assertTrue(indicador["etiqueta"])


class IndicadoresTests(ConDatosDeDemostracion):
    def test_administrador_en_cada_periodo_coincide_con_el_calculo_manual(self):
        hoy = timezone.localdate()
        for periodo in ("7d", "30d", "mes", "anio"):
            with self.subTest(periodo=periodo):
                respuesta = self.pedir(self.roberto, periodo)
                self.assertEqual(respuesta.status_code, 200)
                self.comparar(
                    respuesta.json()["indicadores"],
                    manual.indicadores_del_administrador(periodo, hoy),
                )

    def esperado_de(self, usuario, periodo, hoy):
        if usuario == self.roberto:
            return manual.indicadores_del_administrador(periodo, hoy)
        if usuario == self.ana:
            return manual.indicadores_de_recepcion(hoy)
        return manual.indicadores_del_tecnico(usuario, periodo, hoy)

    def test_existencias_del_momento_no_tienen_variacion_en_ningun_periodo(self):
        hoy = timezone.localdate()
        casos = (
            (self.roberto, EXISTENCIAS_DEL_ADMINISTRADOR),
            (self.ana, EXISTENCIAS_DE_RECEPCION),
            (self.luis, EXISTENCIAS_DEL_TECNICO),
            (self.jorge, EXISTENCIAS_DEL_TECNICO),
        )
        for usuario, claves in casos:
            for periodo in ("7d", "30d", "mes", "anio"):
                esperado = self.esperado_de(usuario, periodo, hoy)
                indicadores = {
                    indicador["id"]: indicador
                    for indicador in self.pedir(usuario, periodo).json()["indicadores"]
                }
                for clave in claves:
                    with self.subTest(
                        usuario=usuario.username, periodo=periodo, indicador=clave
                    ):
                        self.assertIn(clave, indicadores)
                        self.assertIsNone(indicadores[clave]["variacion"])
                        self.assertEqual(
                            indicadores[clave]["valor"], esperado[clave][0]
                        )

    def test_hechos_del_periodo_conservan_su_variacion(self):
        hoy = timezone.localdate()
        casos = (
            (self.roberto, HECHOS_DEL_ADMINISTRADOR),
            (self.ana, HECHOS_DE_RECEPCION),
            (self.luis, HECHOS_DEL_TECNICO),
            (self.jorge, HECHOS_DEL_TECNICO),
        )
        alguna_con_valor = set()
        for usuario, claves in casos:
            for periodo in ("7d", "30d", "mes", "anio"):
                esperado = self.esperado_de(usuario, periodo, hoy)
                indicadores = {
                    indicador["id"]: indicador
                    for indicador in self.pedir(usuario, periodo).json()["indicadores"]
                }
                for clave in claves:
                    with self.subTest(
                        usuario=usuario.username, periodo=periodo, indicador=clave
                    ):
                        self.assertEqual(
                            indicadores[clave]["variacion"], esperado[clave][1]
                        )
                        if indicadores[clave]["variacion"] is not None:
                            alguna_con_valor.add(clave)
        # Los datos de demostración dan variación real en los de periodo largo.
        self.assertLessEqual(
            {"ingresos", "tiempoPromedio", "terminadasEnPeriodo"}, alguna_con_valor
        )

    def test_existencias_con_datos_no_triviales(self):
        """Los valores sin variación no pasan la prueba solo por ser cero."""
        valores = {}
        for usuario in (self.roberto, self.ana, self.luis):
            for indicador in self.pedir(usuario, "mes").json()["indicadores"]:
                valores[indicador["id"]] = indicador["valor"]
        for clave in ("ordenesAbiertas", "cotizacionesPendientes", "misAbiertas"):
            with self.subTest(indicador=clave):
                self.assertGreater(valores[clave], 0)

    def test_sin_periodo_se_usa_el_mes(self):
        sin_periodo = self.pedir(self.roberto).json()
        con_mes = self.pedir(self.roberto, "mes").json()
        self.assertEqual(sin_periodo["indicadores"], con_mes["indicadores"])
        self.assertEqual(sin_periodo["series"], con_mes["series"])

    def test_los_datos_de_demostracion_dan_valores_no_triviales(self):
        """Comprueba que la comparación manual no pasa solo porque todo es cero."""
        valores = {
            indicador["id"]: indicador["valor"]
            for indicador in self.pedir(self.roberto, "anio").json()["indicadores"]
        }
        self.assertGreater(valores["ordenesAbiertas"], 0)
        self.assertGreater(valores["ingresos"], 0)
        self.assertIsNotNone(valores["tiempoPromedio"])
        self.assertIsNotNone(valores["calificacionPromedio"])
        self.assertGreater(valores["cotizacionesPendientes"], 0)

    def test_recepcion_coincide_con_el_calculo_manual_y_no_depende_del_periodo(self):
        esperado = manual.indicadores_de_recepcion(timezone.localdate())
        for periodo in ("7d", "anio"):
            with self.subTest(periodo=periodo):
                respuesta = self.pedir(self.ana, periodo)
                self.assertEqual(respuesta.status_code, 200)
                self.comparar(respuesta.json()["indicadores"], esperado)

    def test_tecnicos_coinciden_con_el_calculo_manual(self):
        hoy = timezone.localdate()
        for tecnico in (self.luis, self.jorge):
            for periodo in ("30d", "mes", "anio"):
                with self.subTest(tecnico=tecnico.username, periodo=periodo):
                    respuesta = self.pedir(tecnico, periodo)
                    self.assertEqual(respuesta.status_code, 200)
                    self.comparar(
                        respuesta.json()["indicadores"],
                        manual.indicadores_del_tecnico(tecnico, periodo, hoy),
                    )

    def test_ingresos_suman_entregadas_y_devueltas_y_el_tiempo_solo_entregadas(self):
        hoy = timezone.localdate()
        desde = hoy.replace(month=1, day=1)
        entregada = crear_orden(
            Estado.ENTREGADO,
            tecnico=self.luis,
            costo_final=1000,
            intervalo=timedelta(hours=1),
        )
        devuelta = crear_orden(
            Estado.DEVUELTO, tecnico=self.luis, intervalo=timedelta(days=20)
        )
        self.assertTrue(manual.dentro(entregada.fecha_entrega, desde, hoy))
        self.assertTrue(manual.dentro(devuelta.fecha_entrega, desde, hoy))
        indicadores = {
            indicador["id"]: indicador
            for indicador in self.pedir(self.roberto, "anio").json()["indicadores"]
        }
        esperado = manual.indicadores_del_administrador("anio", hoy)
        self.assertEqual(indicadores["ingresos"]["valor"], esperado["ingresos"][0])
        self.assertEqual(
            indicadores["tiempoPromedio"]["valor"], esperado["tiempoPromedio"][0]
        )
        # La devuelta (60 días de recepción a entrega) no mueve el promedio.
        sin_devuelta = [
            (orden.fecha_entrega - orden.fecha_recepcion).total_seconds() / 86400
            for orden in OrdenServicio.objects.filter(estado=Estado.ENTREGADO)
            if manual.dentro(orden.fecha_entrega, desde, hoy)
        ]
        self.assertEqual(
            indicadores["tiempoPromedio"]["valor"],
            round(sum(sin_devuelta) / len(sin_devuelta), 1),
        )


class FilaPorRolTests(ConDatosDeDemostracion):
    def test_cada_rol_recibe_exactamente_su_fila(self):
        casos = (
            (
                self.roberto,
                FILA_DEL_ADMINISTRADOR,
                {"ordenesPorDia", "ingresosPorDia", "ordenesPorEstado"},
            ),
            (self.ana, FILA_DE_RECEPCION, {"ordenesPorEstado"}),
            (self.luis, FILA_DEL_TECNICO, {"ordenesPorEstado"}),
        )
        for usuario, fila, series in casos:
            with self.subTest(usuario=usuario.username):
                cuerpo = self.pedir(usuario).json()
                self.assertEqual(
                    set(cuerpo),
                    {"indicadores", "series", "actividadReciente", "actualizadoEn"},
                )
                self.assertEqual([i["id"] for i in cuerpo["indicadores"]], fila)
                self.assertEqual(set(cuerpo["series"]), series)
                self.assertLessEqual(len(cuerpo["actividadReciente"]), 10)

    def test_cliente_no_tiene_dashboard(self):
        respuesta = self.pedir(self.maria)
        self.assertEqual(respuesta.status_code, 403)
        self.assertEqual(respuesta.json()["codigo"], "SIN_PERMISO")

    def test_sin_sesion_responde_401(self):
        respuesta = self.client.get(RUTA)
        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(respuesta.json()["codigo"], "SESION_EXPIRADA")

    def test_periodo_invalido_responde_400(self):
        respuesta = self.pedir(self.roberto, "semana")
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(respuesta.json()["codigo"], "VALIDACION")
        self.assertIn("periodo", respuesta.json()["errores"])

    def test_actualizado_en_va_con_zona_de_mexico(self):
        cuerpo = self.pedir(self.ana).json()
        self.assertRegex(cuerpo["actualizadoEn"], r"[+-]\d\d:\d\d$")


class TecnicoSoloVeLoSuyoTests(ConDatosDeDemostracion):
    def test_un_tecnico_nunca_ve_datos_de_ordenes_ajenas(self):
        antes = self.pedir(self.luis, "anio").json()
        # Una orden de jorge, urgente, recibida y cambiada hoy.
        ajena = crear_orden(
            Estado.ARREGLANDO, tecnico=self.jorge, prioridad=Prioridad.URGENTE
        )
        despues = self.pedir(self.luis, "anio").json()
        self.assertEqual(antes["indicadores"], despues["indicadores"])
        self.assertEqual(antes["series"], despues["series"])
        self.assertEqual(antes["actividadReciente"], despues["actividadReciente"])

        folios_de_luis = set(
            OrdenServicio.objects.filter(tecnico=self.luis).values_list(
                "folio", flat=True
            )
        )
        folios_vistos = {cambio["folio"] for cambio in despues["actividadReciente"]}
        self.assertTrue(folios_vistos)
        self.assertLessEqual(folios_vistos, folios_de_luis)
        self.assertNotIn(ajena.folio, folios_vistos)

        # El administrador sí la ve.
        actividad = self.pedir(self.roberto).json()["actividadReciente"]
        self.assertIn(ajena.folio, {cambio["folio"] for cambio in actividad})


class SeriesTests(ConDatosDeDemostracion):
    def test_series_del_administrador_coinciden_con_el_calculo_manual(self):
        hoy = timezone.localdate()
        desde, hasta = manual.periodo("30d", hoy)
        series = self.pedir(self.roberto, "30d").json()["series"]
        lista = manual.ordenes()

        recibidas = manual.ordenes_por_dia(lista, desde, hasta)
        self.assertEqual(len(series["ordenesPorDia"]), 30)
        self.assertEqual(series["ordenesPorDia"][0]["fecha"], desde.isoformat())
        self.assertEqual(series["ordenesPorDia"][-1]["fecha"], hoy.isoformat())
        for punto in series["ordenesPorDia"]:
            fecha = date.fromisoformat(punto["fecha"])
            self.assertEqual(punto["valor"], recibidas.get(fecha, 0))

        ingresos = manual.ingresos_por_dia(lista, desde, hasta)
        self.assertEqual(len(series["ingresosPorDia"]), 30)
        for punto in series["ingresosPorDia"]:
            fecha = date.fromisoformat(punto["fecha"])
            del_dia = ingresos.get(fecha, {"reparaciones": 0.0, "diagnosticos": 0.0})
            self.assertEqual(
                punto["valor"],
                round(del_dia["reparaciones"] + del_dia["diagnosticos"], 2),
            )
        self.assertGreater(sum(p["valor"] for p in series["ingresosPorDia"]), 0)

        self.comparar_por_estado(series["ordenesPorEstado"], lista, desde, hasta)

    def test_ordenes_por_estado_del_tecnico_solo_cuenta_las_suyas(self):
        hoy = timezone.localdate()
        desde, hasta = manual.periodo("anio", hoy)
        series = self.pedir(self.jorge, "anio").json()["series"]
        self.comparar_por_estado(
            series["ordenesPorEstado"], manual.ordenes(self.jorge), desde, hasta
        )

    def comparar_por_estado(self, serie, lista, desde, hasta):
        esperado = manual.ordenes_por_estado(lista, desde, hasta)
        self.assertEqual({punto["estado"]: punto["valor"] for punto in serie}, esperado)
        self.assertEqual(len(serie), len(Estado))
        valores = [punto["valor"] for punto in serie]
        self.assertEqual(valores, sorted(valores, reverse=True))
        for punto in serie:
            self.assertEqual(punto["etiqueta"], Estado(punto["estado"]).label)

    def test_actividad_reciente_son_los_ultimos_10_cambios(self):
        esperado = list(
            HistorialEstado.objects.select_related("orden", "usuario").order_by(
                "-fecha", "-id"
            )[:10]
        )
        actividad = self.pedir(self.ana).json()["actividadReciente"]
        self.assertEqual(len(actividad), 10)
        for cambio, registro in zip(actividad, esperado, strict=True):
            self.assertEqual(cambio["folio"], registro.orden.folio)
            self.assertEqual(cambio["estadoNuevo"], registro.estado_nuevo)
            self.assertEqual(cambio["usuario"], manual.nombre(registro.usuario))
            self.assertEqual(datetime.fromisoformat(cambio["fecha"]), registro.fecha)

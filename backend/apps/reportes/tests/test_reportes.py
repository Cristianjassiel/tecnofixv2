"""Los cuatro reportes de la sección 11.2 en JSON, con los datos de demostración."""

import io
from collections import Counter, defaultdict
from datetime import date, timedelta

from django.core.management import call_command
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.cuentas.models import Usuario
from apps.cuentas.tests.fabricas import crear_tecnico
from apps.ordenes.models import Estado, HistorialEstado, MetodoPago

from . import calculo_manual as manual

RUTAS = {
    "ordenes-por-tecnico": "/api/reportes/ordenes-por-tecnico/",
    "tiempo-promedio": "/api/reportes/tiempo-promedio/",
    "ingresos": "/api/reportes/ingresos/",
    "fallas-frecuentes": "/api/reportes/fallas-frecuentes/",
}


class ReportesConDemostracion(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_demo", stdout=io.StringIO())
        cls.roberto = Usuario.objects.get(username="roberto")
        cls.hoy = timezone.localdate()
        # Un rango que cubre los 90 días de los datos de demostración.
        cls.desde = cls.hoy - timedelta(days=100)

    def setUp(self):
        self.client.force_authenticate(self.roberto)

    def pedir(self, reporte, **parametros):
        parametros.setdefault("desde", self.desde.isoformat())
        parametros.setdefault("hasta", self.hoy.isoformat())
        return self.client.get(RUTAS[reporte], parametros)


class OrdenesPorTecnicoTests(ReportesConDemostracion):
    def test_coincide_con_el_calculo_manual(self):
        respuesta = self.pedir("ordenes-por-tecnico")
        self.assertEqual(respuesta.status_code, 200)
        cuerpo = respuesta.json()
        self.assertEqual(cuerpo["desde"], self.desde.isoformat())
        self.assertEqual(cuerpo["hasta"], self.hoy.isoformat())

        esperado = {}
        for tecnico in Usuario.objects.filter(username__in=("luis", "jorge")):
            lista = manual.ordenes(tecnico)
            recibidas = [
                orden
                for orden in lista
                if manual.dentro(orden.fecha_recepcion, self.desde, self.hoy)
            ]
            esperado[tecnico.pk] = {
                "tecnico": {"id": tecnico.pk, "nombre": manual.nombre(tecnico)},
                "recibidas": len(recibidas),
                "terminadas": manual.terminadas(tecnico, self.desde, self.hoy),
                "entregadas": sum(
                    1
                    for orden in lista
                    if orden.estado == Estado.ENTREGADO
                    and manual.dentro(orden.fecha_entrega, self.desde, self.hoy)
                ),
                "abiertas": sum(
                    1 for orden in recibidas if orden.estado not in manual.CERRADOS
                ),
            }
        self.assertEqual(
            {fila["tecnico"]["id"]: fila for fila in cuerpo["filas"]}, esperado
        )
        self.assertGreater(sum(fila["terminadas"] for fila in cuerpo["filas"]), 0)

    def test_tecnicos_activos_sin_movimiento_salen_en_ceros(self):
        nuevo = crear_tecnico(first_name="Pedro", last_name="Sin Órdenes")
        filas = self.pedir("ordenes-por-tecnico").json()["filas"]
        fila = next(fila for fila in filas if fila["tecnico"]["id"] == nuevo.pk)
        self.assertEqual(
            fila,
            {
                "tecnico": {"id": nuevo.pk, "nombre": "Pedro Sin Órdenes"},
                "recibidas": 0,
                "terminadas": 0,
                "entregadas": 0,
                "abiertas": 0,
            },
        )
        nombres = [fila["tecnico"]["nombre"].lower() for fila in filas]
        self.assertEqual(nombres, sorted(nombres))


class TiempoPromedioTests(ReportesConDemostracion):
    def test_coincide_con_el_calculo_manual(self):
        cuerpo = self.pedir("tiempo-promedio").json()
        entregadas = [
            orden
            for orden in manual.ordenes()
            if orden.estado == Estado.ENTREGADO
            and manual.dentro(orden.fecha_entrega, self.desde, self.hoy)
        ]
        self.assertTrue(entregadas)

        def promedio(grupo):
            dias = [
                (orden.fecha_entrega - orden.fecha_recepcion).total_seconds() / 86400
                for orden in grupo
            ]
            return round(sum(dias) / len(dias), 1)

        por_tipo = defaultdict(list)
        por_tecnico = defaultdict(list)
        for orden in entregadas:
            por_tipo[orden.equipo.tipo].append(orden)
            por_tecnico[orden.tecnico].append(orden)

        self.assertEqual(
            cuerpo["porTipoEquipo"],
            [
                {
                    "tipoEquipo": tipo,
                    "diasPromedio": promedio(grupo),
                    "ordenes": len(grupo),
                }
                for tipo, grupo in sorted(por_tipo.items())
            ],
        )
        self.assertEqual(
            {fila["tecnico"]["id"]: fila for fila in cuerpo["porTecnico"]},
            {
                tecnico.pk: {
                    "tecnico": {"id": tecnico.pk, "nombre": manual.nombre(tecnico)},
                    "diasPromedio": promedio(grupo),
                    "ordenes": len(grupo),
                }
                for tecnico, grupo in por_tecnico.items()
            },
        )

    def test_sin_entregas_las_listas_salen_vacias(self):
        un_dia = self.hoy - timedelta(days=200)
        cuerpo = self.pedir(
            "tiempo-promedio", desde=un_dia.isoformat(), hasta=un_dia.isoformat()
        ).json()
        self.assertEqual(cuerpo["porTipoEquipo"], [])
        self.assertEqual(cuerpo["porTecnico"], [])


class IngresosTests(ReportesConDemostracion):
    def test_coincide_con_el_calculo_manual(self):
        cuerpo = self.pedir("ingresos").json()
        lista = manual.ordenes()
        cobradas = [
            orden
            for orden in lista
            if orden.estado in manual.CERRADOS
            and manual.dentro(orden.fecha_entrega, self.desde, self.hoy)
        ]
        reparaciones = sum(
            float(orden.costo_final)
            for orden in cobradas
            if orden.estado == Estado.ENTREGADO
        )
        diagnosticos = sum(
            float(orden.costo_final)
            for orden in cobradas
            if orden.estado == Estado.DEVUELTO
        )
        self.assertGreater(reparaciones, 0)
        self.assertGreater(diagnosticos, 0)
        self.assertEqual(cuerpo["reparaciones"], round(reparaciones, 2))
        self.assertEqual(cuerpo["diagnosticos"], round(diagnosticos, 2))
        self.assertEqual(cuerpo["total"], round(reparaciones + diagnosticos, 2))

        por_metodo = Counter()
        for orden in cobradas:
            por_metodo[orden.metodo_pago] += float(orden.costo_final)
        self.assertEqual(
            cuerpo["porMetodoPago"],
            [
                {
                    "metodoPago": metodo.value,
                    "valor": round(por_metodo.get(metodo.value, 0.0), 2),
                }
                for metodo in MetodoPago
            ],
        )

        por_dia = manual.ingresos_por_dia(lista, self.desde, self.hoy)
        self.assertEqual(len(cuerpo["porDia"]), (self.hoy - self.desde).days + 1)
        for fila in cuerpo["porDia"]:
            esperado = por_dia.get(
                date.fromisoformat(fila["fecha"]),
                {"reparaciones": 0.0, "diagnosticos": 0.0},
            )
            self.assertEqual(fila["reparaciones"], round(esperado["reparaciones"], 2))
            self.assertEqual(fila["diagnosticos"], round(esperado["diagnosticos"], 2))
            self.assertEqual(
                fila["total"],
                round(esperado["reparaciones"] + esperado["diagnosticos"], 2),
            )


class FallasFrecuentesTests(ReportesConDemostracion):
    def test_coincide_con_el_calculo_manual(self):
        cuerpo = self.pedir("fallas-frecuentes").json()
        conteo = Counter(
            (orden.categoria_falla, orden.equipo.tipo)
            for orden in manual.ordenes()
            if manual.dentro(orden.fecha_recepcion, self.desde, self.hoy)
        )
        self.assertEqual(
            {
                (fila["categoriaFalla"], fila["tipoEquipo"]): fila["total"]
                for fila in cuerpo["filas"]
            },
            dict(conteo),
        )
        totales = [fila["total"] for fila in cuerpo["filas"]]
        self.assertEqual(totales, sorted(totales, reverse=True))


class RangoTests(ReportesConDemostracion):
    def test_sin_fechas_el_rango_es_el_mes_actual(self):
        for reporte, ruta in RUTAS.items():
            with self.subTest(reporte=reporte):
                cuerpo = self.client.get(ruta).json()
                self.assertEqual(cuerpo["desde"], self.hoy.replace(day=1).isoformat())
                self.assertEqual(cuerpo["hasta"], self.hoy.isoformat())

    def test_rango_invertido_responde_400(self):
        for reporte in RUTAS:
            with self.subTest(reporte=reporte):
                respuesta = self.pedir(
                    reporte,
                    desde=self.hoy.isoformat(),
                    hasta=(self.hoy - timedelta(days=1)).isoformat(),
                )
                self.assertEqual(respuesta.status_code, 400)
                self.assertEqual(respuesta.json()["codigo"], "VALIDACION")
                self.assertIn("hasta", respuesta.json()["errores"])

    def test_mas_de_366_dias_responde_400_y_366_se_aceptan(self):
        hasta = self.hoy
        for reporte in RUTAS:
            with self.subTest(reporte=reporte):
                respuesta = self.pedir(
                    reporte,
                    desde=(hasta - timedelta(days=366)).isoformat(),
                    hasta=hasta.isoformat(),
                )
                self.assertEqual(respuesta.status_code, 400)
                self.assertIn("hasta", respuesta.json()["errores"])
                respuesta = self.pedir(
                    reporte,
                    desde=(hasta - timedelta(days=365)).isoformat(),
                    hasta=hasta.isoformat(),
                )
                self.assertEqual(respuesta.status_code, 200)

    def test_fecha_o_formato_invalidos_responden_400(self):
        respuesta = self.pedir("ingresos", desde="ayer")
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("desde", respuesta.json()["errores"])
        respuesta = self.pedir("ingresos", formato="csv")
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("formato", respuesta.json()["errores"])

    def test_la_ultima_fecha_posible_responde_400_en_su_campo(self):
        """QA-06: 9999-12-31 no se puede usar (el rango termina al día siguiente)."""
        for reporte in RUTAS:
            for formato in ("json", "xlsx", "pdf"):
                with self.subTest(reporte=reporte, formato=formato):
                    respuesta = self.pedir(
                        reporte,
                        desde="9999-12-31",
                        hasta="9999-12-31",
                        formato=formato,
                    )
                    self.assertEqual(respuesta.status_code, 400)
                    cuerpo = respuesta.json()
                    self.assertEqual(cuerpo["codigo"], "VALIDACION")
                    self.assertEqual(
                        cuerpo["errores"],
                        {
                            "desde": "Escribe una fecha anterior al 31/12/9999.",
                            "hasta": "Escribe una fecha anterior al 31/12/9999.",
                        },
                    )
                respuesta = self.pedir(reporte, hasta="9999-12-31")
                self.assertEqual(list(respuesta.json()["errores"]), ["hasta"])

    def test_fechas_extremas_que_si_caben_responden_200(self):
        casos = (
            ("9999-12-30", "9999-12-30"),
            ("9999-01-01", "9999-12-30"),
            ("0001-01-01", "0001-01-01"),
            ("0001-01-01", "0001-12-31"),
        )
        for reporte in RUTAS:
            for desde, hasta in casos:
                with self.subTest(reporte=reporte, desde=desde, hasta=hasta):
                    respuesta = self.pedir(reporte, desde=desde, hasta=hasta)
                    self.assertEqual(respuesta.status_code, 200)
                    self.assertEqual(respuesta.json()["hasta"], hasta)
        respuesta = self.pedir(
            "ingresos", desde="9999-12-30", hasta="9999-12-30", formato="pdf"
        )
        self.assertEqual(respuesta.status_code, 200)

    def test_solo_el_administrador_ve_los_reportes(self):
        for usuario in ("ana", "luis", "maria"):
            self.client.force_authenticate(Usuario.objects.get(username=usuario))
            for reporte in RUTAS:
                with self.subTest(usuario=usuario, reporte=reporte):
                    respuesta = self.pedir(reporte)
                    self.assertEqual(respuesta.status_code, 403)
                    self.assertEqual(respuesta.json()["codigo"], "SIN_PERMISO")

    def test_sin_sesion_responde_401(self):
        self.client.force_authenticate(None)
        respuesta = self.pedir("ingresos")
        self.assertEqual(respuesta.status_code, 401)


class TerminadasSeCuentanPorLaBitacoraTests(ReportesConDemostracion):
    def test_terminadas_del_rango_salen_de_la_bitacora_de_estados(self):
        total = HistorialEstado.objects.filter(
            estado_nuevo=Estado.TERMINADO,
            fecha__date__gte=self.desde,
        ).count()
        filas = self.pedir("ordenes-por-tecnico").json()["filas"]
        self.assertEqual(sum(fila["terminadas"] for fila in filas), total)

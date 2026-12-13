"""Decisiones del documento técnico 1.4.3 que el contrato y la configuración deben reflejar."""

from django.conf import settings
from django.test import SimpleTestCase
from drf_spectacular.generators import SchemaGenerator


class ContratoTests(SimpleTestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.esquema = SchemaGenerator().get_schema(request=None, public=True)

    def operacion(self, ruta, metodo="get"):
        return self.esquema["paths"][ruta][metodo]

    def test_accesorios_pide_catalogo_ver(self):
        self.assertEqual(
            self.operacion("/api/accesorios/")["x-permiso"], "catalogo:ver"
        )

    def test_periodo_del_dashboard_es_mes_por_defecto(self):
        parametros = self.operacion("/api/dashboard/resumen/")["parameters"]
        periodo = next(
            parametro for parametro in parametros if parametro["name"] == "periodo"
        )
        self.assertEqual(periodo["schema"]["default"], "mes")

    def test_ingresos_por_dia_separa_reparaciones_y_diagnosticos(self):
        componente = self.esquema["components"]["schemas"]["IngresoPorDia"]
        self.assertEqual(
            set(componente["properties"]),
            {"fecha", "reparaciones", "diagnosticos", "total"},
        )
        reporte = self.esquema["components"]["schemas"]["ReporteIngresos"]["properties"]
        for campo in (
            "total",
            "reparaciones",
            "diagnosticos",
            "porDia",
            "porMetodoPago",
        ):
            self.assertIn(campo, reporte)

    def test_todo_listado_paginado_declara_el_404(self):
        listados = [
            operacion
            for metodos in self.esquema["paths"].values()
            for operacion in metodos.values()
            if any(p["name"] == "pagina" for p in operacion.get("parameters", ()))
        ]
        self.assertTrue(listados)
        for operacion in listados:
            with self.subTest(operacion=operacion["operationId"]):
                respuesta = operacion["responses"]["404"]
                self.assertEqual(
                    respuesta["content"]["application/json"]["schema"],
                    {"$ref": "#/components/schemas/Error"},
                )

    def test_remitente_del_correo(self):
        self.assertTrue(settings.DEFAULT_FROM_EMAIL)

"""El número de consultas por petición está acotado y no crece con las órdenes.

Cuenta lo que hace la vista con el usuario ya autenticado
(``force_authenticate``): el rol que revisa ``TienePermiso`` y
``ordenes_visibles`` (una consulta cada vez) más las agregaciones.
"""

from datetime import timedelta

from rest_framework.test import APITestCase

from apps.cuentas.tests.fabricas import (
    crear_administrador,
    crear_recepcionista,
    crear_tecnico,
)
from apps.ordenes.models import Estado, Prioridad
from apps.ordenes.tests.fabricas import crear_calificacion, crear_orden

# Consultas esperadas por petición.
RESUMEN = {"administrador": 9, "recepcionista": 6, "tecnico": 7}
REPORTES = {
    "ordenes-por-tecnico": 4,
    "tiempo-promedio": 4,
    "ingresos": 4,
    "fallas-frecuentes": 3,
}
EXPORTAR = 1  # el evento de auditoría


class ConsultasAcotadasTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.usuarios = {
            "administrador": crear_administrador(),
            "recepcionista": crear_recepcionista(),
            "tecnico": crear_tecnico(),
        }

    def agregar_ordenes(self, cuantas):
        tecnico = self.usuarios["tecnico"]
        otro = crear_tecnico()
        estados = list(Estado)
        for numero in range(cuantas):
            estado = estados[numero % len(estados)]
            orden = crear_orden(
                estado,
                tecnico=tecnico if numero % 2 else otro,
                prioridad=Prioridad.URGENTE if numero % 3 == 0 else Prioridad.NORMAL,
                fecha_recepcion=None,
                intervalo=timedelta(hours=1 + numero % 5),
            )
            if orden.esta_cerrada:
                crear_calificacion(orden, puntuacion=1 + numero % 5)

    def medir_todo(self):
        for rol, consultas in RESUMEN.items():
            self.client.force_authenticate(self.usuarios[rol])
            with self.subTest(rol=rol), self.assertNumQueries(consultas):
                self.assertEqual(
                    self.client.get("/api/dashboard/resumen/").status_code, 200
                )
        self.client.force_authenticate(self.usuarios["administrador"])
        for reporte, consultas in REPORTES.items():
            ruta = f"/api/reportes/{reporte}/"
            with self.subTest(reporte=reporte), self.assertNumQueries(consultas):
                self.assertEqual(self.client.get(ruta).status_code, 200)
            for formato in ("xlsx", "pdf"):
                with (
                    self.subTest(reporte=reporte, formato=formato),
                    self.assertNumQueries(consultas + EXPORTAR),
                ):
                    respuesta = self.client.get(ruta, {"formato": formato})
                    self.assertEqual(respuesta.status_code, 200)

    def test_las_consultas_no_crecen_con_la_cantidad_de_ordenes(self):
        self.agregar_ordenes(4)
        self.medir_todo()
        self.agregar_ordenes(40)
        self.medir_todo()

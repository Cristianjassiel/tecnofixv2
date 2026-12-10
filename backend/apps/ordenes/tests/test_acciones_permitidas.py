"""``accionesPermitidas`` coincide con lo que la API realmente deja hacer
(sección 5.5 y ficha 15.4), por estado y por rol."""

from datetime import timedelta

from django.utils import timezone

from apps.ordenes.flujo import ORDEN_DE_ACCIONES, acciones_permitidas
from apps.ordenes.models import Estado
from apps.ordenes.tests.fabricas import crear_calificacion
from apps.ordenes.tests.utilidades import PruebaDeOrdenes

ROLES = ("usuario_cliente", "recepcionista", "tecnico", "administrador")

# Lo que la tabla 9.1 y la matriz 7.2 dicen que cada rol puede hacer en cada
# estado, sobre una orden suya (cliente dueño, técnico asignado).
ESPERADO = {
    Estado.RECIBIDO: {
        "usuario_cliente": [],
        "recepcionista": ["editar", "subirEvidencia"],
        "tecnico": ["iniciarDiagnostico", "subirEvidencia"],
        "administrador": ["editar", "iniciarDiagnostico", "subirEvidencia"],
    },
    Estado.DIAGNOSTICO: {
        "usuario_cliente": [],
        "recepcionista": ["editar", "subirEvidencia"],
        "tecnico": ["cotizar", "marcarSinReparacion", "subirEvidencia"],
        "administrador": ["editar", "subirEvidencia"],
    },
    Estado.REVISION: {
        "usuario_cliente": ["aprobar", "rechazar"],
        "recepcionista": ["editar", "subirEvidencia"],
        "tecnico": ["subirEvidencia"],
        "administrador": ["editar", "subirEvidencia"],
    },
    Estado.ARREGLANDO: {
        "usuario_cliente": [],
        "recepcionista": ["editar", "subirEvidencia"],
        "tecnico": ["terminar", "subirEvidencia"],
        "administrador": ["editar", "subirEvidencia"],
    },
    Estado.TERMINADO: {
        "usuario_cliente": [],
        "recepcionista": ["editar", "entregar", "subirEvidencia"],
        "tecnico": ["subirEvidencia"],
        "administrador": ["editar", "entregar", "subirEvidencia"],
    },
    Estado.ENTREGADO: {
        "usuario_cliente": ["calificar"],
        "recepcionista": ["registrarGarantia", "subirEvidencia"],
        "tecnico": ["subirEvidencia"],
        "administrador": ["registrarGarantia", "subirEvidencia"],
    },
    Estado.RECHAZADO: {
        "usuario_cliente": [],
        "recepcionista": ["editar", "devolver", "subirEvidencia"],
        "tecnico": ["subirEvidencia"],
        "administrador": ["editar", "devolver", "subirEvidencia"],
    },
    Estado.DEVUELTO: {
        "usuario_cliente": ["calificar"],
        "recepcionista": ["subirEvidencia"],
        "tecnico": ["subirEvidencia"],
        "administrador": ["subirEvidencia"],
    },
}


class PruebaDeAccionesPermitidas(PruebaDeOrdenes):
    def test_lista_por_estado_y_por_rol(self):
        for estado, por_rol in ESPERADO.items():
            orden = self.orden(estado)
            for rol in ROLES:
                with self.subTest(estado=estado, rol=rol):
                    respuesta = self.como(getattr(self, rol)).get(
                        f"/api/ordenes/{orden.folio}/"
                    )
                    self.assertEqual(respuesta.status_code, 200)
                    self.assertEqual(
                        respuesta.json()["accionesPermitidas"], por_rol[rol]
                    )

    def test_coincide_con_lo_que_la_api_deja_hacer(self):
        """Cada acción de cada estado y rol: si está en la lista, la API
        responde 200 o 201; si no está, responde 403, 404 o 409."""
        for estado in ESPERADO:
            for rol in ROLES:
                usuario = getattr(self, rol)
                for accion in ORDEN_DE_ACCIONES:
                    with self.subTest(estado=estado, rol=rol, accion=accion):
                        orden = self.orden(estado)
                        permitidas = self.como(usuario).get(
                            f"/api/ordenes/{orden.folio}/"
                        )
                        permitidas = permitidas.json()["accionesPermitidas"]
                        respuesta = self.accion(usuario, accion, orden.folio)
                        if accion in permitidas:
                            self.assertIn(respuesta.status_code, (200, 201))
                        else:
                            self.assertIn(respuesta.status_code, (403, 404, 409))

    def test_respuesta_de_cada_transicion_trae_las_acciones_nuevas(self):
        orden = self.orden(Estado.TERMINADO)
        respuesta = self.accion(self.recepcionista, "entregar", orden.folio)
        self.assertEqual(
            respuesta.json()["accionesPermitidas"],
            ["registrarGarantia", "subirEvidencia"],
        )

    def test_orden_calificada_ya_no_ofrece_calificar(self):
        orden = self.orden(Estado.ENTREGADO)
        crear_calificacion(orden)
        orden.refresh_from_db()
        self.assertNotIn("calificar", acciones_permitidas(orden, self.usuario_cliente))

    def test_garantia_vencida_no_ofrece_registrar_garantia(self):
        orden = self.orden(
            Estado.ENTREGADO, fecha_recepcion=timezone.now() - timedelta(days=50)
        )
        self.assertFalse(orden.en_garantia)
        self.assertEqual(
            acciones_permitidas(orden, self.recepcionista), ["subirEvidencia"]
        )

    def test_tecnico_sin_asignar_y_sin_sesion_no_tienen_acciones(self):
        orden = self.orden(Estado.RECIBIDO)
        self.assertEqual(acciones_permitidas(orden, None), [])
        self.assertEqual(
            acciones_permitidas(orden, self.otro_tecnico), ["subirEvidencia"]
        )

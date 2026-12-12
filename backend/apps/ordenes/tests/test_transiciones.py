"""Cada transición de la tabla 9.1: éxito (200), rol equivocado (403), usuario
equivocado del mismo rol (404) y estado equivocado (409). Ficha 15.4."""

from decimal import Decimal

from apps.ordenes.models import Cotizacion, Estado, HistorialEstado, OrdenServicio
from apps.ordenes.tests.utilidades import PruebaDeOrdenes

# accion, estado de origen, estado de destino, quién la hace, rol equivocado,
# usuario equivocado del mismo rol (None: el rol ve todas las órdenes) y un
# estado de origen equivocado.
TRANSICIONES = (
    (
        "iniciarDiagnostico",
        Estado.RECIBIDO,
        Estado.DIAGNOSTICO,
        "tecnico",
        "recepcionista",
        "otro_tecnico",
        Estado.DIAGNOSTICO,
    ),
    (
        "cotizar",
        Estado.DIAGNOSTICO,
        Estado.REVISION,
        "tecnico",
        "recepcionista",
        "otro_tecnico",
        Estado.RECIBIDO,
    ),
    (
        "aprobar",
        Estado.REVISION,
        Estado.ARREGLANDO,
        "usuario_cliente",
        "tecnico",
        "usuario_otro_cliente",
        Estado.ARREGLANDO,
    ),
    (
        "rechazar",
        Estado.REVISION,
        Estado.RECHAZADO,
        "usuario_cliente",
        "administrador",
        "usuario_otro_cliente",
        Estado.DIAGNOSTICO,
    ),
    (
        "terminar",
        Estado.ARREGLANDO,
        Estado.TERMINADO,
        "tecnico",
        "recepcionista",
        "otro_tecnico",
        Estado.REVISION,
    ),
    (
        "entregar",
        Estado.TERMINADO,
        Estado.ENTREGADO,
        "recepcionista",
        "tecnico",
        None,
        Estado.ARREGLANDO,
    ),
    (
        "marcarSinReparacion",
        Estado.DIAGNOSTICO,
        Estado.RECHAZADO,
        "tecnico",
        "recepcionista",
        "otro_tecnico",
        Estado.RECIBIDO,
    ),
    (
        "devolver",
        Estado.RECHAZADO,
        Estado.DEVUELTO,
        "recepcionista",
        "tecnico",
        None,
        Estado.TERMINADO,
    ),
)


class PruebaDeTransiciones(PruebaDeOrdenes):
    def test_exito_deja_un_solo_registro_en_el_historial(self):
        for accion, origen, destino, actor, *_ in TRANSICIONES:
            with self.subTest(accion=accion):
                orden = self.orden(origen)
                registros_antes = orden.historial.count()
                respuesta = self.accion(getattr(self, actor), accion, orden.folio)
                self.assertEqual(respuesta.status_code, 200, respuesta.json())
                self.assertEqual(respuesta.json()["estado"], destino)
                self.assertEqual(respuesta.json()["folio"], orden.folio)
                orden.refresh_from_db()
                self.assertEqual(orden.estado, destino)
                self.assertEqual(orden.historial.count(), registros_antes + 1)
                ultimo = orden.historial.order_by("-fecha", "-id").first()
                self.assertEqual(ultimo.estado_anterior, origen)
                self.assertEqual(ultimo.estado_nuevo, destino)
                self.assertEqual(ultimo.usuario, getattr(self, actor))

    def test_rol_equivocado_responde_403(self):
        for accion, origen, _, _, rol_equivocado, *_ in TRANSICIONES:
            with self.subTest(accion=accion):
                orden = self.orden(origen)
                respuesta = self.accion(
                    getattr(self, rol_equivocado), accion, orden.folio
                )
                self.assertEqual(respuesta.status_code, 403)
                self.assertEqual(respuesta.json()["codigo"], "SIN_PERMISO")
                orden.refresh_from_db()
                self.assertEqual(orden.estado, origen)

    def test_usuario_equivocado_del_mismo_rol_responde_404(self):
        for accion, origen, _, actor, _, otro, _ in TRANSICIONES:
            with self.subTest(accion=accion):
                orden = self.orden(origen)
                if otro is None:
                    # Recepción ve todas las órdenes (7.3): no hay «otro
                    # recepcionista» al que se le oculte. Se prueba el folio
                    # que no existe.
                    usuario, folio = getattr(self, actor), 999999
                else:
                    usuario, folio = getattr(self, otro), orden.folio
                respuesta = self.accion(usuario, accion, folio)
                self.assertEqual(respuesta.status_code, 404)
                self.assertEqual(respuesta.json()["codigo"], "NO_ENCONTRADO")
                orden.refresh_from_db()
                self.assertEqual(orden.estado, origen)

    def test_estado_equivocado_responde_409(self):
        for accion, _, _, actor, _, _, estado_equivocado in TRANSICIONES:
            with self.subTest(accion=accion):
                orden = self.orden(estado_equivocado)
                registros_antes = orden.historial.count()
                respuesta = self.accion(getattr(self, actor), accion, orden.folio)
                self.assertEqual(respuesta.status_code, 409)
                self.assertEqual(respuesta.json()["codigo"], "CONFLICTO")
                orden.refresh_from_db()
                self.assertEqual(orden.estado, estado_equivocado)
                self.assertEqual(orden.historial.count(), registros_antes)

    def test_sin_sesion_responde_401(self):
        orden = self.orden(Estado.RECIBIDO)
        respuesta = self.accion(None, "iniciarDiagnostico", orden.folio)
        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(respuesta.json()["codigo"], "SESION_EXPIRADA")


class PruebaDeReglasDeCadaAccion(PruebaDeOrdenes):
    def test_iniciar_diagnostico_guarda_el_comentario(self):
        orden = self.orden(Estado.RECIBIDO)
        respuesta = self.como(self.tecnico).post(
            f"/api/ordenes/{orden.folio}/iniciar-diagnostico/",
            {"comentario": "Empiezo revisión de puerto de carga."},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200)
        ultimo = orden.historial.order_by("-id").first()
        self.assertEqual(ultimo.comentario, "Empiezo revisión de puerto de carga.")

    def test_el_administrador_puede_iniciar_el_diagnostico(self):
        orden = self.orden(Estado.RECIBIDO)
        respuesta = self.accion(self.administrador, "iniciarDiagnostico", orden.folio)
        self.assertEqual(respuesta.status_code, 200)

    def test_el_administrador_no_cotiza_ni_termina_si_no_es_el_tecnico_asignado(self):
        for accion, estado in (
            ("cotizar", Estado.DIAGNOSTICO),
            ("terminar", Estado.ARREGLANDO),
            ("marcarSinReparacion", Estado.DIAGNOSTICO),
        ):
            with self.subTest(accion=accion):
                orden = self.orden(estado)
                respuesta = self.accion(self.administrador, accion, orden.folio)
                self.assertEqual(respuesta.status_code, 403)
                orden.refresh_from_db()
                self.assertEqual(orden.estado, estado)

    def test_cotizar_crea_la_cotizacion_y_guarda_el_diagnostico(self):
        from apps.catalogo.tests.fabricas import crear_servicio

        servicio = crear_servicio(tipo_equipo="celular")
        orden = self.orden(Estado.DIAGNOSTICO)
        respuesta = self.como(self.tecnico).post(
            f"/api/ordenes/{orden.folio}/cotizar/",
            {
                "diagnosticoTecnico": "Display dañado por golpe. Requiere cambio.",
                "servicio": servicio.pk,
                "costoRefaccion": 850,
                "costoManoObra": 400,
                "cargoDiagnostico": 150,
            },
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200, respuesta.json())
        cotizacion = respuesta.json()["cotizacion"]
        self.assertEqual(cotizacion["servicio"]["id"], servicio.pk)
        self.assertEqual(cotizacion["total"], 1400.0)
        self.assertIsNone(cotizacion["aprobada"])
        self.assertEqual(
            respuesta.json()["diagnosticoTecnico"],
            "Display dañado por golpe. Requiere cambio.",
        )

    def test_cotizar_sin_diagnostico_responde_400(self):
        orden = self.orden(Estado.DIAGNOSTICO)
        respuesta = self.como(self.tecnico).post(
            f"/api/ordenes/{orden.folio}/cotizar/",
            {"costoRefaccion": 1, "costoManoObra": 1, "cargoDiagnostico": 1},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("diagnosticoTecnico", respuesta.json()["errores"])

    def test_cotizar_con_servicio_inactivo_o_de_otro_tipo_no_guarda_nada(self):
        from apps.catalogo.tests.fabricas import crear_servicio

        inactivo = crear_servicio(tipo_equipo="celular", activo=False)
        de_laptop = crear_servicio(tipo_equipo="laptop")
        for servicio in (inactivo, de_laptop):
            with self.subTest(servicio=servicio.nombre):
                orden = self.orden(Estado.DIAGNOSTICO)
                respuesta = self.como(self.tecnico).post(
                    f"/api/ordenes/{orden.folio}/cotizar/",
                    {
                        "diagnosticoTecnico": "Display dañado por golpe.",
                        "servicio": servicio.pk,
                        "costoRefaccion": 1,
                        "costoManoObra": 1,
                        "cargoDiagnostico": 1,
                    },
                    format="json",
                )
                self.assertEqual(respuesta.status_code, 400)
                self.assertIn("servicio", respuesta.json()["errores"])
                orden.refresh_from_db()
                self.assertEqual(orden.estado, Estado.DIAGNOSTICO)
                self.assertEqual(orden.diagnostico_tecnico, "")
                self.assertFalse(Cotizacion.objects.filter(orden=orden).exists())

    def test_cotizar_monto_fuera_de_rango_responde_400(self):
        orden = self.orden(Estado.DIAGNOSTICO)
        respuesta = self.como(self.tecnico).post(
            f"/api/ordenes/{orden.folio}/cotizar/",
            {
                "diagnosticoTecnico": "Display dañado por golpe.",
                "costoRefaccion": 100001,
                "costoManoObra": -1,
                "cargoDiagnostico": 1,
            },
            format="json",
        )
        self.assertEqual(respuesta.status_code, 400)

    def test_aprobar_y_rechazar_registran_la_respuesta_del_cliente(self):
        for accion, aprobada in (("aprobar", True), ("rechazar", False)):
            with self.subTest(accion=accion):
                orden = self.orden(Estado.REVISION)
                respuesta = self.accion(self.usuario_cliente, accion, orden.folio)
                self.assertEqual(respuesta.status_code, 200)
                self.assertIs(respuesta.json()["cotizacion"]["aprobada"], aprobada)
                self.assertIsNotNone(respuesta.json()["cotizacion"]["fechaRespuesta"])

    def test_rechazar_guarda_el_comentario_del_cliente(self):
        orden = self.orden(Estado.REVISION)
        self.como(self.usuario_cliente).post(
            f"/api/ordenes/{orden.folio}/rechazar/",
            {"comentario": "Me parece caro."},
            format="json",
        )
        self.assertEqual(
            orden.historial.order_by("-id").first().comentario, "Me parece caro."
        )

    def test_recepcion_no_aprueba_en_nombre_del_cliente(self):
        orden = self.orden(Estado.REVISION)
        respuesta = self.accion(self.recepcionista, "aprobar", orden.folio)
        self.assertEqual(respuesta.status_code, 403)

    def test_terminar_exige_notas_y_costo_final(self):
        orden = self.orden(Estado.ARREGLANDO)
        respuesta = self.como(self.tecnico).post(
            f"/api/ordenes/{orden.folio}/terminar/", {}, format="json"
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("notasReparacion", respuesta.json()["errores"])
        self.assertIn("costoFinal", respuesta.json()["errores"])

    def test_terminar_guarda_notas_y_costo(self):
        orden = self.orden(Estado.ARREGLANDO)
        respuesta = self.accion(self.tecnico, "terminar", orden.folio)
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["costoFinal"], 600.0)
        self.assertTrue(respuesta.json()["notasReparacion"])

    def test_entregar_exige_metodo_de_pago_y_fija_la_fecha_de_entrega(self):
        orden = self.orden(Estado.TERMINADO)
        respuesta = self.como(self.recepcionista).post(
            f"/api/ordenes/{orden.folio}/entregar/", {}, format="json"
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("metodoPago", respuesta.json()["errores"])
        respuesta = self.accion(self.recepcionista, "entregar", orden.folio)
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["metodoPago"], "efectivo")
        self.assertIsNotNone(respuesta.json()["fechaEntrega"])
        self.assertTrue(respuesta.json()["enGarantia"])

    def test_marcar_sin_reparacion_sin_comentario_responde_400(self):
        for cuerpo in ({}, {"comentario": ""}, {"comentario": "Muy corto"}):
            with self.subTest(cuerpo=cuerpo):
                orden = self.orden(Estado.DIAGNOSTICO)
                respuesta = self.como(self.tecnico).post(
                    f"/api/ordenes/{orden.folio}/marcar-sin-reparacion/",
                    cuerpo,
                    format="json",
                )
                self.assertEqual(respuesta.status_code, 400)
                self.assertEqual(respuesta.json()["codigo"], "VALIDACION")
                self.assertIn("comentario", respuesta.json()["errores"])
                orden.refresh_from_db()
                self.assertEqual(orden.estado, Estado.DIAGNOSTICO)

    def test_marcar_sin_reparacion_guarda_el_motivo_en_el_historial(self):
        orden = self.orden(Estado.DIAGNOSTICO)
        self.accion(self.tecnico, "marcarSinReparacion", orden.folio)
        ultimo = orden.historial.order_by("-id").first()
        self.assertEqual(ultimo.estado_nuevo, Estado.RECHAZADO)
        self.assertTrue(ultimo.comentario)

    def test_devolver_cobra_el_cargo_de_diagnostico_de_la_cotizacion(self):
        orden = self.orden(Estado.RECHAZADO, cargo_diagnostico=Decimal("150.00"))
        respuesta = self.accion(self.recepcionista, "devolver", orden.folio)
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["costoFinal"], 150.0)
        self.assertEqual(respuesta.json()["metodoPago"], "tarjeta")
        self.assertIsNotNone(respuesta.json()["fechaEntrega"])

    def test_devolver_sin_cotizacion_cobra_cero(self):
        orden = self.orden(Estado.RECHAZADO, sin_reparacion=True)
        respuesta = self.accion(self.recepcionista, "devolver", orden.folio)
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["costoFinal"], 0.0)

    def test_devolver_ignora_el_costo_final_que_mande_el_cliente(self):
        orden = self.orden(Estado.RECHAZADO, cargo_diagnostico=Decimal("80.00"))
        respuesta = self.como(self.recepcionista).post(
            f"/api/ordenes/{orden.folio}/devolver/",
            {"metodoPago": "efectivo", "costoFinal": 9999},
            format="json",
        )
        self.assertEqual(respuesta.json()["costoFinal"], 80.0)

    def test_una_orden_devuelta_se_califica_pero_no_tiene_garantia(self):
        orden = self.orden(Estado.RECHAZADO)
        respuesta = self.accion(self.recepcionista, "devolver", orden.folio)
        self.assertFalse(respuesta.json()["enGarantia"])
        cliente = self.como(self.usuario_cliente)
        detalle = cliente.get(f"/api/ordenes/{orden.folio}/").json()
        self.assertIn("calificar", detalle["accionesPermitidas"])
        self.assertNotIn("registrarGarantia", detalle["accionesPermitidas"])
        respuesta = self.accion(self.recepcionista, "registrarGarantia", orden.folio)
        self.assertEqual(respuesta.status_code, 409)
        respuesta = self.accion(self.usuario_cliente, "calificar", orden.folio)
        self.assertEqual(respuesta.status_code, 200)

    def test_campos_protegidos_no_cambian(self):
        orden = self.orden(Estado.RECIBIDO)
        respuesta = self.como(self.tecnico).post(
            f"/api/ordenes/{orden.folio}/iniciar-diagnostico/",
            {"estado": "entregado", "folio": 1, "costoFinal": 5},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200)
        orden.refresh_from_db()
        self.assertEqual(orden.estado, Estado.DIAGNOSTICO)
        self.assertIsNone(orden.costo_final)
        self.assertTrue(OrdenServicio.objects.filter(folio=orden.folio).exists())

    def test_cada_cambio_deja_exactamente_un_registro_en_todo_el_camino(self):
        orden = self.orden(Estado.RECIBIDO)
        pasos = (
            (self.tecnico, "iniciarDiagnostico"),
            (self.tecnico, "cotizar"),
            (self.usuario_cliente, "aprobar"),
            (self.tecnico, "terminar"),
            (self.recepcionista, "entregar"),
        )
        for usuario, accion in pasos:
            antes = HistorialEstado.objects.count()
            respuesta = self.accion(usuario, accion, orden.folio)
            self.assertEqual(respuesta.status_code, 200, accion)
            self.assertEqual(HistorialEstado.objects.count(), antes + 1)
        estados = list(
            orden.historial.order_by("fecha", "id").values_list(
                "estado_nuevo", flat=True
            )
        )
        self.assertEqual(
            estados,
            [
                Estado.RECIBIDO,
                Estado.DIAGNOSTICO,
                Estado.REVISION,
                Estado.ARREGLANDO,
                Estado.TERMINADO,
                Estado.ENTREGADO,
            ],
        )

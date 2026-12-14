"""Alta, consulta, edición, calificación, garantía, evidencias, historial y
bitácora de órdenes (secciones 7.3, 9.2 a 9.4 y 12)."""

import re
from datetime import timedelta

from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone

from apps.catalogo.tests.fabricas import crear_accesorio
from apps.clientes.tests.fabricas import crear_equipo
from apps.core.errores import SinPermiso, TransicionInvalida
from apps.cuentas.tests.fabricas import crear_usuario
from apps.ordenes import flujo
from apps.ordenes.models import Estado, EvidenciaFoto, HistorialEstado, OrdenServicio
from apps.ordenes.selectors import ordenes_visibles
from apps.ordenes.tests.fabricas import crear_calificacion, crear_evidencia
from apps.ordenes.tests.utilidades import (
    FALLA,
    PruebaDeOrdenes,
    archivo_de_imagen,
)

CLAVES_DETALLE = {
    "folio",
    "estado",
    "estadoEtiqueta",
    "prioridad",
    "categoriaFalla",
    "fallaReportada",
    "diagnosticoTecnico",
    "notasReparacion",
    "cliente",
    "equipo",
    "tecnico",
    "recibidaPor",
    "accesorios",
    "otrosAccesorios",
    "fechaRecepcion",
    "fechaEntregaEstimada",
    "fechaEntrega",
    "cotizacion",
    "costoFinal",
    "metodoPago",
    "garantiaDias",
    "enGarantia",
    "esDeGarantia",
    "ordenOriginal",
    "calificacion",
    "accionesPermitidas",
}
CLAVES_CORTA = {
    "folio",
    "estado",
    "estadoEtiqueta",
    "prioridad",
    "cliente",
    "equipo",
    "tecnico",
    "fechaRecepcion",
    "fechaEntregaEstimada",
}


def hoy():
    return timezone.localdate()


class PruebaDeAlta(PruebaDeOrdenes):
    def cuerpo(self, **cambios):
        equipo = crear_equipo(self.cliente)
        datos = {
            "equipo": equipo.pk,
            "fallaReportada": "No carga y se calienta al conectarlo.",
            "categoriaFalla": "carga",
            "fechaEntregaEstimada": hoy().isoformat(),
        }
        datos.update(cambios)
        return datos

    def test_registra_la_orden_en_recibido_con_su_primer_registro(self):
        accesorio = crear_accesorio("Cargador")
        respuesta = self.como(self.recepcionista).post(
            "/api/ordenes/",
            self.cuerpo(
                tecnico=self.tecnico.pk,
                accesorios=[accesorio.pk],
                otrosAccesorios="Funda morada",
                prioridad="urgente",
                estado="entregado",
                folio=5,
                costoFinal=10,
            ),
            format="json",
        )
        self.assertEqual(respuesta.status_code, 201, respuesta.json())
        datos = respuesta.json()
        self.assertEqual(set(datos), CLAVES_DETALLE)
        self.assertEqual(datos["estado"], "recibido")
        self.assertEqual(datos["estadoEtiqueta"], "Recibido")
        self.assertGreaterEqual(datos["folio"], 1001)
        self.assertIsNone(datos["costoFinal"])
        self.assertEqual(datos["prioridad"], "urgente")
        self.assertEqual(datos["tecnico"]["id"], self.tecnico.pk)
        self.assertEqual(datos["recibidaPor"]["id"], self.recepcionista.pk)
        self.assertEqual(
            datos["accesorios"], [{"id": accesorio.pk, "nombre": "Cargador"}]
        )
        self.assertEqual(datos["cliente"]["id"], self.cliente.pk)
        historial = HistorialEstado.objects.filter(orden__folio=datos["folio"])
        self.assertEqual(historial.count(), 1)
        self.assertIsNone(historial.get().estado_anterior)
        self.assertEqual(historial.get().estado_nuevo, Estado.RECIBIDO)

    def test_folios_consecutivos_asignados_por_el_modelo(self):
        primera = self.como(self.recepcionista).post(
            "/api/ordenes/", self.cuerpo(), format="json"
        )
        segunda = self.como(self.administrador).post(
            "/api/ordenes/", self.cuerpo(), format="json"
        )
        self.assertEqual(segunda.json()["folio"], primera.json()["folio"] + 1)

    def test_validaciones_de_campos(self):
        casos = (
            ({"fallaReportada": "corta"}, "fallaReportada"),
            ({"categoriaFalla": "motor"}, "categoriaFalla"),
            (
                {"fechaEntregaEstimada": (hoy() - timedelta(days=1)).isoformat()},
                "fechaEntregaEstimada",
            ),
            ({"equipo": 999999}, "equipo"),
            ({"tecnico": 999999}, "tecnico"),
            ({"accesorios": [999999]}, "accesorios"),
            ({"otrosAccesorios": "x" * 201}, "otrosAccesorios"),
        )
        for cambios, campo in casos:
            with self.subTest(campo=campo):
                respuesta = self.como(self.recepcionista).post(
                    "/api/ordenes/", self.cuerpo(**cambios), format="json"
                )
                self.assertEqual(respuesta.status_code, 400)
                self.assertIn(campo, respuesta.json()["errores"])

    def test_el_tecnico_asignado_debe_tener_rol_de_tecnico(self):
        respuesta = self.como(self.recepcionista).post(
            "/api/ordenes/",
            self.cuerpo(tecnico=self.recepcionista.pk),
            format="json",
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("tecnico", respuesta.json()["errores"])

    def test_cliente_y_tecnico_no_registran_ordenes(self):
        for usuario in (self.usuario_cliente, self.tecnico):
            with self.subTest(usuario=usuario.username):
                respuesta = self.como(usuario).post(
                    "/api/ordenes/", self.cuerpo(), format="json"
                )
                self.assertEqual(respuesta.status_code, 403)

    def test_no_hay_borrado_ni_reemplazo_de_ordenes(self):
        orden = self.orden()
        cliente = self.como(self.administrador)
        self.assertEqual(
            cliente.delete(f"/api/ordenes/{orden.folio}/").status_code, 405
        )
        self.assertEqual(
            cliente.put(f"/api/ordenes/{orden.folio}/", {}).status_code, 405
        )


class PruebaDeConsulta(PruebaDeOrdenes):
    def test_detalle_con_la_forma_completa(self):
        orden = self.orden(Estado.ENTREGADO)
        crear_calificacion(orden, puntuacion=4, comentario="Bien")
        respuesta = self.como(self.administrador).get(f"/api/ordenes/{orden.folio}/")
        self.assertEqual(respuesta.status_code, 200)
        datos = respuesta.json()
        self.assertEqual(set(datos), CLAVES_DETALLE)
        self.assertEqual(
            set(datos["cotizacion"]),
            {
                "servicio",
                "costoRefaccion",
                "costoManoObra",
                "cargoDiagnostico",
                "total",
                "aprobada",
                "fechaCreacion",
                "fechaRespuesta",
            },
        )
        self.assertEqual(datos["cotizacion"]["total"], 1400.0)
        self.assertEqual(datos["costoFinal"], 1400.0)
        self.assertEqual(datos["calificacion"]["puntuacion"], 4)
        self.assertEqual(set(datos["cliente"]), {"id", "nombreCompleto", "telefono"})
        self.assertEqual(
            set(datos["equipo"]),
            {"id", "tipo", "marca", "modelo", "numeroSerie", "color"},
        )
        self.assertEqual(datos["tecnico"]["nombre"], self.tecnico.get_full_name())
        self.assertIsNone(datos["ordenOriginal"])
        self.assertFalse(datos["esDeGarantia"])
        self.assertTrue(datos["enGarantia"])

    def test_detalle_sin_cotizacion_ni_tecnico(self):
        orden = self.orden(Estado.RECIBIDO, tecnico=None)
        datos = self.como(self.recepcionista).get(f"/api/ordenes/{orden.folio}/").json()
        self.assertIsNone(datos["cotizacion"])
        self.assertIsNone(datos["tecnico"])
        self.assertIsNone(datos["calificacion"])

    def test_lo_ajeno_responde_404(self):
        orden = self.orden(Estado.DIAGNOSTICO)
        for usuario in (self.usuario_otro_cliente, self.otro_tecnico):
            with self.subTest(usuario=usuario.username):
                for ruta in ("", "historial/", "evidencias/"):
                    respuesta = self.como(usuario).get(
                        f"/api/ordenes/{orden.folio}/{ruta}"
                    )
                    self.assertEqual(respuesta.status_code, 404)
                    self.assertEqual(respuesta.json()["codigo"], "NO_ENCONTRADO")

    def test_listado_filtra_por_usuario(self):
        propia = self.orden(Estado.RECIBIDO)
        ajena = self.orden(
            Estado.RECIBIDO, cliente=self.otro_cliente, tecnico=self.otro_tecnico
        )
        casos = (
            (self.usuario_cliente, {propia.folio}),
            (self.usuario_otro_cliente, {ajena.folio}),
            (self.tecnico, {propia.folio}),
            (self.otro_tecnico, {ajena.folio}),
            (self.recepcionista, {propia.folio, ajena.folio}),
            (self.administrador, {propia.folio, ajena.folio}),
        )
        for usuario, folios in casos:
            with self.subTest(usuario=usuario.username):
                datos = self.como(usuario).get("/api/ordenes/").json()
                self.assertEqual({orden["folio"] for orden in datos["items"]}, folios)
                self.assertEqual(datos["total"], len(folios))
                self.assertEqual(set(datos["items"][0]), CLAVES_CORTA)

    def test_listado_paginado_y_ordenado(self):
        for _ in range(3):
            self.orden()
        datos = (
            self.como(self.recepcionista)
            .get("/api/ordenes/", {"porPagina": 2, "orden": "folio"})
            .json()
        )
        self.assertEqual(datos["total"], 3)
        self.assertEqual(datos["porPagina"], 2)
        self.assertEqual(len(datos["items"]), 2)
        folios = [orden["folio"] for orden in datos["items"]]
        self.assertEqual(folios, sorted(folios))
        por_defecto = self.como(self.recepcionista).get("/api/ordenes/").json()
        fechas = [orden["fechaRecepcion"] for orden in por_defecto["items"]]
        self.assertEqual(fechas, sorted(fechas, reverse=True))

    def test_filtros_del_listado(self):
        ahora = timezone.now()
        recibida = self.orden(Estado.RECIBIDO, prioridad="urgente")
        terminada = self.orden(Estado.TERMINADO, cliente=self.otro_cliente)
        rechazada = self.orden(Estado.RECHAZADO)
        vencida = self.orden(
            Estado.ARREGLANDO,
            fecha_recepcion=ahora - timedelta(days=20),
            fecha_entrega_estimada=hoy() - timedelta(days=3),
        )
        entregada_vieja = self.orden(
            Estado.ENTREGADO,
            fecha_recepcion=ahora - timedelta(days=30),
            fecha_entrega_estimada=hoy() - timedelta(days=20),
        )
        casos = (
            ({"estado": ["terminado", "rechazado"]}, {terminada, rechazada}),
            ({"vencidas": "1"}, {vencida}),
            ({"prioridad": "urgente"}, {recibida}),
            ({"cliente": self.otro_cliente.pk}, {terminada}),
            ({"folio": recibida.folio}, {recibida}),
            ({"q": self.otro_cliente.nombre_completo}, {terminada}),
            ({"serie": recibida.equipo.numero_serie.lower()}, {recibida}),
            ({"tecnico": self.otro_tecnico.pk}, set()),
            (
                {
                    "desde": (hoy() - timedelta(days=31)).isoformat(),
                    "hasta": (hoy() - timedelta(days=25)).isoformat(),
                },
                {entregada_vieja},
            ),
        )
        for parametros, esperadas in casos:
            with self.subTest(parametros=parametros):
                respuesta = self.como(self.administrador).get(
                    "/api/ordenes/", parametros
                )
                self.assertEqual(respuesta.status_code, 200)
                self.assertEqual(
                    {orden["folio"] for orden in respuesta.json()["items"]},
                    {orden.folio for orden in esperadas},
                )

    def test_busqueda_por_folio(self):
        orden = self.orden()
        datos = (
            self.como(self.recepcionista)
            .get("/api/ordenes/", {"q": str(orden.folio)})
            .json()
        )
        self.assertIn(orden.folio, [item["folio"] for item in datos["items"]])

    def test_filtros_invalidos_responden_400(self):
        casos = (
            {"estado": "perdido"},
            {"desde": "2026-12-10", "hasta": "2026-12-01"},
            {"desde": "ayer"},
            {"q": "x" * 101},
            {"orden": "costoFinal"},
        )
        for parametros in casos:
            with self.subTest(parametros=parametros):
                respuesta = self.como(self.administrador).get(
                    "/api/ordenes/", parametros
                )
                self.assertEqual(respuesta.status_code, 400)
                self.assertEqual(respuesta.json()["codigo"], "VALIDACION")

    def test_sin_sesion_responde_401(self):
        self.assertEqual(self.como(None).get("/api/ordenes/").status_code, 401)


class PruebaDePaginacionEstable(PruebaDeOrdenes):
    """QA-08: con valores repetidos en el criterio de orden, recorrer todas las
    páginas devuelve cada orden exactamente una vez (sección 5.3)."""

    ORDENES = (
        "",
        "fechaRecepcion",
        "-fechaRecepcion",
        "folio",
        "-folio",
        "prioridad",
        "-prioridad",
        "fechaEntregaEstimada",
        "-fechaEntregaEstimada",
        "prioridad,fechaEntregaEstimada",
    )

    def setUp(self):
        super().setUp()
        # Misma fecha de recepción y solo dos prioridades y dos fechas
        # estimadas: casi todas las órdenes empatan en cualquier criterio.
        recepcion = timezone.now() - timedelta(days=1)
        self.folios = set()
        for numero in range(23):
            orden = self.orden(
                Estado.DIAGNOSTICO if numero % 2 else Estado.RECIBIDO,
                prioridad="urgente" if numero % 3 == 0 else "normal",
                fecha_recepcion=recepcion,
                fecha_entrega_estimada=hoy() + timedelta(days=numero % 2),
            )
            self.folios.add(orden.folio)

    def recorrer(self, usuario, parametros):
        """Folios de todas las páginas, en el orden en que llegan."""
        folios, pagina = [], 1
        while True:
            respuesta = self.como(usuario).get(
                "/api/ordenes/", {**parametros, "porPagina": 5, "pagina": pagina}
            )
            self.assertEqual(respuesta.status_code, 200, respuesta.json())
            datos = respuesta.json()
            folios.extend(orden["folio"] for orden in datos["items"])
            if len(folios) >= datos["total"]:
                return folios
            pagina += 1

    def test_cada_orden_sale_una_sola_vez_en_cualquier_orden(self):
        for orden in self.ORDENES:
            with self.subTest(orden=orden or "por defecto"):
                parametros = {"orden": orden} if orden else {}
                folios = self.recorrer(self.recepcionista, parametros)
                self.assertEqual(len(folios), len(self.folios))
                self.assertEqual(set(folios), self.folios)

    def test_el_orden_es_el_mismo_en_cada_consulta(self):
        for orden in ("prioridad", "-fechaEntregaEstimada", ""):
            with self.subTest(orden=orden or "por defecto"):
                parametros = {"orden": orden} if orden else {}
                primera = self.recorrer(self.administrador, parametros)
                self.assertEqual(self.recorrer(self.administrador, parametros), primera)

    def test_el_criterio_principal_se_respeta(self):
        datos = (
            self.como(self.recepcionista)
            .get("/api/ordenes/", {"orden": "-prioridad", "porPagina": 100})
            .json()
        )
        prioridades = [orden["prioridad"] for orden in datos["items"]]
        self.assertEqual(prioridades, sorted(prioridades, reverse=True))

    def test_panel_del_tecnico_con_filtros_tambien_es_estable(self):
        en_diagnostico = set(
            OrdenServicio.objects.filter(estado=Estado.DIAGNOSTICO).values_list(
                "folio", flat=True
            )
        )
        casos = (
            ({"tecnico": self.tecnico.pk, "orden": "prioridad"}, self.folios),
            (
                {
                    "estado": ["recibido", "diagnostico"],
                    "orden": "fechaEntregaEstimada",
                },
                self.folios,
            ),
            ({"estado": "diagnostico"}, en_diagnostico),
        )
        for parametros, esperados in casos:
            with self.subTest(parametros=parametros):
                folios = self.recorrer(self.tecnico, parametros)
                self.assertEqual(len(folios), len(esperados))
                self.assertEqual(set(folios), esperados)


class PruebaDeEdicion(PruebaDeOrdenes):
    def test_edita_tecnico_prioridad_y_fecha(self):
        orden = self.orden(Estado.DIAGNOSTICO)
        manana = (hoy() + timedelta(days=1)).isoformat()
        respuesta = self.como(self.recepcionista).patch(
            f"/api/ordenes/{orden.folio}/",
            {
                "tecnico": self.otro_tecnico.pk,
                "prioridad": "urgente",
                "fechaEntregaEstimada": manana,
                "estado": "entregado",
                "folio": 1,
            },
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200, respuesta.json())
        datos = respuesta.json()
        self.assertEqual(datos["tecnico"]["id"], self.otro_tecnico.pk)
        self.assertEqual(datos["prioridad"], "urgente")
        self.assertEqual(datos["fechaEntregaEstimada"], manana)
        self.assertEqual(datos["estado"], "diagnostico")
        self.assertEqual(datos["folio"], orden.folio)

    def test_edicion_parcial_y_quitar_tecnico(self):
        orden = self.orden(Estado.RECIBIDO)
        respuesta = self.como(self.administrador).patch(
            f"/api/ordenes/{orden.folio}/", {"tecnico": None}, format="json"
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertIsNone(respuesta.json()["tecnico"])
        self.assertEqual(respuesta.json()["prioridad"], "normal")

    def test_orden_cerrada_responde_409(self):
        for estado in (Estado.ENTREGADO, Estado.DEVUELTO):
            with self.subTest(estado=estado):
                orden = self.orden(estado)
                respuesta = self.como(self.recepcionista).patch(
                    f"/api/ordenes/{orden.folio}/",
                    {"prioridad": "urgente"},
                    format="json",
                )
                self.assertEqual(respuesta.status_code, 409)

    def test_validaciones_de_la_edicion(self):
        orden = self.orden()
        casos = (
            (
                {"fechaEntregaEstimada": (hoy() - timedelta(days=1)).isoformat()},
                "fechaEntregaEstimada",
            ),
            ({"tecnico": self.usuario_cliente.pk}, "tecnico"),
            ({"prioridad": "altisima"}, "prioridad"),
        )
        for cuerpo, campo in casos:
            with self.subTest(campo=campo):
                respuesta = self.como(self.recepcionista).patch(
                    f"/api/ordenes/{orden.folio}/", cuerpo, format="json"
                )
                self.assertEqual(respuesta.status_code, 400)
                self.assertIn(campo, respuesta.json()["errores"])

    def test_tecnico_inactivo_no_se_asigna(self):
        inactivo = crear_usuario("tecnico", is_active=False)
        orden = self.orden()
        respuesta = self.como(self.recepcionista).patch(
            f"/api/ordenes/{orden.folio}/", {"tecnico": inactivo.pk}, format="json"
        )
        self.assertEqual(respuesta.status_code, 400)

    def test_solo_recepcion_y_administrador_editan(self):
        orden = self.orden()
        for usuario in (self.usuario_cliente, self.tecnico):
            with self.subTest(usuario=usuario.username):
                respuesta = self.como(usuario).patch(
                    f"/api/ordenes/{orden.folio}/",
                    {"prioridad": "urgente"},
                    format="json",
                )
                self.assertEqual(respuesta.status_code, 403)


class PruebaDeCalificacion(PruebaDeOrdenes):
    def calificar(self, orden, usuario=None, **cuerpo):
        cuerpo.setdefault("puntuacion", 5)
        return self.como(usuario or self.usuario_cliente).post(
            f"/api/ordenes/{orden.folio}/calificar/", cuerpo, format="json"
        )

    def test_califica_una_orden_entregada_o_devuelta(self):
        for estado in (Estado.ENTREGADO, Estado.DEVUELTO):
            with self.subTest(estado=estado):
                orden = self.orden(estado)
                respuesta = self.calificar(orden, comentario="Muy rápidos y amables.")
                self.assertEqual(respuesta.status_code, 200)
                calificacion = respuesta.json()["calificacion"]
                self.assertEqual(calificacion["puntuacion"], 5)
                self.assertEqual(calificacion["comentario"], "Muy rápidos y amables.")
                self.assertNotIn("calificar", respuesta.json()["accionesPermitidas"])

    def test_no_se_califica_dos_veces(self):
        orden = self.orden(Estado.ENTREGADO)
        self.assertEqual(self.calificar(orden).status_code, 200)
        segunda = self.calificar(orden, puntuacion=1)
        self.assertEqual(segunda.status_code, 409)
        orden.refresh_from_db()
        self.assertEqual(orden.calificacion.puntuacion, 5)

    def test_no_se_califica_antes_de_entregar_o_devolver(self):
        for estado in (Estado.TERMINADO, Estado.RECHAZADO, Estado.REVISION):
            with self.subTest(estado=estado):
                orden = self.orden(estado)
                self.assertEqual(self.calificar(orden).status_code, 409)

    def test_solo_el_cliente_duenio_califica(self):
        orden = self.orden(Estado.ENTREGADO)
        self.assertEqual(
            self.calificar(orden, self.usuario_otro_cliente).status_code, 404
        )
        self.assertEqual(self.calificar(orden, self.recepcionista).status_code, 403)
        self.assertEqual(self.calificar(orden, self.administrador).status_code, 403)

    def test_puntuacion_fuera_de_rango_responde_400(self):
        orden = self.orden(Estado.ENTREGADO)
        for puntuacion in (0, 6):
            with self.subTest(puntuacion=puntuacion):
                respuesta = self.calificar(orden, puntuacion=puntuacion)
                self.assertEqual(respuesta.status_code, 400)
                self.assertIn("puntuacion", respuesta.json()["errores"])


class PruebaDeGarantia(PruebaDeOrdenes):
    def garantia(self, orden, usuario=None):
        return self.como(usuario or self.recepcionista).post(
            f"/api/ordenes/{orden.folio}/garantia/",
            {"fallaReportada": FALLA, "categoriaFalla": "pantalla"},
            format="json",
        )

    def test_crea_una_orden_nueva_ligada_a_la_original(self):
        original = self.orden(Estado.ENTREGADO)
        respuesta = self.garantia(original)
        self.assertEqual(respuesta.status_code, 201, respuesta.json())
        datos = respuesta.json()
        self.assertNotEqual(datos["folio"], original.folio)
        self.assertEqual(datos["ordenOriginal"], original.folio)
        self.assertTrue(datos["esDeGarantia"])
        self.assertEqual(datos["estado"], "recibido")
        self.assertEqual(datos["equipo"]["id"], original.equipo_id)
        self.assertEqual(datos["fallaReportada"], FALLA)
        nueva = OrdenServicio.objects.get(folio=datos["folio"])
        self.assertEqual(nueva.orden_original, original)
        self.assertEqual(nueva.historial.count(), 1)

    def test_dentro_del_dia_30_si_y_despues_no(self):
        ahora = timezone.now()
        en_el_limite = self.orden(
            Estado.ENTREGADO,
            fecha_recepcion=ahora - timedelta(days=35),
            intervalo=timedelta(days=1),
        )
        # Recibida hace 35 días con 5 pasos de un día: entregada hace 30 días.
        self.assertEqual(self.garantia(en_el_limite).status_code, 201)
        vencida = self.orden(
            Estado.ENTREGADO, fecha_recepcion=ahora - timedelta(days=50)
        )
        respuesta = self.garantia(vencida)
        self.assertEqual(respuesta.status_code, 409)
        self.assertEqual(respuesta.json()["codigo"], "CONFLICTO")

    def test_solo_para_ordenes_entregadas(self):
        for estado in (Estado.TERMINADO, Estado.DEVUELTO, Estado.RECIBIDO):
            with self.subTest(estado=estado):
                self.assertEqual(self.garantia(self.orden(estado)).status_code, 409)

    def test_solo_recepcion_y_administrador(self):
        original = self.orden(Estado.ENTREGADO)
        self.assertEqual(self.garantia(original, self.administrador).status_code, 201)
        self.assertEqual(self.garantia(original, self.usuario_cliente).status_code, 403)
        self.assertEqual(self.garantia(original, self.tecnico).status_code, 403)

    def test_valida_la_falla(self):
        original = self.orden(Estado.ENTREGADO)
        respuesta = self.como(self.recepcionista).post(
            f"/api/ordenes/{original.folio}/garantia/",
            {"fallaReportada": "corta"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("categoriaFalla", respuesta.json()["errores"])

    def test_cotizar_una_orden_de_garantia_no_cobra_diagnostico(self):
        original = self.orden(Estado.ENTREGADO)
        folio = self.garantia(original).json()["folio"]
        self.como(self.recepcionista).patch(
            f"/api/ordenes/{folio}/", {"tecnico": self.tecnico.pk}, format="json"
        )
        self.accion(self.tecnico, "iniciarDiagnostico", folio)
        respuesta = self.accion(self.tecnico, "cotizar", folio)
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["cotizacion"]["cargoDiagnostico"], 0.0)
        self.assertEqual(respuesta.json()["cotizacion"]["total"], 500.0)


class PruebaDeEvidencias(PruebaDeOrdenes):
    def subir(self, orden, archivo, usuario=None, momento="recepcion"):
        return self.como(usuario or self.recepcionista).post(
            f"/api/ordenes/{orden.folio}/evidencias/",
            {"imagen": archivo, "momento": momento},
            format="multipart",
        )

    def test_sube_png_y_jpg_con_nombre_aleatorio(self):
        orden = self.orden()
        for formato, nombre in (("PNG", "foto.png"), ("JPEG", f"{orden.folio}.jpg")):
            with self.subTest(formato=formato):
                respuesta = self.subir(orden, archivo_de_imagen(formato, nombre))
                self.assertEqual(respuesta.status_code, 201, respuesta.json())
                datos = respuesta.json()
                self.assertEqual(set(datos), {"id", "imagen", "momento", "fecha"})
                self.assertRegex(
                    datos["imagen"], r"^/media/evidencias/[0-9a-f]{32}\.(png|jpg)$"
                )
                self.assertNotIn(str(orden.folio), datos["imagen"])

    def test_la_extension_sale_del_contenido_y_no_del_nombre(self):
        orden = self.orden()
        respuesta = self.subir(orden, archivo_de_imagen("PNG", "engano.jpg"))
        self.assertTrue(respuesta.json()["imagen"].endswith(".png"))

    def test_rechaza_lo_que_no_es_jpg_ni_png(self):
        orden = self.orden()
        casos = (
            archivo_de_imagen("GIF", "foto.gif"),
            SimpleUploadedFile("foto.png", b"esto no es una imagen", "image/png"),
            SimpleUploadedFile("script.php", b"<?php echo 1; ?>", "image/jpeg"),
        )
        for archivo in casos:
            with self.subTest(archivo=archivo.name):
                respuesta = self.subir(orden, archivo)
                self.assertEqual(respuesta.status_code, 400)
                self.assertIn("imagen", respuesta.json()["errores"])
        self.assertFalse(EvidenciaFoto.objects.filter(orden=orden).exists())

    def test_rechaza_imagenes_de_mas_de_5_mb(self):
        orden = self.orden()
        valida = archivo_de_imagen().read()
        pesada = SimpleUploadedFile(
            "grande.png", valida + b"\0" * (5 * 1024 * 1024), "image/png"
        )
        respuesta = self.subir(orden, pesada)
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("5 MB", respuesta.json()["errores"]["imagen"])

    def test_rechaza_un_archivo_vacio_con_el_mensaje_exacto(self):
        orden = self.orden()
        respuesta = self.subir(orden, SimpleUploadedFile("foto.png", b"", "image/png"))
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(
            respuesta.json()["errores"],
            {"imagen": "El archivo enviado está vacío."},
        )
        self.assertFalse(EvidenciaFoto.objects.filter(orden=orden).exists())

    def test_momento_invalido_responde_400(self):
        respuesta = self.subir(self.orden(), archivo_de_imagen(), momento="despues")
        self.assertEqual(respuesta.status_code, 400)

    def test_permisos_para_subir(self):
        orden = self.orden()
        self.assertEqual(
            self.subir(orden, archivo_de_imagen(), self.tecnico).status_code, 201
        )
        self.assertEqual(
            self.subir(orden, archivo_de_imagen(), self.otro_tecnico).status_code, 404
        )
        self.assertEqual(
            self.subir(orden, archivo_de_imagen(), self.usuario_cliente).status_code,
            403,
        )

    def test_listado_de_evidencias_paginado(self):
        orden = self.orden(Estado.ENTREGADO)
        crear_evidencia(orden)
        crear_evidencia(orden, momento="entrega")
        datos = (
            self.como(self.usuario_cliente)
            .get(f"/api/ordenes/{orden.folio}/evidencias/")
            .json()
        )
        self.assertEqual(datos["total"], 2)
        self.assertEqual(
            [item["momento"] for item in datos["items"]], ["recepcion", "entrega"]
        )
        self.assertTrue(re.match(r"^/media/", datos["items"][0]["imagen"]))


class PruebaDeHistorialYBitacora(PruebaDeOrdenes):
    def test_historial_de_la_orden_mas_reciente_primero(self):
        orden = self.orden(Estado.TERMINADO)
        respuesta = self.como(self.usuario_cliente).get(
            f"/api/ordenes/{orden.folio}/historial/"
        )
        self.assertEqual(respuesta.status_code, 200)
        datos = respuesta.json()
        self.assertEqual(datos["total"], 5)
        self.assertEqual(datos["items"][0]["estadoNuevo"], "terminado")
        self.assertIsNone(datos["items"][-1]["estadoAnterior"])
        self.assertEqual(
            set(datos["items"][0]),
            {"id", "estadoAnterior", "estadoNuevo", "usuario", "fecha", "comentario"},
        )

    def test_bitacora_solo_para_el_administrador(self):
        for usuario in (self.recepcionista, self.tecnico, self.usuario_cliente):
            with self.subTest(usuario=usuario.username):
                self.assertEqual(
                    self.como(usuario).get("/api/bitacora/").status_code, 403
                )
        self.assertEqual(self.como(None).get("/api/bitacora/").status_code, 401)

    def test_bitacora_con_filtros(self):
        primera = self.orden(Estado.DIAGNOSTICO)
        segunda = self.orden(Estado.RECIBIDO, cliente=self.otro_cliente)
        cliente = self.como(self.administrador)
        datos = cliente.get("/api/bitacora/").json()
        self.assertEqual(datos["total"], 3)
        self.assertEqual(
            set(datos["items"][0]),
            {
                "id",
                "folio",
                "estadoAnterior",
                "estadoNuevo",
                "usuario",
                "fecha",
                "comentario",
            },
        )
        fechas = [evento["fecha"] for evento in datos["items"]]
        self.assertEqual(fechas, sorted(fechas, reverse=True))
        casos = (
            ({"folio": segunda.folio}, 1),
            ({"estado": "diagnostico"}, 1),
            ({"usuario": self.tecnico.pk}, 1),
            ({"usuario": self.recepcionista.pk}, 2),
            ({"desde": hoy().isoformat(), "hasta": hoy().isoformat()}, None),
        )
        for parametros, total in casos:
            with self.subTest(parametros=parametros):
                respuesta = cliente.get("/api/bitacora/", parametros)
                self.assertEqual(respuesta.status_code, 200)
                if total is not None:
                    self.assertEqual(respuesta.json()["total"], total)
        self.assertEqual(primera.historial.count(), 2)

    def test_bitacora_con_rango_invalido_responde_400(self):
        respuesta = self.como(self.administrador).get(
            "/api/bitacora/", {"desde": "2026-12-10", "hasta": "2026-12-01"}
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("hasta", respuesta.json()["errores"])


class PruebaDelFlujoYLasConsultas(PruebaDeOrdenes):
    def test_cambiar_estado_valida_la_tabla_y_el_permiso(self):
        orden = self.orden(Estado.RECIBIDO)
        with self.assertRaises(TransicionInvalida):
            flujo.cambiar_estado(orden, Estado.ENTREGADO, self.administrador)
        with self.assertRaises(SinPermiso):
            flujo.cambiar_estado(orden, Estado.DIAGNOSTICO, self.recepcionista)
        orden.refresh_from_db()
        self.assertEqual(orden.estado, Estado.RECIBIDO)
        self.assertEqual(orden.historial.count(), 1)

    def test_cambiar_estado_escribe_un_registro_y_fija_la_entrega(self):
        orden = self.orden(Estado.TERMINADO)
        orden.metodo_pago = "efectivo"
        flujo.cambiar_estado(orden, Estado.ENTREGADO, self.recepcionista, "Listo")
        orden.refresh_from_db()
        self.assertIsNotNone(orden.fecha_entrega)
        ultimo = orden.historial.order_by("-id").first()
        self.assertEqual(
            (
                ultimo.estado_anterior,
                ultimo.estado_nuevo,
                ultimo.usuario,
                ultimo.comentario,
            ),
            (Estado.TERMINADO, Estado.ENTREGADO, self.recepcionista, "Listo"),
        )

    def test_la_tabla_de_transiciones_es_la_de_9_1(self):
        self.assertEqual(len(flujo.TRANSICIONES), 8)
        self.assertEqual(set(flujo.TRANSICIONES), set(flujo.ACCION_DE_TRANSICION))

    def test_ordenes_visibles_sin_rol_o_sin_sesion_no_ve_nada(self):
        self.orden()
        sin_rol = crear_usuario(None)
        self.assertEqual(ordenes_visibles(sin_rol).count(), 0)
        self.assertEqual(ordenes_visibles(None).count(), 0)
        self.assertEqual(ordenes_visibles(self.recepcionista).count(), 1)

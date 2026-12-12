"""Acceso a datos ajenos (IDOR): secciones 7.3, 12 y 15.7.

Lo ajeno responde igual que lo inexistente (404), para no revelar que existe.
"""

from apps.cuentas.tests.fabricas import crear_cliente_usuario
from apps.ordenes.models import Estado, HistorialEstado, OrdenServicio
from apps.ordenes.tests.fabricas import crear_calificacion, crear_evidencia

from .utilidades import PruebaTransversal, navegador

INEXISTENTE = 999999
# Acción -> estado en que sería válida para su dueño o técnico.
DEL_CLIENTE = {
    "aprobar": Estado.REVISION,
    "rechazar": Estado.REVISION,
    "calificar": Estado.ENTREGADO,
}
DEL_TECNICO = {
    "iniciarDiagnostico": Estado.RECIBIDO,
    "cotizar": Estado.DIAGNOSTICO,
    "marcarSinReparacion": Estado.DIAGNOSTICO,
    "terminar": Estado.ARREGLANDO,
    "subirEvidencia": Estado.RECIBIDO,
}
LECTURAS = ("", "historial/", "evidencias/")


def foto(orden):
    return (
        OrdenServicio.objects.filter(pk=orden.pk).values().get(),
        list(HistorialEstado.objects.filter(orden=orden).values()),
        orden.evidencias.count() if hasattr(orden, "evidencias") else None,
    )


class DatosAjenosTests(PruebaTransversal):
    def revisar_lecturas(self, usuario, orden):
        sesion = navegador(usuario)
        for sufijo in LECTURAS:
            with self.subTest(sufijo=sufijo):
                ajena = sesion.get(f"/api/ordenes/{orden.folio}/{sufijo}")
                nada = sesion.get(f"/api/ordenes/{INEXISTENTE}/{sufijo}")
                self.assertError(ajena, 404, "NO_ENCONTRADO")
                self.assertEqual(ajena.content, nada.content)

    def revisar_acciones(self, usuario, acciones):
        sesion = navegador(usuario)
        for accion, estado in acciones.items():
            with self.subTest(accion=accion):
                orden = self.orden(estado)
                antes = foto(orden)
                ajena = self.accion(sesion, accion, orden.folio)
                nada = self.accion(sesion, accion, INEXISTENTE)
                self.assertError(ajena, 404, "NO_ENCONTRADO")
                self.assertEqual(ajena.content, nada.content)
                self.assertEqual(foto(orden), antes)

    def test_cliente_no_lee_ordenes_de_otro(self):
        self.revisar_lecturas(self.usuario_ajeno, self.orden(Estado.ENTREGADO))

    def test_cliente_no_actua_en_ordenes_de_otro(self):
        self.revisar_acciones(self.usuario_ajeno, DEL_CLIENTE)

    def test_tecnico_no_lee_ordenes_no_asignadas(self):
        self.revisar_lecturas(self.otro_tecnico, self.orden(Estado.ARREGLANDO))

    def test_tecnico_no_actua_en_ordenes_no_asignadas(self):
        self.revisar_acciones(self.otro_tecnico, DEL_TECNICO)

    def test_tecnico_no_ve_ordenes_sin_tecnico(self):
        orden = self.orden()
        OrdenServicio.objects.filter(pk=orden.pk).update(tecnico=None)
        self.revisar_lecturas(self.tecnico, orden)

    def test_los_filtros_no_filtran_ordenes_ajenas(self):
        orden = self.orden()
        consultas = (
            "",
            f"?q={orden.folio}",
            f"?folio={orden.folio}",
            f"?cliente={self.cliente.pk}",
            f"?serie={orden.equipo.numero_serie}",
            f"?tecnico={self.tecnico.pk}",
            f"?q={self.cliente.nombre_completo}",
            "?estado=recibido&vencidas=1",
        )
        for usuario in (self.usuario_ajeno, self.otro_tecnico):
            for consulta in consultas:
                with self.subTest(rol=usuario.username, consulta=consulta):
                    datos = navegador(usuario).get(f"/api/ordenes/{consulta}").json()
                    self.assertEqual((datos["total"], datos["items"]), (0, []))

    def test_el_tecnico_no_ve_ordenes_ajenas_por_el_equipo(self):
        orden = self.orden()
        datos = (
            navegador(self.otro_tecnico)
            .get(f"/api/equipos/{orden.equipo_id}/ordenes/")
            .json()
        )
        self.assertEqual(datos["total"], 0)

    def test_el_tecnico_pierde_la_orden_al_reasignarla(self):
        orden = self.orden()
        sesion = navegador(self.tecnico)
        self.assertEqual(sesion.get(f"/api/ordenes/{orden.folio}/").status_code, 200)
        navegador(self.recepcionista).patch(
            f"/api/ordenes/{orden.folio}/",
            {"tecnico": self.otro_tecnico.pk},
            format="json",
        )
        self.assertEqual(sesion.get(f"/api/ordenes/{orden.folio}/").status_code, 404)

    def test_una_cuenta_de_cliente_sin_ficha_no_ve_nada(self):
        self.orden()
        sin_ficha = navegador(crear_cliente_usuario())
        self.assertEqual(sin_ficha.get("/api/ordenes/").json()["total"], 0)

    def test_el_dueno_ve_solo_lo_suyo(self):
        propia = self.orden(Estado.ENTREGADO)
        crear_evidencia(propia)
        crear_calificacion(propia)
        ajena = self.orden(cliente=self.cliente_ajeno)
        datos = navegador(self.usuario_cliente).get("/api/ordenes/").json()
        self.assertEqual([item["folio"] for item in datos["items"]], [propia.folio])
        self.assertNotIn(ajena.folio, [item["folio"] for item in datos["items"]])
        self.revisar_lecturas(self.usuario_cliente, ajena)

    def test_el_resumen_del_tecnico_no_trae_actividad_ajena(self):
        orden = self.orden(Estado.ARREGLANDO)
        propio = navegador(self.tecnico).get("/api/dashboard/resumen/").json()
        ajeno = navegador(self.otro_tecnico).get("/api/dashboard/resumen/").json()
        self.assertIn(str(orden.folio), str(propio["actividadReciente"]))
        self.assertEqual(ajeno["actividadReciente"], [])
        for indicador in ajeno["indicadores"]:
            self.assertIn(indicador["valor"], (0, None), indicador)

    def test_la_bitacora_global_y_de_seguridad_son_del_administrador(self):
        for usuario in (self.usuario_cliente, self.tecnico, self.recepcionista):
            for ruta in ("/api/bitacora/", "/api/auditoria/", "/api/usuarios/"):
                with self.subTest(usuario=usuario.username, ruta=ruta):
                    self.assertError(navegador(usuario).get(ruta), 403, "SIN_PERMISO")

    def test_acciones_permitidas_dice_lo_que_la_api_deja_hacer(self):
        """accionesPermitidas de cada persona, en cada estado, es exacta (5.5)."""
        personas = {**self.por_rol, "otroTecnico": self.otro_tecnico}
        todas = [
            *DEL_CLIENTE,
            *DEL_TECNICO,
            "editar",
            "entregar",
            "devolver",
            "registrarGarantia",
        ]
        for estado in Estado:
            for nombre, usuario in personas.items():
                sesion = navegador(usuario)
                for accion in todas:
                    with self.subTest(estado=estado, persona=nombre, accion=accion):
                        orden = self.orden(estado)
                        vista = sesion.get(f"/api/ordenes/{orden.folio}/")
                        ofrecida = (
                            vista.status_code == 200
                            and accion in vista.json()["accionesPermitidas"]
                        )
                        codigo = self.accion(sesion, accion, orden.folio).status_code
                        self.assertEqual(ofrecida, codigo < 300, codigo)

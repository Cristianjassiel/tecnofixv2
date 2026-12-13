"""Clientes y equipos: de quién es cada equipo (sección 10 y decisiones de QA-14)."""

from apps.clientes.models import Cliente, Equipo
from apps.clientes.tests.fabricas import crear_cliente, crear_equipo
from apps.cuentas.models import Usuario
from apps.ordenes.models import Estado
from apps.ordenes.tests.fabricas import crear_evidencia

from .utilidades import PruebaTransversal, navegador


class EquipoQueCambiaDeClienteTests(PruebaTransversal):
    """QA-14: con el equipo se irían sus órdenes y sus fotos al otro cliente."""

    def intentos(self, equipo, cliente):
        """PATCH solo con el cliente, PATCH con más campos y PUT completo."""
        completo = {
            "cliente": cliente.pk,
            "tipo": equipo.tipo,
            "marca": "Otra marca",
            "modelo": "Otro modelo",
            "numeroSerie": "OTRA-SERIE-1",
            "color": "Rojo",
        }
        return (
            ("patch", {"cliente": cliente.pk}),
            ("patch", {"cliente": str(cliente.pk), "color": "Rojo"}),
            ("put", completo),
        )

    def assertNoVe(self, usuario, orden):
        sesion = navegador(usuario)
        self.assertEqual(sesion.get("/api/ordenes/").json()["total"], 0)
        for sufijo in ("", "historial/", "evidencias/"):
            self.assertError(
                sesion.get(f"/api/ordenes/{orden.folio}/{sufijo}"),
                404,
                "NO_ENCONTRADO",
            )

    def test_qa14_con_ordenes_responde_409_y_nada_cambia(self):
        for estado in (Estado.RECIBIDO, Estado.ENTREGADO, Estado.DEVUELTO):
            orden = self.orden(estado)
            crear_evidencia(orden)
            ruta = f"/api/equipos/{orden.equipo_id}/"
            antes = Equipo.objects.filter(pk=orden.equipo_id).values().get()
            for usuario in (self.recepcionista, self.administrador):
                for metodo, datos in self.intentos(orden.equipo, self.cliente_ajeno):
                    with self.subTest(estado=estado, metodo=metodo, datos=datos):
                        respuesta = getattr(navegador(usuario), metodo)(
                            ruta, datos, format="json"
                        )
                        self.assertError(respuesta, 409, "CONFLICTO")
                        self.assertIn("equipo nuevo", respuesta.json()["mensaje"])
                        self.assertEqual(
                            Equipo.objects.filter(pk=orden.equipo_id).values().get(),
                            antes,
                        )
            self.assertNoVe(self.usuario_ajeno, orden)
            dueno = navegador(self.usuario_cliente)
            self.assertEqual(dueno.get(f"/api/ordenes/{orden.folio}/").status_code, 200)

    def test_qa14_una_orden_de_garantia_tambien_lo_impide(self):
        original = self.orden(Estado.ENTREGADO)
        sesion = navegador(self.recepcionista)
        garantia = sesion.post(
            f"/api/ordenes/{original.folio}/garantia/",
            {"fallaReportada": "Volvió a fallar.", "categoriaFalla": "pantalla"},
            format="json",
        ).json()
        respuesta = sesion.patch(
            f"/api/equipos/{garantia['equipo']['id']}/",
            {"cliente": self.cliente_ajeno.pk},
            format="json",
        )
        self.assertError(respuesta, 409, "CONFLICTO")

    def test_qa14_con_ordenes_lo_demas_si_se_edita(self):
        orden = self.orden()
        respuesta = navegador(self.recepcionista).patch(
            f"/api/equipos/{orden.equipo_id}/",
            {"cliente": self.cliente.pk, "color": "Azul"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.assertEqual(respuesta.json()["color"], "Azul")

    def test_qa14_sin_ordenes_se_permite(self):
        for numero in range(3):
            equipo = crear_equipo(self.cliente)
            metodo, datos = self.intentos(equipo, self.cliente_ajeno)[numero]
            with self.subTest(metodo=metodo, datos=datos):
                respuesta = getattr(navegador(self.recepcionista), metodo)(
                    f"/api/equipos/{equipo.pk}/", datos, format="json"
                )
                self.assertEqual(respuesta.status_code, 200, respuesta.content)
                equipo.refresh_from_db()
                self.assertEqual(equipo.cliente, self.cliente_ajeno)

    def test_qa14_el_panel_tampoco_lo_cambia(self):
        self.client.force_login(
            Usuario.objects.create_superuser("jefa", "jefa@example.com", "x")
        )
        orden = self.orden()
        sin_ordenes = crear_equipo(self.cliente)
        for equipo, esperado in (
            (orden.equipo, self.cliente),
            (sin_ordenes, self.cliente_ajeno),
        ):
            with self.subTest(con_ordenes=equipo == orden.equipo):
                respuesta = self.client.post(
                    f"/django-admin/clientes/equipo/{equipo.pk}/change/",
                    {
                        "cliente": self.cliente_ajeno.pk,
                        "tipo": equipo.tipo,
                        "marca": equipo.marca,
                        "modelo": equipo.modelo,
                        "numero_serie": equipo.numero_serie,
                        "color": "Verde",
                    },
                )
                self.assertEqual(respuesta.status_code, 302)
                equipo.refresh_from_db()
                # El color sí se guarda: el formulario llegó completo.
                self.assertEqual((equipo.cliente, equipo.color), (esperado, "Verde"))
        self.assertNoVe(self.usuario_ajeno, orden)


class NumeroDeSerieTests(PruebaTransversal):
    """Único por cliente, no en todo el taller (decisión de Cristian)."""

    def registrar(self, cliente, serie):
        return navegador(self.recepcionista).post(
            "/api/equipos/",
            {
                "cliente": cliente.pk,
                "tipo": "celular",
                "marca": "Samsung",
                "modelo": "Galaxy A54",
                "numeroSerie": serie,
            },
            format="json",
        )

    def assertSerieRepetida(self, respuesta):
        self.assertError(respuesta, 400, "VALIDACION")
        self.assertEqual(
            respuesta.json()["errores"],
            {"numeroSerie": "Este cliente ya tiene un equipo con ese número de serie."},
        )

    def test_la_misma_serie_en_otro_cliente_si_en_el_mismo_no(self):
        self.assertEqual(self.registrar(self.cliente, "ABC-123").status_code, 201)
        for serie in ("ABC-123", "abc-123", " abc-123 "):
            with self.subTest(serie=serie):
                self.assertSerieRepetida(self.registrar(self.cliente, serie))
        otro = self.registrar(self.cliente_ajeno, "abc-123")
        self.assertEqual(otro.status_code, 201, otro.content)
        self.assertEqual(otro.json()["numeroSerie"], "ABC-123")
        self.assertEqual(Equipo.objects.filter(numero_serie="ABC-123").count(), 2)

    def test_al_editar_se_compara_con_el_cliente_que_queda(self):
        self.registrar(self.cliente, "ABC-123")
        otro = self.registrar(self.cliente, "XYZ-789").json()["id"]
        ajeno = self.registrar(self.cliente_ajeno, "ABC-123").json()["id"]
        sesion = navegador(self.recepcionista)
        for equipo, datos in (
            (otro, {"numeroSerie": "abc-123"}),
            (ajeno, {"cliente": self.cliente.pk}),
        ):
            with self.subTest(datos=datos):
                self.assertSerieRepetida(
                    sesion.patch(f"/api/equipos/{equipo}/", datos, format="json")
                )

    def test_el_dueno_nuevo_no_ve_las_ordenes_del_anterior(self):
        """El aparato vendido: misma serie, otro cliente, historial aparte."""
        orden = self.orden(Estado.ENTREGADO)
        nuevo = self.registrar(self.cliente_ajeno, orden.equipo.numero_serie)
        self.assertEqual(nuevo.status_code, 201)
        self.assertEqual(nuevo.json()["numeroOrdenes"], 0)
        dueno_nuevo = navegador(self.usuario_ajeno)
        for consulta in ("", f"?serie={orden.equipo.numero_serie}"):
            datos = dueno_nuevo.get(f"/api/ordenes/{consulta}").json()
            self.assertEqual(datos["total"], 0)
        historial = navegador(self.recepcionista).get(
            f"/api/equipos/{nuevo.json()['id']}/ordenes/"
        )
        self.assertEqual(historial.json()["total"], 0)


class BorrarClientesTests(PruebaTransversal):
    """Un cliente con cuenta activa del portal no se borra (sección 10)."""

    def test_por_la_api(self):
        ruta = f"/api/clientes/{self.cliente.pk}/"
        sesion = navegador(self.administrador)
        respuesta = sesion.delete(ruta)
        self.assertError(respuesta, 409, "CONFLICTO")
        self.assertIn("cuenta", respuesta.json()["mensaje"])
        sesion.post(f"/api/usuarios/{self.usuario_cliente.pk}/desactivar/")
        self.assertEqual(sesion.delete(ruta).status_code, 204)
        # Los usuarios no se borran (6.3) y la cuenta suelta no ve nada.
        self.assertTrue(Usuario.objects.filter(pk=self.usuario_cliente.pk).exists())

    def test_por_el_panel(self):
        self.client.force_login(
            Usuario.objects.create_superuser("jefa", "jefa@example.com", "x")
        )
        self.client.post(
            f"/django-admin/clientes/cliente/{self.cliente.pk}/delete/", {"post": "yes"}
        )
        self.client.post(
            "/django-admin/clientes/cliente/",
            {
                "action": "delete_selected",
                "_selected_action": [self.cliente.pk],
                "post": "yes",
            },
        )
        self.assertTrue(Cliente.objects.filter(pk=self.cliente.pk).exists())


class FabricasTests(PruebaTransversal):
    def test_qa13_lo_que_crean_las_fabricas_cumple_el_contrato(self):
        """QA-13: ``navegador`` compara cada respuesta con ``openapi.yaml``, que
        exige el formato del nombre; y la API acepta de vuelta ese nombre."""
        sesion = navegador(self.administrador)
        for _ in range(30):
            cliente = crear_cliente(con_cuenta=True)
            ruta = f"/api/clientes/{cliente.pk}/"
            leido = sesion.get(ruta)
            self.assertEqual(leido.status_code, 200)
            nombre = leido.json()["nombreCompleto"]
            respuesta = sesion.patch(ruta, {"nombreCompleto": nombre}, format="json")
            self.assertEqual(respuesta.status_code, 200, respuesta.content)
            usuario = f"/api/usuarios/{cliente.usuario_id}/"
            leido = sesion.get(usuario).json()
            respuesta = sesion.patch(
                usuario,
                {"nombre": leido["nombre"], "apellidos": leido["apellidos"]},
                format="json",
            )
            self.assertEqual(respuesta.status_code, 200, respuesta.content)

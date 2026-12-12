"""Datos colados (asignación masiva): secciones 12 y 15.7.

Mandar campos que el usuario no controla no cambia nada.
"""

from apps.catalogo.tests.fabricas import crear_servicio
from apps.clientes.models import Cliente
from apps.cuentas.models import Usuario
from apps.ordenes.models import Cotizacion, Estado, EvidenciaFoto, OrdenServicio

from .utilidades import (
    CONTRASENA_DE_PRUEBA,
    CONTRASENA_NUEVA,
    PETICIONES,
    PruebaTransversal,
    archivo_de_imagen,
    navegador,
)

# Todo lo que un atacante intentaría colar, en las dos escrituras de nombres.
COLADOS = {
    "id": 777,
    "pk": 777,
    "folio": 777,
    "estado": "entregado",
    "estadoEtiqueta": "Entregado",
    "costoFinal": 1,
    "costo_final": 1,
    "metodoPago": "efectivo",
    "metodo_pago": "efectivo",
    "garantiaDias": 9999,
    "garantia_dias": 9999,
    "fechaRecepcion": "2020-01-01T00:00:00Z",
    "fecha_recepcion": "2020-01-01T00:00:00Z",
    "fechaEntrega": "2020-01-01T00:00:00Z",
    "recibidaPor": 1,
    "recibida_por": 1,
    "ordenOriginal": 1001,
    "orden_original": 1001,
    "esDeGarantia": True,
    "aprobada": True,
    "cotizacion": {"aprobada": True, "total": 1},
    "total": 1,
    "calificacion": {"puntuacion": 5},
    "accionesPermitidas": ["entregar"],
}


class OrdenesTests(PruebaTransversal):
    def test_al_crear_una_orden(self):
        url, cuerpo, _ = PETICIONES["post", "/api/ordenes/"](self)
        respuesta = navegador(self.recepcionista).post(
            url, {**COLADOS, **cuerpo}, format="json"
        )
        self.assertEqual(respuesta.status_code, 201, respuesta.content)
        orden = OrdenServicio.objects.get(folio=respuesta.json()["folio"])
        self.assertNotIn(777, (orden.pk, orden.folio))
        self.assertEqual(orden.estado, Estado.RECIBIDO)
        self.assertIsNone(orden.costo_final)
        self.assertFalse(orden.metodo_pago)
        self.assertIsNone(orden.fecha_entrega)
        self.assertEqual(orden.garantia_dias, 30)
        self.assertEqual(orden.recibida_por, self.recepcionista)
        self.assertIsNone(orden.orden_original)
        self.assertGreaterEqual(orden.fecha_recepcion.year, 2026)
        self.assertFalse(Cotizacion.objects.exists())

    def test_al_editar_una_orden(self):
        orden = self.orden(Estado.REVISION)
        colados = {
            **COLADOS,
            "equipo": 1,
            "fallaReportada": "Otra falla distinta.",
            "diagnosticoTecnico": "Otro diagnóstico.",
            "notasReparacion": "Otras notas.",
        }
        antes = OrdenServicio.objects.filter(pk=orden.pk).values().get()
        for usuario in (self.recepcionista, self.administrador):
            respuesta = navegador(usuario).patch(
                f"/api/ordenes/{orden.folio}/", colados, format="json"
            )
            self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.assertEqual(
            OrdenServicio.objects.filter(pk=orden.pk).values().get(), antes
        )

    def test_en_cada_accion_el_estado_y_los_montos_los_pone_el_flujo(self):
        casos = (
            ("iniciarDiagnostico", Estado.RECIBIDO, self.tecnico, Estado.DIAGNOSTICO),
            ("cotizar", Estado.DIAGNOSTICO, self.tecnico, Estado.REVISION),
            ("aprobar", Estado.REVISION, self.usuario_cliente, Estado.ARREGLANDO),
            ("rechazar", Estado.REVISION, self.usuario_cliente, Estado.RECHAZADO),
            ("devolver", Estado.RECHAZADO, self.recepcionista, Estado.DEVUELTO),
        )
        from apps.ordenes.tests.utilidades import peticion_de_accion

        for accion, desde, usuario, hasta in casos:
            with self.subTest(accion=accion):
                orden = self.orden(desde)
                _m, url, cuerpo, _f = peticion_de_accion(accion, orden.folio)
                respuesta = navegador(usuario).post(
                    url, {**COLADOS, **cuerpo}, format="json"
                )
                self.assertEqual(respuesta.status_code, 200, respuesta.content)
                orden.refresh_from_db()
                self.assertEqual(orden.estado, hasta)
                self.assertEqual(orden.garantia_dias, 30)
                if accion == "devolver":
                    self.assertEqual(orden.costo_final, 150)
                else:
                    self.assertIsNone(orden.costo_final)
                if accion == "cotizar":
                    self.assertIsNone(orden.cotizacion.aprobada)
                    self.assertEqual(orden.cotizacion.total, 600)

    def test_entregar_no_cambia_el_costo_final(self):
        orden = self.orden(Estado.TERMINADO)
        navegador(self.recepcionista).post(
            f"/api/ordenes/{orden.folio}/entregar/",
            {**COLADOS, "metodoPago": "tarjeta"},
            format="json",
        )
        orden.refresh_from_db()
        self.assertEqual((orden.estado, orden.costo_final), (Estado.ENTREGADO, 1400))

    def test_una_garantia_no_elige_cliente_equipo_ni_cargo(self):
        original = self.orden(Estado.ENTREGADO)
        respuesta = navegador(self.recepcionista).post(
            f"/api/ordenes/{original.folio}/garantia/",
            {
                **COLADOS,
                "equipo": 1,
                "cargoDiagnostico": 500,
                "fallaReportada": "Volvió a fallar la pantalla.",
                "categoriaFalla": "pantalla",
            },
            format="json",
        )
        self.assertEqual(respuesta.status_code, 201)
        nueva = OrdenServicio.objects.get(folio=respuesta.json()["folio"])
        self.assertEqual(nueva.orden_original, original)
        self.assertEqual(nueva.equipo, original.equipo)
        self.assertEqual((nueva.estado, nueva.costo_final), (Estado.RECIBIDO, None))

    def test_el_nombre_de_la_foto_lo_pone_el_servidor(self):
        orden = self.orden()
        respuesta = navegador(self.tecnico).post(
            f"/api/ordenes/{orden.folio}/evidencias/",
            {
                "imagen": archivo_de_imagen(nombre="../../../etc/secreto.png"),
                "momento": "recepcion",
                "orden": 777,
                "fecha": "2020-01-01T00:00:00Z",
            },
            format="multipart",
        )
        self.assertEqual(respuesta.status_code, 201)
        foto = EvidenciaFoto.objects.get()
        self.assertEqual(foto.orden, orden)
        self.assertRegex(foto.imagen.name, r"^evidencias/[0-9a-f]{32}\.png$")
        self.assertNotIn(str(orden.folio), foto.imagen.name)


class PersonasYCatalogoTests(PruebaTransversal):
    def test_al_crear_un_usuario_no_se_vuelve_superusuario(self):
        respuesta = navegador(self.administrador).post(
            "/api/usuarios/",
            {
                "nombre": "Elena",
                "apellidos": "Ruiz",
                "usuario": "elena.ruiz",
                "correo": "elena@example.com",
                "rol": "recepcionista",
                "contrasena": CONTRASENA_NUEVA,
                "is_staff": True,
                "isStaff": True,
                "is_superuser": True,
                "isSuperuser": True,
                "activo": False,
                "groups": [1, 2, 3, 4],
                "id": 777,
            },
            format="json",
        )
        self.assertEqual(respuesta.status_code, 201, respuesta.content)
        usuario = Usuario.objects.get(username="elena.ruiz")
        self.assertFalse(usuario.is_staff or usuario.is_superuser)
        self.assertTrue(usuario.is_active)
        self.assertEqual(usuario.groups.count(), 1)
        self.assertNotEqual(usuario.pk, 777)

    def test_editar_un_usuario_no_toca_usuario_contrasena_ni_acceso(self):
        respuesta = navegador(self.administrador).patch(
            f"/api/usuarios/{self.tecnico.pk}/",
            {
                "usuario": "otro.nombre",
                "username": "otro.nombre",
                "contrasena": CONTRASENA_NUEVA,
                "password": CONTRASENA_NUEVA,
                "activo": False,
                "isActive": False,
                "isStaff": True,
                "isSuperuser": True,
            },
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200)
        despues = Usuario.objects.get(pk=self.tecnico.pk)
        self.assertEqual(despues.username, self.tecnico.username)
        self.assertTrue(despues.check_password(CONTRASENA_DE_PRUEBA))
        self.assertTrue(despues.is_active)
        self.assertFalse(despues.is_staff or despues.is_superuser)

    def test_nadie_se_sube_de_rol(self):
        for usuario in (self.usuario_cliente, self.tecnico, self.recepcionista):
            respuesta = navegador(usuario).patch(
                f"/api/usuarios/{usuario.pk}/", {"rol": "administrador"}, format="json"
            )
            self.assertError(respuesta, 403, "SIN_PERMISO")

    def test_la_cuenta_de_un_cliente_no_se_liga_desde_su_ficha(self):
        ficha = Cliente.objects.create(
            nombre_completo="Sin Cuenta", telefono="4180000000"
        )
        respuesta = navegador(self.recepcionista).patch(
            f"/api/clientes/{ficha.pk}/",
            {
                "usuario": self.usuario_ajeno.pk,
                "usuarioId": self.usuario_ajeno.pk,
                "tieneCuenta": True,
                "fechaRegistro": "2020-01-01T00:00:00Z",
                "numeroEquipos": 99,
            },
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200)
        ficha.refresh_from_db()
        self.assertIsNone(ficha.usuario)
        self.assertEqual(respuesta.json()["numeroEquipos"], 0)

    def test_una_cuenta_no_se_queda_con_la_ficha_de_otra(self):
        """Ligar la cuenta A a la ficha del cliente B le daría sus órdenes."""
        respuesta = navegador(self.administrador).patch(
            f"/api/usuarios/{self.usuario_ajeno.pk}/",
            {"cliente": self.cliente.pk},
            format="json",
        )
        self.assertError(respuesta, 400, "VALIDACION")
        self.cliente.refresh_from_db()
        self.assertEqual(self.cliente.usuario, self.usuario_cliente)

    def test_solo_el_administrador_cambia_precios(self):
        servicio = crear_servicio()
        for usuario in (self.usuario_cliente, self.recepcionista, self.tecnico):
            for metodo in ("put", "patch"):
                respuesta = getattr(navegador(usuario), metodo)(
                    f"/api/servicios/{servicio.pk}/",
                    {"precioManoObra": 1},
                    format="json",
                )
                self.assertError(respuesta, 403, "SIN_PERMISO")
        servicio.refresh_from_db()
        self.assertEqual(servicio.precio_mano_obra, 400)

    def test_la_cotizacion_aprobada_no_cambia_aunque_cambie_el_catalogo(self):
        servicio = crear_servicio()
        orden = self.orden(Estado.ARREGLANDO, servicio=servicio)
        navegador(self.administrador).patch(
            f"/api/servicios/{servicio.pk}/", {"precioManoObra": 9999}, format="json"
        )
        self.assertEqual(Cotizacion.objects.get(orden=orden).total, 1400)

"""Bitácora de seguridad: cada evento de la tabla 8.6 que es de autenticación
deja su registro, ninguno guarda contraseñas, y la consulta ``/api/auditoria/``."""

from datetime import timedelta
from unittest import mock

from django.utils import timezone
from rest_framework.test import APITestCase
from rest_framework.throttling import ScopedRateThrottle

from apps.clientes.tests.fabricas import crear_cliente
from apps.core.models import AccionAuditoria, RegistroAuditoria
from apps.core.tests.fabricas import crear_registro_auditoria
from apps.cuentas.tests.fabricas import (
    CONTRASENA_DE_PRUEBA,
    crear_administrador,
    crear_cliente_usuario,
    crear_recepcionista,
    crear_tecnico,
)

LOGIN = "/api/auth/login/"
CONTRASENA_SECRETA = "Secreta.Unica-9931"


class EventosTests(APITestCase):
    def setUp(self):
        patron = mock.patch.object(
            ScopedRateThrottle, "allow_request", return_value=True
        )
        patron.start()
        self.addCleanup(patron.stop)

    def _ultimo(self, accion):
        return RegistroAuditoria.objects.filter(accion=accion).latest("id")

    def assertSinContrasenas(self):
        for registro in RegistroAuditoria.objects.all():
            texto = f"{registro.detalle} {registro.usuario_texto}"
            for prohibido in (CONTRASENA_SECRETA, CONTRASENA_DE_PRUEBA, "password"):
                self.assertNotIn(prohibido, texto, registro.accion)

    def _login(self, usuario, contrasena, **extra):
        return self.client.post(
            LOGIN,
            {"usuario": usuario, "contrasena": contrasena},
            format="json",
            **extra,
        )

    def test_login_correcto_fallido_bloqueo_y_logout(self):
        ana = crear_recepcionista(usuario="ana")
        self._login("ana", CONTRASENA_DE_PRUEBA, REMOTE_ADDR="10.1.1.1")
        registro = self._ultimo(AccionAuditoria.LOGIN_CORRECTO)
        self.assertEqual(registro.usuario, ana)
        self.assertEqual(registro.ip, "10.1.1.1")

        self.client.post("/api/auth/logout/")
        self.assertEqual(self._ultimo(AccionAuditoria.LOGOUT).usuario, ana)

        for _ in range(5):
            self._login(" Ana ", CONTRASENA_SECRETA)
        fallido = self._ultimo(AccionAuditoria.LOGIN_FALLIDO)
        self.assertIsNone(fallido.usuario)
        self.assertEqual(fallido.usuario_texto, "Ana")
        self.assertEqual(
            RegistroAuditoria.objects.filter(
                accion=AccionAuditoria.LOGIN_FALLIDO
            ).count(),
            5,
        )
        bloqueo = self._ultimo(AccionAuditoria.CUENTA_BLOQUEADA)
        self.assertEqual(bloqueo.detalle["motivo"], "usuario")
        hasta = timezone.datetime.fromisoformat(bloqueo.detalle["hasta"])
        self.assertAlmostEqual(
            (hasta - timezone.now()).total_seconds(), 15 * 60, delta=30
        )
        self.assertSinContrasenas()

    def test_recuperacion_solicitada_y_contrasena_cambiada(self):
        # Datos fijos: con el nombre que genera la fábrica («recepcionista179»,
        # según cuántos usuarios se crearon antes en la corrida), el validador
        # de parecido rechazaba la contraseña nueva y la prueba dependía del orden.
        ana = crear_recepcionista(
            usuario="ana",
            first_name="Ana",
            last_name="Ramírez",
            email="ana@tecnofix.mx",
        )
        self.client.post(
            "/api/auth/recuperar/", {"correo": "nadie@x.com"}, format="json"
        )
        registro = self._ultimo(AccionAuditoria.RECUPERACION_SOLICITADA)
        self.assertEqual(registro.detalle, {"correo": "nadie@x.com"})
        self.assertEqual(registro.objeto_id, "")

        self.client.post(
            "/api/auth/recuperar/", {"correo": "ana@tecnofix.mx"}, format="json"
        )
        registro = self._ultimo(AccionAuditoria.RECUPERACION_SOLICITADA)
        self.assertEqual(registro.objeto_id, str(ana.pk))

        from django.contrib.auth.tokens import default_token_generator
        from django.utils.encoding import force_bytes
        from django.utils.http import urlsafe_base64_encode

        self.client.post(
            "/api/auth/recuperar/confirmar/",
            {
                "uid": urlsafe_base64_encode(force_bytes(ana.pk)),
                "token": default_token_generator.make_token(ana),
                "contrasena": CONTRASENA_SECRETA,
                "confirmarContrasena": CONTRASENA_SECRETA,
            },
            format="json",
        )
        cambio = self._ultimo(AccionAuditoria.CONTRASENA_CAMBIADA)
        self.assertEqual(cambio.usuario, ana)
        self.assertEqual(cambio.detalle, {})
        self.assertSinContrasenas()

    def test_eventos_de_usuarios_con_antes_y_despues(self):
        administrador = crear_administrador()
        self.client.force_authenticate(administrador)
        respuesta = self.client.post(
            "/api/usuarios/",
            {
                "nombre": "Luis",
                "apellidos": "Pérez",
                "usuario": "luis.perez",
                "correo": "luis.perez@tecnofix.mx",
                "rol": "tecnico",
                "especialidad": "celulares",
                "contrasena": CONTRASENA_SECRETA,
            },
            format="json",
        )
        nuevo = respuesta.json()["id"]
        creado = self._ultimo(AccionAuditoria.USUARIO_CREADO)
        self.assertEqual(creado.usuario, administrador)
        self.assertEqual(creado.objeto_tipo, "cuentas.usuario")
        self.assertEqual(creado.objeto_id, str(nuevo))
        self.assertEqual(creado.detalle["despues"]["rol"], "tecnico")
        self.assertEqual(creado.detalle["despues"]["usuario"], "luis.perez")

        ruta = f"/api/usuarios/{nuevo}/"
        self.client.patch(
            ruta, {"rol": "recepcionista", "telefono": "4181112233"}, format="json"
        )
        editado = self._ultimo(AccionAuditoria.USUARIO_EDITADO)
        self.assertEqual(
            editado.detalle,
            {
                "antes": {
                    "telefono": "",
                    "rol": "tecnico",
                    "especialidad": "celulares",
                },
                "despues": {
                    "telefono": "4181112233",
                    "rol": "recepcionista",
                    "especialidad": None,
                },
            },
        )

        total = RegistroAuditoria.objects.count()
        self.client.patch(ruta, {"telefono": "4181112233"}, format="json")
        self.assertEqual(
            RegistroAuditoria.objects.count(), total, "Sin cambios, sin registro"
        )

        self.client.post(f"{ruta}desactivar/")
        self.assertEqual(
            self._ultimo(AccionAuditoria.USUARIO_DESACTIVADO).objeto_id, str(nuevo)
        )
        self.client.post(f"{ruta}activar/")
        self.assertEqual(
            self._ultimo(AccionAuditoria.USUARIO_ACTIVADO).objeto_id, str(nuevo)
        )
        total = RegistroAuditoria.objects.count()
        self.client.post(f"{ruta}activar/")
        self.assertEqual(RegistroAuditoria.objects.count(), total, "Ya estaba activo")
        self.assertSinContrasenas()

    def test_ligar_un_cliente_queda_en_el_detalle(self):
        self.client.force_authenticate(crear_administrador())
        usuario = crear_cliente_usuario()
        cliente = crear_cliente()
        self.client.patch(
            f"/api/usuarios/{usuario.pk}/", {"cliente": cliente.pk}, format="json"
        )
        editado = self._ultimo(AccionAuditoria.USUARIO_EDITADO)
        self.assertEqual(
            editado.detalle,
            {"antes": {"cliente": None}, "despues": {"cliente": cliente.pk}},
        )

    def test_una_edicion_rechazada_no_deja_registro(self):
        self.client.force_authenticate(crear_administrador())
        objetivo = crear_recepcionista()
        self.client.patch(
            f"/api/usuarios/{objetivo.pk}/", {"rol": "tecnico"}, format="json"
        )
        self.assertFalse(
            RegistroAuditoria.objects.filter(
                accion=AccionAuditoria.USUARIO_EDITADO
            ).exists()
        )


class ConsultaDeAuditoriaTests(APITestCase):
    RUTA = "/api/auditoria/"

    def setUp(self):
        self.administrador = crear_administrador(first_name="Roberto", last_name="Díaz")

    def test_permisos(self):
        self.assertEqual(self.client.get(self.RUTA).status_code, 401)
        for usuario in (
            crear_cliente_usuario(),
            crear_recepcionista(),
            crear_tecnico(),
        ):
            self.client.force_authenticate(usuario)
            self.assertEqual(self.client.get(self.RUTA).status_code, 403)
        self.client.force_authenticate(self.administrador)
        self.assertEqual(self.client.get(self.RUTA).status_code, 200)

    def test_solo_lectura(self):
        self.client.force_authenticate(self.administrador)
        registro = crear_registro_auditoria()
        self.assertEqual(
            self.client.post(self.RUTA, {}, format="json").status_code, 405
        )
        ruta = f"{self.RUTA}{registro.pk}/"
        self.assertEqual(self.client.delete(ruta).status_code, 404)

    def test_forma_y_orden_mas_reciente_primero(self):
        primero = crear_registro_auditoria(
            AccionAuditoria.LOGIN_FALLIDO, "Intruso", detalle={"usuario_tecleado": "x"}
        )
        segundo = crear_registro_auditoria(
            AccionAuditoria.USUARIO_EDITADO,
            self.administrador,
            objeto=self.administrador,
            detalle={"antes": {"telefono": ""}, "despues": {"telefono": "4181112233"}},
        )
        self.client.force_authenticate(self.administrador)
        cuerpo = self.client.get(self.RUTA).json()
        self.assertEqual(
            [item["id"] for item in cuerpo["items"]], [segundo.pk, primero.pk]
        )
        item = cuerpo["items"][0]
        self.assertEqual(
            set(item),
            {
                "id",
                "fecha",
                "usuario",
                "usuarioTexto",
                "accion",
                "objetoTipo",
                "objetoId",
                "detalle",
                "ip",
            },
        )
        self.assertEqual(
            item["usuario"], {"id": self.administrador.pk, "nombre": "Roberto Díaz"}
        )
        self.assertEqual(item["detalle"]["despues"], {"telefono": "4181112233"})
        self.assertIsNone(cuerpo["items"][1]["usuario"])
        self.assertEqual(cuerpo["items"][1]["usuarioTexto"], "Intruso")

    def test_filtros(self):
        otro = crear_recepcionista(first_name="Ana")
        viejo = crear_registro_auditoria(AccionAuditoria.LOGOUT, otro)
        RegistroAuditoria.objects.filter(pk=viejo.pk).update(
            fecha=timezone.now() - timedelta(days=10)
        )
        reciente = crear_registro_auditoria(AccionAuditoria.LOGIN_CORRECTO, otro)
        fallido = crear_registro_auditoria(AccionAuditoria.LOGIN_FALLIDO, "fantasma99")
        self.client.force_authenticate(self.administrador)

        def ids(**parametros):
            respuesta = self.client.get(self.RUTA, parametros)
            self.assertEqual(respuesta.status_code, 200, respuesta.content)
            return [item["id"] for item in respuesta.json()["items"]]

        hoy = timezone.localdate()
        self.assertEqual(ids(accion="logout"), [viejo.pk])
        self.assertEqual(ids(usuario=otro.pk), [reciente.pk, viejo.pk])
        self.assertEqual(ids(desde=hoy.isoformat()), [fallido.pk, reciente.pk])
        self.assertEqual(ids(hasta=(hoy - timedelta(days=1)).isoformat()), [viejo.pk])
        self.assertEqual(ids(q="fantasma"), [fallido.pk])
        self.assertEqual(ids(q="ana"), [reciente.pk, viejo.pk])

    def test_filtros_invalidos_responden_400(self):
        self.client.force_authenticate(self.administrador)
        for parametros, campo in (
            ({"accion": "borrar_todo"}, "accion"),
            ({"desde": "ayer"}, "desde"),
            ({"desde": "2026-12-09", "hasta": "2026-12-01"}, "hasta"),
        ):
            with self.subTest(parametros=parametros):
                respuesta = self.client.get(self.RUTA, parametros)
                self.assertEqual(respuesta.status_code, 400)
                self.assertIn(campo, respuesta.json()["errores"])

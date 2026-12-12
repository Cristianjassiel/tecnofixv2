"""La bitácora de seguridad registra los eventos de 8.6 y nunca una contraseña."""

import json
import re

from django.core import mail

from apps.catalogo.tests.fabricas import crear_servicio
from apps.core.models import AccionAuditoria, RegistroAuditoria
from apps.cuentas.tests.fabricas import crear_recepcionista

from .utilidades import (
    CONTRASENA_DE_PRUEBA,
    CONTRASENA_NUEVA,
    PruebaTransversal,
    iniciar_sesion,
    navegador,
)

EQUIVOCADA = "Clave.Equivocada.99"


class BitacoraDeSeguridadTests(PruebaTransversal):
    def nuevos(self):
        registros = list(RegistroAuditoria.objects.order_by("id"))[self.vistos :]
        self.vistos += len(registros)
        return registros

    def esperar(self, *acciones, usuario=None):
        registros = self.nuevos()
        self.assertEqual([r.accion for r in registros], list(acciones))
        for registro in registros:
            if usuario is not None:
                self.assertEqual(registro.usuario, usuario)
            self.assertEqual(registro.ip, "127.0.0.1")
        return registros

    def test_cada_evento_queda_con_su_autor(self):
        self.vistos = 0
        A = AccionAuditoria
        admin = navegador()
        iniciar_sesion(admin, self.administrador.username)
        self.esperar(A.LOGIN_CORRECTO, usuario=self.administrador)

        alta = admin.post(
            "/api/usuarios/",
            {
                "nombre": "Elena",
                "apellidos": "Ruiz",
                "usuario": "elena.ruiz",
                "correo": "elena@example.com",
                "rol": "recepcionista",
                "contrasena": CONTRASENA_NUEVA,
            },
            format="json",
        ).json()
        self.esperar(A.USUARIO_CREADO, usuario=self.administrador)
        ruta = f"/api/usuarios/{alta['id']}/"
        admin.patch(ruta, {"rol": "tecnico", "especialidad": "general"}, format="json")
        (registro,) = self.esperar(A.USUARIO_EDITADO, usuario=self.administrador)
        texto = json.dumps(registro.detalle)
        self.assertIn("recepcionista", texto)
        self.assertIn("tecnico", texto)
        self.assertEqual(registro.objeto_id, str(alta["id"]))
        admin.post(f"{ruta}desactivar/")
        self.esperar(A.USUARIO_DESACTIVADO, usuario=self.administrador)
        admin.post(f"{ruta}activar/")
        self.esperar(A.USUARIO_ACTIVADO, usuario=self.administrador)

        servicio = crear_servicio()
        ruta = f"/api/servicios/{servicio.pk}/"
        admin.patch(ruta, {"precioManoObra": 450}, format="json")
        (registro,) = self.esperar(A.PRECIO_CAMBIADO, usuario=self.administrador)
        texto = json.dumps(registro.detalle)
        self.assertIn("400", texto)
        self.assertIn("450", texto)
        admin.post(f"{ruta}desactivar/")
        self.esperar(A.SERVICIO_DESACTIVADO, usuario=self.administrador)
        admin.post(f"{ruta}activar/")
        self.esperar(A.SERVICIO_ACTIVADO, usuario=self.administrador)
        # Activar y desactivar por la edición normal también deja rastro.
        admin.patch(ruta, {"activo": False}, format="json")
        self.esperar(A.SERVICIO_DESACTIVADO, usuario=self.administrador)

        for formato in ("xlsx", "pdf"):
            admin.get(f"/api/reportes/ingresos/?formato={formato}")
            (registro,) = self.esperar(A.REPORTE_EXPORTADO, usuario=self.administrador)
            self.assertIn(formato, json.dumps(registro.detalle))
            self.assertIn("ingresos", json.dumps(registro.detalle))
        admin.get("/api/reportes/ingresos/")
        self.esperar()

        admin.post("/api/auth/logout/")
        self.esperar(A.LOGOUT, usuario=self.administrador)

        for _ in range(5):
            iniciar_sesion(navegador(), self.tecnico.username, EQUIVOCADA)
        self.esperar(*[A.LOGIN_FALLIDO] * 5, A.CUENTA_BLOQUEADA)
        navegador().post(
            "/api/auth/recuperar/", {"correo": self.tecnico.email}, format="json"
        )
        self.esperar(A.RECUPERACION_SOLICITADA)
        uid, token = re.search(
            r"/recuperar/([^/\s]+)/([^/\s]+)", mail.outbox[-1].body
        ).groups()
        navegador().post(
            "/api/auth/recuperar/confirmar/",
            {
                "uid": uid,
                "token": token,
                "contrasena": CONTRASENA_NUEVA,
                "confirmarContrasena": CONTRASENA_NUEVA,
            },
            format="json",
        )
        self.esperar(A.CONTRASENA_CAMBIADA, usuario=self.tecnico)

        todo = json.dumps(list(RegistroAuditoria.objects.values()), default=str)
        for secreto in (
            CONTRASENA_DE_PRUEBA,
            CONTRASENA_NUEVA,
            EQUIVOCADA,
            token,
            "md5$",
        ):
            self.assertNotIn(secreto, todo)
        self.assertEqual(
            set(RegistroAuditoria.objects.values_list("accion", flat=True)),
            set(AccionAuditoria.values),
        )

    def test_un_fallo_de_validacion_no_deja_un_evento_falso(self):
        sesion = navegador(self.administrador)
        repetida = crear_recepcionista()
        respuesta = sesion.patch(
            f"/api/usuarios/{self.tecnico.pk}/",
            {"correo": repetida.email, "telefono": "4181234567"},
            format="json",
        )
        self.assertError(respuesta, 400, "VALIDACION")
        self.assertFalse(RegistroAuditoria.objects.exists())

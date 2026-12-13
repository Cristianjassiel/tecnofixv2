"""Bloqueo de inicio de sesión y límite de peticiones (secciones 8.3 y 15.7)."""

import threading
from collections import Counter
from datetime import timedelta
from unittest import mock

from django.core.cache import cache, caches
from django.db import connections
from django.test import (
    Client,
    SimpleTestCase,
    TransactionTestCase,
    override_settings,
)
from django.utils import timezone
from rest_framework.throttling import (
    AnonRateThrottle,
    SimpleRateThrottle,
    UserRateThrottle,
)
from rest_framework.views import APIView

from apps.core.models import AccionAuditoria, RegistroAuditoria
from apps.cuentas.models import Usuario
from apps.cuentas.tests.fabricas import crear_administrador, crear_recepcionista
from config.settings import base

from .utilidades import (
    CONTRASENA_DE_PRUEBA,
    PruebaTransversal,
    SinRuido,
    iniciar_sesion,
    navegador,
)


def sin_limite_de_peticiones():
    """Deja solo el bloqueo: el límite de 10 por minuto taparía los 20 de la IP."""
    return mock.patch.dict(
        SimpleRateThrottle.THROTTLE_RATES, {"login": "10000/min", "anon": "10000/min"}
    )


def fallar(usuario, veces, ip="10.0.0.1", **extra):
    return [
        iniciar_sesion(navegador(), usuario, "equivocada", REMOTE_ADDR=ip, **extra)
        for _ in range(veces)
    ]


class BloqueoTests(PruebaTransversal):
    def test_al_quinto_fallo_se_bloquea_aunque_llegue_la_correcta(self):
        respuestas = fallar(self.tecnico.username, 5)
        self.assertEqual([r.status_code for r in respuestas], [401] * 4 + [429])
        correcta = iniciar_sesion(
            navegador(), self.tecnico.username, REMOTE_ADDR="10.0.0.2"
        )
        self.assertError(correcta, 429, "DEMASIADAS_SOLICITUDES")
        self.assertTrue(880 <= correcta.json()["reintentarEn"] <= 900)

    def test_dura_quince_minutos(self):
        fallar(self.tecnico.username, 5)
        ahora = timezone.now()
        for minutos, esperado in ((14.8, 429), (15.2, 200)):
            despues = ahora + timedelta(minutes=minutos)
            with (
                self.subTest(minutos=minutos),
                mock.patch("apps.cuentas.services.timezone.now", return_value=despues),
                mock.patch(
                    "django.core.cache.backends.db.tz_now", return_value=despues
                ),
            ):
                respuesta = iniciar_sesion(navegador(), self.tecnico.username)
                self.assertEqual(respuesta.status_code, esperado)

    def test_escribirlo_distinto_no_da_mas_intentos(self):
        """Mayúsculas, espacios o el correo cuentan como la misma cuenta."""
        nombre = self.tecnico.username
        variantes = (nombre, nombre.upper(), f" {nombre} ", self.tecnico.email)
        for texto in variantes:
            self.assertEqual(fallar(texto, 1)[0].status_code, 401)
        self.assertEqual(fallar(self.tecnico.email.upper(), 1)[0].status_code, 429)

    def test_cambiar_de_direccion_no_da_mas_intentos(self):
        for numero in range(4):
            fallar(self.tecnico.username, 1, ip=f"10.0.1.{numero}")
        self.assertEqual(
            fallar(self.tecnico.username, 1, ip="10.0.1.9")[0].status_code, 429
        )

    def test_entrar_bien_reinicia_el_contador(self):
        fallar(self.tecnico.username, 4)
        self.assertEqual(
            iniciar_sesion(navegador(), self.tecnico.username).status_code, 200
        )
        self.assertEqual(
            {r.status_code for r in fallar(self.tecnico.username, 4)}, {401}
        )

    def test_no_revela_si_el_usuario_existe(self):
        existe = fallar(self.tecnico.username, 5, ip="10.0.2.1")
        cache.clear()
        no_existe = fallar("nadie.existe", 5, ip="10.0.2.1")
        for una, otra in zip(existe, no_existe, strict=True):
            self.assertEqual(una.status_code, otra.status_code)
            if una.status_code == 401:
                self.assertEqual(una.content, otra.content)
                self.assertEqual(
                    una.json()["mensaje"], "Usuario o contraseña incorrectos."
                )

    def test_la_ip_se_bloquea_a_los_veinte(self):
        with sin_limite_de_peticiones():
            codigos = [
                fallar(f"nadie.{numero}", 1, ip="10.0.3.1")[0].status_code
                for numero in range(20)
            ]
            self.assertEqual(codigos, [401] * 19 + [429])
            misma = iniciar_sesion(
                navegador(), self.tecnico.username, REMOTE_ADDR="10.0.3.1"
            )
            otra = iniciar_sesion(
                navegador(), self.tecnico.username, REMOTE_ADDR="10.0.3.2"
            )
        self.assertEqual((misma.status_code, otra.status_code), (429, 200))

    def test_el_bloqueo_queda_en_la_bitacora(self):
        fallar(self.tecnico.username, 5)
        registro = RegistroAuditoria.objects.get(
            accion=AccionAuditoria.CUENTA_BLOQUEADA
        )
        self.assertIn("hasta", registro.detalle)
        self.assertEqual(
            RegistroAuditoria.objects.filter(
                accion=AccionAuditoria.LOGIN_FALLIDO
            ).count(),
            5,
        )


class DefectosDelBloqueoTests(PruebaTransversal):
    def test_qa01_una_cabecera_falsa_no_evita_el_bloqueo_por_ip(self):
        """QA-01: fuera del compose la IP es REMOTE_ADDR (8.6); el cliente no
        puede elegirla con X-Forwarded-For."""
        with sin_limite_de_peticiones():
            codigos = [
                fallar(
                    f"nadie.{n}", 1, "10.0.4.1", HTTP_X_FORWARDED_FOR=f"198.51.100.{n}"
                )[0].status_code
                for n in range(25)
            ]
        self.assertIn(429, codigos, "25 fallos desde una IP sin ningún bloqueo")

    def test_qa01_una_cabecera_falsa_no_evita_el_limite_de_peticiones(self):
        codigos = [
            fallar(f"nadie.{n}", 1, "10.0.4.1", HTTP_X_FORWARDED_FOR=f"198.51.100.{n}")[
                0
            ].status_code
            for n in range(12)
        ]
        self.assertIn(429, codigos, "12 intentos en un minuto desde una IP")

    def test_qa01_una_cabecera_falsa_no_cambia_la_ip_de_la_bitacora(self):
        fallar("nadie", 1, "10.0.4.1", HTTP_X_FORWARDED_FOR="198.51.100.7")
        registro = RegistroAuditoria.objects.get()
        self.assertEqual(registro.ip, "10.0.4.1")

    def test_qa03_el_panel_respeta_el_bloqueo_de_la_cuenta(self):
        """QA-03: una cuenta bloqueada no entra por /django-admin/."""
        Usuario.objects.create_superuser(
            "jefa", "jefa@example.com", CONTRASENA_DE_PRUEBA
        )
        self.assertEqual(fallar("jefa", 5)[-1].status_code, 429)
        panel = Client()
        panel.post(
            "/django-admin/login/",
            {"username": "jefa", "password": CONTRASENA_DE_PRUEBA},
        )
        self.assertNotIn(
            "sessionid", panel.cookies, "Entró al panel con la cuenta bloqueada"
        )

    def test_qa03_el_panel_se_bloquea_tras_los_fallos(self):
        Usuario.objects.create_superuser(
            "jefa", "jefa@example.com", CONTRASENA_DE_PRUEBA
        )
        panel = Client()
        for _ in range(30):
            panel.post("/django-admin/login/", {"username": "jefa", "password": "no"})
        panel.post(
            "/django-admin/login/",
            {"username": "jefa", "password": CONTRASENA_DE_PRUEBA},
        )
        self.assertNotIn(
            "sessionid", panel.cookies, "30 contraseñas probadas y luego entró"
        )

    def test_qa03_el_panel_deja_rastro_de_los_fallos(self):
        Usuario.objects.create_superuser(
            "jefa", "jefa@example.com", CONTRASENA_DE_PRUEBA
        )
        Client().post("/django-admin/login/", {"username": "jefa", "password": "no"})
        self.assertTrue(
            RegistroAuditoria.objects.filter(
                accion=AccionAuditoria.LOGIN_FALLIDO
            ).exists()
        )

    def test_qa19_sin_acceso_al_panel_queda_un_login_fallido(self):
        """QA-19: una contraseña correcta sin acceso al panel se rechaza y deja
        rastro, sin la contraseña; el contador del usuario se reinicia (8.6)."""
        usuario, ip = self.tecnico.username, "10.0.11.1"

        def entrar(contrasena):
            panel = Client()
            respuesta = panel.post(
                "/django-admin/login/",
                {"username": usuario, "password": contrasena},
                REMOTE_ADDR=ip,
            )
            self.assertEqual(respuesta.status_code, 200)
            self.assertNotIn("sessionid", panel.cookies)
            return [str(error) for error in respuesta.context["form"].errors["__all__"]]

        def registros():
            return RegistroAuditoria.objects.order_by("id")

        rechazo = entrar(CONTRASENA_DE_PRUEBA)
        registro = registros().get()
        self.assertEqual(
            (registro.accion, registro.usuario_texto, registro.ip, registro.detalle),
            (
                AccionAuditoria.LOGIN_FALLIDO,
                usuario,
                ip,
                {"usuario_tecleado": usuario, "origen": "panel"},
            ),
        )
        self.assertNotIn(CONTRASENA_DE_PRUEBA, str(registros().values().get()))
        # El mensaje no revela que la contraseña era buena.
        self.assertEqual(rechazo, entrar("equivocada"))

        # Con 4 fallos en el contador, la correcta lo deja en cero.
        for _ in range(3):
            entrar("equivocada")
        entrar(CONTRASENA_DE_PRUEBA)
        for _ in range(4):
            entrar("equivocada")
        self.assertEqual(
            set(registros().values_list("accion", flat=True)),
            {AccionAuditoria.LOGIN_FALLIDO},
        )
        entrar("equivocada")
        self.assertEqual(registros().last().accion, AccionAuditoria.CUENTA_BLOQUEADA)

    def test_qa03_los_fallos_del_panel_y_de_la_api_se_suman(self):
        Usuario.objects.create_superuser(
            "jefa", "jefa@example.com", CONTRASENA_DE_PRUEBA
        )
        panel = Client()
        for _ in range(3):
            panel.post("/django-admin/login/", {"username": "JEFA ", "password": "no"})
        codigos = [r.status_code for r in fallar("jefa", 2)]
        self.assertEqual(codigos, [401, 429])
        self.assertEqual(
            RegistroAuditoria.objects.filter(
                accion=AccionAuditoria.CUENTA_BLOQUEADA
            ).count(),
            1,
        )
        panel.post(
            "/django-admin/login/",
            {"username": "jefa", "password": CONTRASENA_DE_PRUEBA},
        )
        self.assertNotIn("sessionid", panel.cookies)

    def test_qa04_llenar_la_cache_no_quita_el_bloqueo(self):
        """QA-04: los fallos de otros usuarios no desbloquean una cuenta."""
        fallar(self.tecnico.username, 5, ip="10.0.5.1")
        for numero in range(300):
            fallar(f"relleno.{numero}", 1, ip=f"10.0.6.{numero // 10}")
        correcta = iniciar_sesion(
            navegador(), self.tecnico.username, REMOTE_ADDR="10.0.7.1"
        )
        self.assertEqual(
            correcta.status_code, 429, "La cuenta bloqueada entró antes de 15 minutos"
        )

    def test_qa04_tampoco_si_la_cache_pasa_de_su_maximo(self):
        """Con el máximo en 50 y el descarte real, los 60 fallos sí lo rebasan."""
        fallar(self.tecnico.username, 5, ip="10.0.5.1")
        self.assertEqual(
            base.CACHES["default"]["OPTIONS"]["CULL_FREQUENCY"],
            caches["default"]._cull_frequency,
        )
        with mock.patch.object(caches["default"], "_max_entries", 50):
            for numero in range(60):
                fallar(f"relleno.{numero}", 1, ip=f"10.0.6.{numero // 10}")
        correcta = iniciar_sesion(
            navegador(), self.tecnico.username, REMOTE_ADDR="10.0.7.1"
        )
        self.assertEqual(correcta.status_code, 429)

    def test_qa01_detras_del_proxy_vale_la_direccion_que_escribio(self):
        """Con la variable encendida (compose) cuenta la última, la del proxy."""
        with override_settings(CONFIAR_EN_X_FORWARDED_FOR=True):
            fallar("nadie", 1, "10.0.4.1", HTTP_X_FORWARDED_FOR="1.2.3.4, 198.51.100.7")
        self.assertEqual(RegistroAuditoria.objects.get().ip, "198.51.100.7")

    def test_qa20_entrar_bien_no_reinicia_el_contador_de_la_ip(self):
        """QA-20: 20 fallos desde una IP la bloquean aunque, entre ellos, alguien
        entre bien desde ahí. Ese acceso tampoco cuenta como fallo."""
        ip = "10.0.10.1"
        # Cada fallo usa otro usuario: ninguna cuenta llega a su propio bloqueo.
        with sin_limite_de_peticiones():
            codigos = [fallar(f"nadie.{n}", 1, ip=ip)[0].status_code for n in range(10)]
            buena = iniciar_sesion(
                navegador(), self.recepcionista.username, REMOTE_ADDR=ip
            )
            self.assertEqual(buena.status_code, 200)
            codigos += [
                fallar(f"nadie.{n}", 1, ip=ip)[0].status_code for n in range(10, 20)
            ]
            self.assertEqual(codigos, [401] * 19 + [429])
            # Es la IP la bloqueada: otra cuenta no entra desde ahí y sí desde otra.
            bloqueo = RegistroAuditoria.objects.get(
                accion=AccionAuditoria.CUENTA_BLOQUEADA
            )
            self.assertEqual((bloqueo.detalle["motivo"], bloqueo.ip), ("ip", ip))
            desde = [
                iniciar_sesion(
                    navegador(), self.tecnico.username, REMOTE_ADDR=direccion
                ).status_code
                for direccion in (ip, "10.0.10.2")
            ]
            self.assertEqual(desde, [429, 200])

    def test_qa20_los_accesos_correctos_no_bloquean_la_ip(self):
        """QA-20: entrar bien no ocupa lugar en el contador de la IP (8.3)."""
        ip = "10.0.10.3"
        with sin_limite_de_peticiones():
            codigos = [
                iniciar_sesion(
                    navegador(), self.recepcionista.username, REMOTE_ADDR=ip
                ).status_code
                for _ in range(25)
            ]
            self.assertEqual(codigos, [200] * 25)
            # Tampoco gastaron lugares: siguen haciendo falta 20 fallos.
            codigos = [fallar(f"nadie.{n}", 1, ip=ip)[0].status_code for n in range(20)]
            self.assertEqual(codigos, [401] * 19 + [429])


class IntentosSimultaneosTests(SinRuido, TransactionTestCase):
    # Sin esto, vaciar las tablas al terminar rompe las pruebas que siguen.
    serialized_rollback = True

    def a_la_vez(self, hilos, intento):
        """``intento(numero)`` desde cada hilo. Devuelve cuántos hubo de cada código."""
        codigos = []
        salida = threading.Barrier(hilos)

        def intentar(numero):
            try:
                salida.wait()
                codigos.append(intento(numero).status_code)
            finally:
                connections.close_all()

        tareas = [
            threading.Thread(target=intentar, args=(numero,)) for numero in range(hilos)
        ]
        for tarea in tareas:
            tarea.start()
        for tarea in tareas:
            tarea.join()
        self.assertEqual(len(codigos), hilos)
        return Counter(codigos)

    def test_qa02_los_intentos_simultaneos_no_dan_mas_de_cinco(self):
        """QA-02: cinco contraseñas como máximo, lleguen como lleguen."""
        victima = crear_administrador()
        codigos = self.a_la_vez(
            20, lambda n: fallar(victima.username, 1, ip=f"10.0.8.{n}")[0]
        )
        self.assertLessEqual(codigos[401], 5, f"Contraseñas evaluadas: {codigos}")
        correcta = iniciar_sesion(
            navegador(), victima.username, REMOTE_ADDR="10.0.8.99"
        )
        self.assertEqual(correcta.status_code, 429)

    def test_qa02_los_simultaneos_de_una_ip_no_dan_mas_de_veinte(self):
        with sin_limite_de_peticiones():
            codigos = self.a_la_vez(
                30, lambda n: fallar(f"nadie.{n}", 1, ip="10.0.9.1")[0]
            )
            self.assertLessEqual(codigos[401], 20, codigos)
            self.assertEqual(fallar("otro", 1, ip="10.0.9.1")[0].status_code, 429)

    def test_qa20_con_accesos_correctos_simultaneos_tampoco_pasan_de_veinte(self):
        """QA-20: liberar el lugar de un acceso correcto no regala intentos. La IP
        puede bloquearse un poco antes de los 20 (límite conocido), nunca después."""
        ip, buena = "10.0.9.2", crear_recepcionista().username

        def intento(numero):
            if numero % 3 == 0:
                iniciar_sesion(navegador(), buena, REMOTE_ADDR=ip)
            return fallar(f"nadie.{numero}", 1, ip=ip)[0]

        with sin_limite_de_peticiones():
            self.a_la_vez(40, intento)
            # Los que faltaran para el bloqueo, ahora de uno en uno.
            codigos = [fallar(f"otro.{n}", 1, ip=ip)[0].status_code for n in range(20)]
        self.assertEqual(codigos[-1], 429)
        # Cada contraseña equivocada que sí se revisó dejó un registro.
        revisadas = RegistroAuditoria.objects.filter(
            accion=AccionAuditoria.LOGIN_FALLIDO
        )
        self.assertLessEqual(revisadas.count(), 20)


class LimiteDePeticionesTests(PruebaTransversal):
    def test_diez_inicios_de_sesion_por_minuto(self):
        codigos = [fallar(f"nadie.{numero}", 1)[0].status_code for numero in range(10)]
        self.assertEqual(set(codigos), {401})
        respuesta = fallar("nadie.final", 1)[0]
        self.assertError(respuesta, 429, "DEMASIADAS_SOLICITUDES")
        self.assertTrue(1 <= respuesta.json()["reintentarEn"] <= 60)

    def test_cinco_recuperaciones_por_hora(self):
        def pedir():
            return navegador().post(
                "/api/auth/recuperar/", {"correo": "a@example.com"}, format="json"
            )

        self.assertEqual({pedir().status_code for _ in range(5)}, {204})
        respuesta = pedir()
        self.assertError(respuesta, 429, "DEMASIADAS_SOLICITUDES")
        self.assertTrue(60 < respuesta.json()["reintentarEn"] <= 3600)

    def test_el_limite_general_responde_con_el_tiempo_de_espera(self):
        with (
            mock.patch.object(
                APIView, "throttle_classes", [AnonRateThrottle, UserRateThrottle]
            ),
            mock.patch.dict(
                SimpleRateThrottle.THROTTLE_RATES, {"user": "3/min", "anon": "2/min"}
            ),
        ):
            for usuario, ruta, cuantas in (
                (crear_recepcionista(), "/api/ordenes/", 3),
                (None, "/api/auth/csrf/", 2),
            ):
                with self.subTest(ruta=ruta):
                    sesion = navegador(usuario)
                    for _ in range(cuantas):
                        self.assertLess(sesion.get(ruta).status_code, 300)
                    respuesta = sesion.get(ruta)
                    self.assertError(respuesta, 429, "DEMASIADAS_SOLICITUDES")
                    self.assertGreater(respuesta.json()["reintentarEn"], 0)
                    self.assertIn("Retry-After", respuesta.headers)


class ConfiguracionDeLimitesTests(SimpleTestCase):
    def test_las_tasas_reales(self):
        opciones = base.REST_FRAMEWORK
        self.assertEqual(opciones["DEFAULT_THROTTLE_RATES"]["login"], "10/min")
        self.assertIn(
            "rest_framework.throttling.UserRateThrottle",
            opciones["DEFAULT_THROTTLE_CLASSES"],
        )
        self.assertIn(
            "rest_framework.throttling.AnonRateThrottle",
            opciones["DEFAULT_THROTTLE_CLASSES"],
        )

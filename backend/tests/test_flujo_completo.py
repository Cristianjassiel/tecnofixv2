"""Un día del taller, de punta a punta y solo por la API (secciones 9 y 15.7)."""

from datetime import timedelta
from decimal import Decimal

from django.core.cache import cache
from django.utils import timezone

from apps.catalogo.tests.fabricas import crear_servicio
from apps.clientes.tests.fabricas import crear_equipo
from apps.ordenes.models import Estado, HistorialEstado, OrdenServicio

from .utilidades import (
    CONTRASENA_NUEVA,
    PruebaTransversal,
    archivo_de_imagen,
    con_token,
    iniciar_sesion,
    manana,
    navegador,
)

DIAGNOSTICO = "El módulo de pantalla está roto y hay que cambiarlo."


class Persona:
    """Alguien del taller con su navegador: entra con contraseña y token."""

    def __init__(self, prueba, usuario, **opciones):
        cache.clear()  # Aquí no se prueba el límite de peticiones.
        self.prueba = prueba
        self.navegador = navegador(enforce_csrf_checks=True)
        respuesta = iniciar_sesion(
            self.navegador, usuario, **opciones, **con_token(self.navegador)
        )
        prueba.assertEqual(respuesta.status_code, 200, respuesta.content)

    def leer(self, ruta):
        respuesta = self.navegador.get(f"/api/{ruta}")
        self.prueba.assertEqual(respuesta.status_code, 200, respuesta.content)
        return respuesta.json()

    def hacer(self, ruta, datos=None, estado=200, metodo="post", formato="json"):
        respuesta = getattr(self.navegador, metodo)(
            f"/api/{ruta}", datos or {}, format=formato, **con_token(self.navegador)
        )
        self.prueba.assertEqual(respuesta.status_code, estado, respuesta.content)
        return respuesta.json() if respuesta.content else None


class UnDiaEnElTallerTests(PruebaTransversal):
    def abrir_el_taller(self):
        admin = Persona(self, self.administrador.username)
        self.admin = admin
        base = {"apellidos": "Ruiz", "contrasena": CONTRASENA_NUEVA}
        for usuario, rol, extra in (
            ("ana.ruiz", "recepcionista", {}),
            ("luis.ruiz", "tecnico", {"especialidad": "celulares"}),
        ):
            admin.hacer(
                "usuarios/",
                {
                    **base,
                    **extra,
                    "nombre": "Persona",
                    "usuario": usuario,
                    "correo": f"{usuario}@example.com",
                    "rol": rol,
                },
                201,
            )
        self.ana = Persona(self, "ana.ruiz", contrasena=CONTRASENA_NUEVA)
        self.luis = Persona(self, "luis.ruiz@example.com", contrasena=CONTRASENA_NUEVA)
        ficha = self.ana.hacer(
            "clientes/",
            {"nombreCompleto": "María López", "telefono": "4181234567"},
            201,
        )
        self.equipo = self.ana.hacer(
            "equipos/",
            {
                "cliente": ficha["id"],
                "tipo": "celular",
                "marca": "Samsung",
                "modelo": "A54",
                "numeroSerie": "r58t90abcde",
            },
            201,
        )
        self.assertEqual(self.equipo["numeroSerie"], "R58T90ABCDE")
        admin.hacer(
            "usuarios/",
            {
                **base,
                "nombre": "María",
                "usuario": "maria.lopez",
                "correo": "maria@example.com",
                "rol": "cliente",
                "cliente": ficha["id"],
            },
            201,
        )
        self.maria = Persona(self, "maria.lopez", contrasena=CONTRASENA_NUEVA)
        self.id_luis = next(
            t["id"]
            for t in self.ana.leer("tecnicos/")["items"]
            if t["nombre"] == "Persona Ruiz"
        )

    def recibir(self):
        orden = self.ana.hacer(
            "ordenes/",
            {
                "equipo": self.equipo["id"],
                "tecnico": self.id_luis,
                "fallaReportada": "La pantalla tiene líneas verdes.",
                "categoriaFalla": "pantalla",
                "fechaEntregaEstimada": manana(),
            },
            201,
        )
        self.assertEqual(orden["estado"], "recibido")
        return orden["folio"]

    def test_de_la_recepcion_a_la_calificacion_y_la_garantia(self):
        self.abrir_el_taller()
        servicio = crear_servicio()
        folio = self.recibir()
        ruta = f"ordenes/{folio}/"
        foto = {"imagen": archivo_de_imagen(), "momento": "recepcion"}
        self.ana.hacer(f"{ruta}evidencias/", foto, 201, formato="multipart")

        # Nadie se salta pasos.
        self.luis.hacer(
            f"{ruta}terminar/",
            {"notasReparacion": "Todo quedó listo.", "costoFinal": 1},
            409,
        )
        self.ana.hacer(f"{ruta}entregar/", {"metodoPago": "efectivo"}, 409)
        self.maria.hacer(f"{ruta}aprobar/", estado=409)
        self.maria.hacer(f"{ruta}calificar/", {"puntuacion": 5}, 409)

        self.luis.hacer(f"{ruta}iniciar-diagnostico/")
        orden = self.luis.hacer(
            f"{ruta}cotizar/",
            {
                "diagnosticoTecnico": DIAGNOSTICO,
                "servicio": servicio.pk,
                "costoRefaccion": 850,
                "costoManoObra": 400,
                "cargoDiagnostico": 150,
            },
        )
        self.assertEqual(orden["cotizacion"]["total"], 1400)
        self.assertEqual(
            self.maria.leer(ruta)["accionesPermitidas"], ["aprobar", "rechazar"]
        )
        self.maria.hacer(f"{ruta}aprobar/")
        self.maria.hacer(f"{ruta}rechazar/", estado=409)
        self.luis.hacer(
            f"{ruta}terminar/",
            {"notasReparacion": "Se cambió la pantalla.", "costoFinal": 1400},
        )
        orden = self.ana.hacer(f"{ruta}entregar/", {"metodoPago": "tarjeta"})
        self.assertEqual(
            (orden["estado"], orden["costoFinal"], orden["enGarantia"]),
            ("entregado", 1400, True),
        )
        self.ana.hacer(ruta, {"prioridad": "urgente"}, 409, metodo="patch")
        self.maria.hacer(f"{ruta}calificar/", {"puntuacion": 6}, 400)
        orden = self.maria.hacer(
            f"{ruta}calificar/", {"puntuacion": 5, "comentario": "Excelente"}
        )
        self.assertEqual(orden["calificacion"]["puntuacion"], 5)
        self.maria.hacer(f"{ruta}calificar/", {"puntuacion": 1}, 409)

        eventos = self.maria.leer(f"{ruta}historial/")["items"]
        self.assertEqual(
            [e["estadoNuevo"] for e in reversed(eventos)],
            [
                "recibido",
                "diagnostico",
                "revision",
                "arreglando",
                "terminado",
                "entregado",
            ],
        )
        ingresos = self.admin.leer("reportes/ingresos/")
        self.assertIn("1400", str(ingresos))

        # Garantía: orden nueva, ligada y sin cargo de diagnóstico.
        falla = {"fallaReportada": "Volvió a fallar.", "categoriaFalla": "pantalla"}
        nueva = self.ana.hacer(f"{ruta}garantia/", falla, 201)
        self.assertEqual(
            (nueva["ordenOriginal"], nueva["esDeGarantia"], nueva["estado"]),
            (folio, True, "recibido"),
        )
        otra = f"ordenes/{nueva['folio']}/"
        self.ana.hacer(otra, {"tecnico": self.id_luis}, metodo="patch")
        self.luis.hacer(f"{otra}iniciar-diagnostico/")
        cotizada = self.luis.hacer(
            f"{otra}cotizar/",
            {
                "diagnosticoTecnico": DIAGNOSTICO,
                "costoRefaccion": 0,
                "costoManoObra": 0,
                "cargoDiagnostico": 500,
            },
        )
        self.assertEqual(cotizada["cotizacion"]["cargoDiagnostico"], 0)
        self.assertEqual(cotizada["cotizacion"]["total"], 0)

    def test_el_cliente_rechaza_y_se_devuelve_cobrando_el_diagnostico(self):
        self.abrir_el_taller()
        folio = self.recibir()
        ruta = f"ordenes/{folio}/"
        self.luis.hacer(f"{ruta}iniciar-diagnostico/")
        self.luis.hacer(
            f"{ruta}cotizar/",
            {
                "diagnosticoTecnico": DIAGNOSTICO,
                "costoRefaccion": 850,
                "costoManoObra": 400,
                "cargoDiagnostico": 150,
            },
        )
        self.maria.hacer(f"{ruta}rechazar/", {"comentario": "Está muy caro"})
        orden = self.ana.hacer(f"{ruta}devolver/", {"metodoPago": "efectivo"})
        self.assertEqual(
            (orden["estado"], orden["costoFinal"], orden["enGarantia"]),
            ("devuelto", 150, False),
        )
        falla = {"fallaReportada": "Volvió a fallar.", "categoriaFalla": "otro"}
        self.ana.hacer(f"{ruta}garantia/", falla, 409)
        self.maria.hacer(f"{ruta}calificar/", {"puntuacion": 3})

    def test_sin_reparacion_se_devuelve_sin_cobrar(self):
        self.abrir_el_taller()
        folio = self.recibir()
        ruta = f"ordenes/{folio}/"
        self.luis.hacer(f"{ruta}iniciar-diagnostico/")
        self.luis.hacer(f"{ruta}marcar-sin-reparacion/", {"comentario": ""}, 400)
        motivo = "La placa está dañada y no hay refacción."
        self.luis.hacer(f"{ruta}marcar-sin-reparacion/", {"comentario": motivo})
        orden = self.ana.hacer(f"{ruta}devolver/", {"metodoPago": "efectivo"})
        self.assertEqual((orden["estado"], orden["costoFinal"]), ("devuelto", 0))
        eventos = self.ana.leer(f"{ruta}historial/")["items"]
        self.assertIn(motivo, [evento["comentario"] for evento in eventos])


class ReglasDelNegocioTests(PruebaTransversal):
    """Abusos de las reglas de la sección 9 que cruzan módulos."""

    VALIDAS = {  # noqa: RUF012
        "iniciarDiagnostico": {Estado.RECIBIDO},
        "cotizar": {Estado.DIAGNOSTICO},
        "marcarSinReparacion": {Estado.DIAGNOSTICO},
        "terminar": {Estado.ARREGLANDO},
        "aprobar": {Estado.REVISION},
        "rechazar": {Estado.REVISION},
        "entregar": {Estado.TERMINADO},
        "devolver": {Estado.RECHAZADO},
        "calificar": {Estado.ENTREGADO, Estado.DEVUELTO},
        "registrarGarantia": {Estado.ENTREGADO},
    }

    def test_cada_accion_solo_desde_su_estado(self):
        quien = {
            "aprobar": self.usuario_cliente,
            "rechazar": self.usuario_cliente,
            "calificar": self.usuario_cliente,
            "entregar": self.recepcionista,
            "devolver": self.recepcionista,
            "registrarGarantia": self.recepcionista,
        }
        for accion, validos in self.VALIDAS.items():
            sesion = navegador(quien.get(accion, self.tecnico))
            for estado in Estado:
                with self.subTest(accion=accion, estado=estado):
                    orden = self.orden(estado)
                    pasos = HistorialEstado.objects.filter(orden=orden).count()
                    respuesta = self.accion(sesion, accion, orden.folio)
                    if estado in validos:
                        self.assertLess(respuesta.status_code, 300)
                    else:
                        self.assertError(respuesta, 409, "CONFLICTO")
                        orden.refresh_from_db()
                        self.assertEqual(orden.estado, estado)
                        self.assertEqual(
                            HistorialEstado.objects.filter(orden=orden).count(), pasos
                        )

    def test_la_garantia_vence(self):
        orden = self.orden(
            Estado.ENTREGADO,
            fecha_recepcion=timezone.now() - timedelta(days=60),
        )
        respuesta = self.accion(
            navegador(self.recepcionista), "registrarGarantia", orden.folio
        )
        self.assertError(respuesta, 409, "CONFLICTO")

    def test_no_se_asigna_a_quien_no_es_tecnico_activo(self):
        orden = self.orden()
        self.otro_tecnico.is_active = False
        self.otro_tecnico.save()
        for usuario in (
            self.otro_tecnico,
            self.recepcionista,
            self.usuario_cliente,
            self.administrador,
        ):
            with self.subTest(usuario=usuario.username):
                respuesta = navegador(self.recepcionista).patch(
                    f"/api/ordenes/{orden.folio}/",
                    {"tecnico": usuario.pk},
                    format="json",
                )
                self.assertError(respuesta, 400, "VALIDACION")

    def test_no_se_recibe_con_fecha_pasada_ni_servicio_ajeno(self):
        ayer = (timezone.localdate() - timedelta(days=1)).isoformat()
        respuesta = navegador(self.recepcionista).post(
            "/api/ordenes/",
            {
                "equipo": crear_equipo(self.cliente).pk,
                "fallaReportada": "No enciende desde ayer.",
                "categoriaFalla": "carga",
                "fechaEntregaEstimada": ayer,
            },
            format="json",
        )
        self.assertError(respuesta, 400, "VALIDACION")
        orden = self.orden(Estado.DIAGNOSTICO)
        for servicio in (
            crear_servicio(activo=False),
            crear_servicio(tipo_equipo="laptop"),
        ):
            respuesta = navegador(self.tecnico).post(
                f"/api/ordenes/{orden.folio}/cotizar/",
                {
                    "diagnosticoTecnico": DIAGNOSTICO,
                    "servicio": servicio.pk,
                    "costoRefaccion": 1,
                    "costoManoObra": 1,
                    "cargoDiagnostico": 1,
                },
                format="json",
            )
            self.assertError(respuesta, 400, "VALIDACION")

    def test_no_se_borra_lo_que_tiene_historia(self):
        orden = self.orden(Estado.ENTREGADO)
        sesion = navegador(self.administrador)
        for ruta in (f"equipos/{orden.equipo_id}/", f"clientes/{self.cliente.pk}/"):
            self.assertError(sesion.delete(f"/api/{ruta}"), 409, "CONFLICTO")
        self.assertTrue(OrdenServicio.objects.filter(pk=orden.pk).exists())

    def test_los_ingresos_cuentan_entregadas_y_devueltas_en_hora_local(self):
        """Lo cobrado a las 23:30 de hoy es de hoy, no de mañana (UTC)."""
        hoy = timezone.localtime().replace(hour=23, minute=30)
        for estado in (Estado.ENTREGADO, Estado.DEVUELTO):
            orden = self.orden(estado)
            OrdenServicio.objects.filter(pk=orden.pk).update(fecha_entrega=hoy)
        dia = timezone.localdate().isoformat()
        datos = navegador(self.administrador).get(
            f"/api/reportes/ingresos/?desde={dia}&hasta={dia}"
        )
        self.assertEqual(datos.status_code, 200)
        self.assertIn(Decimal(1550), self.numeros(datos.json()))

    def numeros(self, dato):
        if isinstance(dato, dict):
            return [n for v in dato.values() for n in self.numeros(v)]
        if isinstance(dato, list):
            return [n for v in dato for n in self.numeros(v)]
        return [Decimal(str(dato))] if isinstance(dato, int | float) else []

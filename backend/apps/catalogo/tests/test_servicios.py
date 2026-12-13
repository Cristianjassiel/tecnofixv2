"""Pruebas de /api/servicios/ (documento técnico, secciones 5.3, 7.2, 8.6 y 10)."""

from decimal import Decimal

from rest_framework.test import APITestCase

from apps.catalogo.models import Servicio, TipoEquipo
from apps.catalogo.tests.fabricas import crear_servicio
from apps.core.models import AccionAuditoria, RegistroAuditoria
from apps.cuentas.tests.fabricas import (
    crear_administrador,
    crear_cliente_usuario,
    crear_recepcionista,
    crear_tecnico,
)

RUTA = "/api/servicios/"


def ruta_de(servicio, accion=""):
    return f"{RUTA}{servicio.pk}/{accion + '/' if accion else ''}"


def datos_validos(**cambios):
    return {
        "nombre": "Cambio de pantalla",
        "tipoEquipo": "celular",
        "precioRefaccion": 850,
        "precioManoObra": 400,
        "activo": True,
        **cambios,
    }


class BaseServiciosTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.administrador = crear_administrador()
        cls.recepcionista = crear_recepcionista()
        cls.tecnico = crear_tecnico()
        cls.cliente = crear_cliente_usuario()

    def entrar(self, usuario):
        self.client.force_login(usuario)


class ListadoDeServiciosTests(BaseServiciosTests):
    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        cls.pantalla = crear_servicio(
            "Cambio de pantalla",
            tipo_equipo=TipoEquipo.CELULAR,
            precio_refaccion=Decimal("850.00"),
            precio_mano_obra=Decimal("400.00"),
        )
        cls.bateria = crear_servicio(
            "Cambio de batería",
            tipo_equipo=TipoEquipo.CELULAR,
            precio_refaccion=Decimal("450.00"),
            precio_mano_obra=Decimal("250.00"),
        )
        cls.teclado = crear_servicio(
            "Cambio de teclado",
            tipo_equipo=TipoEquipo.LAPTOP,
            precio_refaccion=Decimal("1200.00"),
            precio_mano_obra=Decimal("500.00"),
        )
        cls.limpieza = crear_servicio(
            "Limpieza interna",
            tipo_equipo=TipoEquipo.TABLET,
            precio_refaccion=Decimal("0.00"),
            precio_mano_obra=Decimal("300.00"),
            activo=False,
        )

    def nombres(self, respuesta):
        return [item["nombre"] for item in respuesta.data["items"]]

    def test_responde_la_forma_paginada_con_las_claves_en_camelcase(self):
        self.entrar(self.administrador)
        respuesta = self.client.get(RUTA)
        self.assertEqual(respuesta.status_code, 200)
        cuerpo = respuesta.json()
        self.assertEqual(set(cuerpo), {"items", "total", "pagina", "porPagina"})
        self.assertEqual(
            (cuerpo["total"], cuerpo["pagina"], cuerpo["porPagina"]), (4, 1, 20)
        )
        self.assertEqual(
            set(cuerpo["items"][0]),
            {
                "id",
                "nombre",
                "tipoEquipo",
                "precioRefaccion",
                "precioManoObra",
                "activo",
            },
        )
        pantalla = next(i for i in cuerpo["items"] if i["id"] == self.pantalla.pk)
        self.assertEqual(pantalla["precioRefaccion"], 850.0)
        self.assertEqual(pantalla["precioManoObra"], 400.0)

    def test_por_defecto_ordena_por_nombre(self):
        self.entrar(self.administrador)
        self.assertEqual(
            self.nombres(self.client.get(RUTA)),
            [
                "Cambio de batería",
                "Cambio de pantalla",
                "Cambio de teclado",
                "Limpieza interna",
            ],
        )

    def test_ordena_por_cada_campo_ordenable_en_los_dos_sentidos(self):
        self.entrar(self.administrador)
        casos = {
            "-nombre": [
                "Limpieza interna",
                "Cambio de teclado",
                "Cambio de pantalla",
                "Cambio de batería",
            ],
            "precioRefaccion": [
                "Limpieza interna",
                "Cambio de batería",
                "Cambio de pantalla",
                "Cambio de teclado",
            ],
            "-precioManoObra": [
                "Cambio de teclado",
                "Cambio de pantalla",
                "Limpieza interna",
                "Cambio de batería",
            ],
            # Empate en «celular»: se desempata por nombre.
            "tipoEquipo": [
                "Cambio de batería",
                "Cambio de pantalla",
                "Cambio de teclado",
                "Limpieza interna",
            ],
            "-tipoEquipo": [
                "Limpieza interna",
                "Cambio de teclado",
                "Cambio de batería",
                "Cambio de pantalla",
            ],
        }
        for orden, esperado in casos.items():
            with self.subTest(orden=orden):
                respuesta = self.client.get(RUTA, {"orden": orden})
                self.assertEqual(self.nombres(respuesta), esperado)

    def test_un_orden_que_no_existe_responde_400(self):
        self.entrar(self.administrador)
        respuesta = self.client.get(RUTA, {"orden": "precio"})
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(respuesta.json()["codigo"], "VALIDACION")
        self.assertIn("orden", respuesta.json()["errores"])

    def test_busca_en_el_nombre_sin_distinguir_mayusculas(self):
        self.entrar(self.administrador)
        respuesta = self.client.get(RUTA, {"q": "CAMBIO DE"})
        self.assertEqual(respuesta.data["total"], 3)
        respuesta = self.client.get(RUTA, {"q": "  pantalla "})
        self.assertEqual(self.nombres(respuesta), ["Cambio de pantalla"])

    def test_una_busqueda_de_mas_de_100_caracteres_responde_400(self):
        self.entrar(self.administrador)
        respuesta = self.client.get(RUTA, {"q": "a" * 101})
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("q", respuesta.json()["errores"])

    def test_filtra_por_tipo_de_equipo_en_camelcase(self):
        self.entrar(self.administrador)
        respuesta = self.client.get(RUTA, {"tipoEquipo": "laptop"})
        self.assertEqual(self.nombres(respuesta), ["Cambio de teclado"])

    def test_un_tipo_de_equipo_que_no_existe_responde_400_en_su_campo(self):
        self.entrar(self.administrador)
        respuesta = self.client.get(RUTA, {"tipoEquipo": "consola"})
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("tipoEquipo", respuesta.json()["errores"])

    def test_filtra_por_activo(self):
        self.entrar(self.administrador)
        self.assertEqual(
            self.nombres(self.client.get(RUTA, {"activo": "false"})),
            ["Limpieza interna"],
        )
        self.assertEqual(self.client.get(RUTA, {"activo": "true"}).data["total"], 3)

    def test_el_filtro_activo_acepta_true_false_1_y_0(self):
        self.entrar(self.administrador)
        for valor, total in (("true", 3), ("1", 3), ("false", 1), ("0", 1)):
            with self.subTest(activo=valor):
                respuesta = self.client.get(RUTA, {"activo": valor})
                self.assertEqual(respuesta.status_code, 200)
                self.assertEqual(respuesta.data["total"], total)
        self.assertEqual(
            self.nombres(self.client.get(RUTA, {"activo": "0"})),
            ["Limpieza interna"],
        )

    def test_el_filtro_activo_vacio_no_filtra(self):
        self.entrar(self.administrador)
        respuesta = self.client.get(RUTA, {"activo": ""})
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data["total"], 4)

    def test_un_valor_de_activo_no_valido_responde_400_en_su_campo(self):
        self.entrar(self.administrador)
        respuesta = self.client.get(RUTA, {"activo": "x"})
        self.assertEqual(respuesta.status_code, 400)
        cuerpo = respuesta.json()
        self.assertEqual(cuerpo["codigo"], "VALIDACION")
        self.assertEqual(
            cuerpo["errores"]["activo"], "Activo debe ser verdadero o falso."
        )

    def test_combina_busqueda_filtros_y_orden(self):
        self.entrar(self.administrador)
        respuesta = self.client.get(
            RUTA,
            {
                "q": "cambio",
                "tipoEquipo": "celular",
                "activo": "true",
                "orden": "-precioRefaccion",
            },
        )
        self.assertEqual(
            self.nombres(respuesta), ["Cambio de pantalla", "Cambio de batería"]
        )

    def test_pagina_con_pagina_y_por_pagina(self):
        self.entrar(self.administrador)
        respuesta = self.client.get(RUTA, {"pagina": 2, "porPagina": 3})
        self.assertEqual(respuesta.data["pagina"], 2)
        self.assertEqual(respuesta.data["porPagina"], 3)
        self.assertEqual(respuesta.data["total"], 4)
        self.assertEqual(self.nombres(respuesta), ["Limpieza interna"])

    def test_nunca_devuelve_mas_de_100_por_pagina(self):
        for numero in range(101):
            crear_servicio(f"Servicio masivo {numero:03d}")
        self.entrar(self.administrador)
        respuesta = self.client.get(RUTA, {"porPagina": 500})
        self.assertEqual(respuesta.data["porPagina"], 100)
        self.assertEqual(len(respuesta.data["items"]), 100)
        self.assertEqual(respuesta.data["total"], 105)

    def test_una_pagina_que_no_existe_responde_404(self):
        self.entrar(self.administrador)
        respuesta = self.client.get(RUTA, {"pagina": 9})
        self.assertEqual(respuesta.status_code, 404)
        self.assertEqual(respuesta.json()["codigo"], "NO_ENCONTRADO")

    def test_recepcion_ve_activos_e_inactivos(self):
        self.entrar(self.recepcionista)
        self.assertEqual(self.client.get(RUTA).data["total"], 4)

    def test_el_tecnico_solo_ve_los_activos(self):
        self.entrar(self.tecnico)
        respuesta = self.client.get(RUTA)
        self.assertEqual(respuesta.data["total"], 3)
        self.assertNotIn("Limpieza interna", self.nombres(respuesta))
        # Ni pidiéndolos con el filtro.
        self.assertEqual(self.client.get(RUTA, {"activo": "false"}).data["total"], 0)
        self.assertEqual(self.client.get(RUTA, {"activo": "0"}).data["total"], 0)
        self.assertEqual(self.client.get(RUTA, {"activo": "x"}).status_code, 400)

    def test_el_tecnico_recibe_404_al_pedir_un_servicio_inactivo(self):
        self.entrar(self.tecnico)
        self.assertEqual(self.client.get(ruta_de(self.limpieza)).status_code, 404)
        self.assertEqual(self.client.get(ruta_de(self.pantalla)).status_code, 200)

    def test_el_cliente_no_tiene_permiso_de_ver_el_catalogo(self):
        self.entrar(self.cliente)
        for ruta in (RUTA, ruta_de(self.pantalla)):
            with self.subTest(ruta=ruta):
                respuesta = self.client.get(ruta)
                self.assertEqual(respuesta.status_code, 403)
                self.assertEqual(respuesta.json()["codigo"], "SIN_PERMISO")

    def test_sin_sesion_responde_401(self):
        respuesta = self.client.get(RUTA)
        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(respuesta.json()["codigo"], "SESION_EXPIRADA")


class DetalleDeServicioTests(BaseServiciosTests):
    def test_devuelve_el_servicio(self):
        servicio = crear_servicio("Cambio de cámara", tipo_equipo=TipoEquipo.TABLET)
        self.entrar(self.recepcionista)
        respuesta = self.client.get(ruta_de(servicio))
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["tipoEquipo"], "tablet")

    def test_un_servicio_que_no_existe_responde_404(self):
        self.entrar(self.administrador)
        respuesta = self.client.get(f"{RUTA}999999/")
        self.assertEqual(respuesta.status_code, 404)
        self.assertEqual(respuesta.json()["codigo"], "NO_ENCONTRADO")


class AltaDeServicioTests(BaseServiciosTests):
    def test_el_administrador_crea_un_servicio(self):
        self.entrar(self.administrador)
        respuesta = self.client.post(RUTA, datos_validos(), format="json")
        self.assertEqual(respuesta.status_code, 201)
        cuerpo = respuesta.json()
        servicio = Servicio.objects.get(pk=cuerpo["id"])
        self.assertEqual(servicio.nombre, "Cambio de pantalla")
        self.assertEqual(servicio.precio_refaccion, Decimal("850.00"))
        self.assertEqual(cuerpo["precioManoObra"], 400.0)
        self.assertTrue(cuerpo["activo"])

    def test_activo_es_verdadero_por_defecto(self):
        self.entrar(self.administrador)
        datos = datos_validos()
        del datos["activo"]
        respuesta = self.client.post(RUTA, datos, format="json")
        self.assertEqual(respuesta.status_code, 201)
        self.assertTrue(respuesta.json()["activo"])

    def test_acepta_los_limites_0_y_100000_con_2_decimales(self):
        self.entrar(self.administrador)
        respuesta = self.client.post(
            RUTA,
            datos_validos(precioRefaccion=0, precioManoObra="100000.00", nombre="abc"),
            format="json",
        )
        self.assertEqual(respuesta.status_code, 201)

    def test_ignora_los_campos_de_solo_lectura_y_los_desconocidos(self):
        existente = crear_servicio()
        self.entrar(self.administrador)
        respuesta = self.client.post(
            RUTA,
            datos_validos(id=existente.pk, total=99, precio="1"),
            format="json",
        )
        self.assertEqual(respuesta.status_code, 201)
        self.assertNotEqual(respuesta.json()["id"], existente.pk)
        self.assertEqual(Servicio.objects.count(), 2)

    def test_recorta_los_espacios_del_nombre(self):
        self.entrar(self.administrador)
        respuesta = self.client.post(
            RUTA, datos_validos(nombre="  Cambio de puerto  "), format="json"
        )
        self.assertEqual(respuesta.json()["nombre"], "Cambio de puerto")

    def test_cada_campo_invalido_responde_400_con_su_mensaje_en_camelcase(self):
        self.entrar(self.administrador)
        casos = [
            ("nombre", "ab", "Nombre del servicio debe tener al menos 3 caracteres."),
            ("nombre", "   ", "Nombre del servicio es obligatorio."),
            (
                "nombre",
                "x" * 121,
                "Nombre del servicio debe tener como máximo 120 caracteres.",
            ),
            (
                "tipoEquipo",
                "consola",
                "Tipo de equipo debe ser celular, laptop o tablet.",
            ),
            (
                "precioRefaccion",
                -1,
                "Precio de refacción no puede ser menor que 0.",
            ),
            (
                "precioRefaccion",
                "100000.01",
                "Precio de refacción no puede ser mayor que 100,000.",
            ),
            (
                "precioManoObra",
                "1000000",
                "Precio de mano de obra no puede ser mayor que 100,000.",
            ),
            (
                "precioManoObra",
                "10.555",
                "Precio de mano de obra admite hasta 2 decimales.",
            ),
            ("precioManoObra", "diez", "Precio de mano de obra debe ser un número."),
            ("precioRefaccion", None, "Precio de refacción es obligatorio."),
            ("activo", "quizas", "Activo debe ser verdadero o falso."),
        ]
        for campo, valor, mensaje in casos:
            with self.subTest(campo=campo, valor=valor):
                respuesta = self.client.post(
                    RUTA, datos_validos(**{campo: valor}), format="json"
                )
                self.assertEqual(respuesta.status_code, 400)
                cuerpo = respuesta.json()
                self.assertEqual(cuerpo["codigo"], "VALIDACION")
                self.assertEqual(cuerpo["mensaje"], "Revisa los campos marcados.")
                self.assertEqual(cuerpo["errores"], {campo: mensaje})
        self.assertFalse(Servicio.objects.exists())

    def test_sin_datos_marca_cada_campo_obligatorio(self):
        self.entrar(self.administrador)
        respuesta = self.client.post(RUTA, {}, format="json")
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(
            respuesta.json()["errores"],
            {
                "nombre": "Nombre del servicio es obligatorio.",
                "tipoEquipo": "Tipo de equipo es obligatorio.",
                "precioRefaccion": "Precio de refacción es obligatorio.",
                "precioManoObra": "Precio de mano de obra es obligatorio.",
            },
        )

    def test_solo_el_administrador_crea_servicios(self):
        for usuario in (self.recepcionista, self.tecnico, self.cliente):
            with self.subTest(rol=usuario.username):
                self.entrar(usuario)
                respuesta = self.client.post(RUTA, datos_validos(), format="json")
                self.assertEqual(respuesta.status_code, 403)
                self.assertEqual(respuesta.json()["codigo"], "SIN_PERMISO")
        self.assertFalse(Servicio.objects.exists())

    def test_crear_no_deja_registro_de_auditoria(self):
        self.entrar(self.administrador)
        self.client.post(RUTA, datos_validos(), format="json")
        self.assertFalse(RegistroAuditoria.objects.exists())


class EdicionDeServicioTests(BaseServiciosTests):
    def setUp(self):
        self.servicio = crear_servicio(
            "Cambio de pantalla",
            precio_refaccion=Decimal("850.00"),
            precio_mano_obra=Decimal("400.00"),
        )

    def registros(self, accion=None):
        registros = RegistroAuditoria.objects.order_by("id")
        return registros.filter(accion=accion) if accion else registros

    def test_cambiar_un_precio_deja_precio_cambiado_con_antes_y_despues(self):
        self.entrar(self.administrador)
        respuesta = self.client.patch(
            ruta_de(self.servicio),
            {"precioRefaccion": "900.50"},
            format="json",
            REMOTE_ADDR="10.0.0.7",
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["precioRefaccion"], 900.5)
        registro = self.registros().get()
        self.assertEqual(registro.accion, AccionAuditoria.PRECIO_CAMBIADO)
        self.assertEqual(registro.usuario, self.administrador)
        self.assertEqual(registro.objeto_tipo, "catalogo.servicio")
        self.assertEqual(registro.objeto_id, str(self.servicio.pk))
        self.assertEqual(registro.ip, "10.0.0.7")
        self.assertEqual(
            registro.detalle,
            {
                "nombre": "Cambio de pantalla",
                "antes": {"precio_refaccion": "850.00", "precio_mano_obra": "400.00"},
                "despues": {
                    "precio_refaccion": "900.50",
                    "precio_mano_obra": "400.00",
                },
            },
        )

    def test_cambiar_solo_el_nombre_no_deja_registro(self):
        self.entrar(self.administrador)
        respuesta = self.client.patch(
            ruta_de(self.servicio),
            {"nombre": "Cambio de display", "precioManoObra": "400"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200)
        self.servicio.refresh_from_db()
        self.assertEqual(self.servicio.nombre, "Cambio de display")
        self.assertFalse(self.registros().exists())

    def test_desactivar_con_patch_deja_servicio_desactivado(self):
        self.entrar(self.administrador)
        self.client.patch(ruta_de(self.servicio), {"activo": False}, format="json")
        registro = self.registros().get()
        self.assertEqual(registro.accion, AccionAuditoria.SERVICIO_DESACTIVADO)
        self.assertEqual(registro.detalle["antes"], {"activo": True})
        self.assertEqual(registro.detalle["despues"], {"activo": False})

    def test_put_reemplaza_y_registra_precio_y_estado_por_separado(self):
        self.entrar(self.administrador)
        respuesta = self.client.put(
            ruta_de(self.servicio),
            datos_validos(
                nombre="Pantalla original",
                tipoEquipo="tablet",
                precioManoObra=450,
                activo=False,
            ),
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200)
        self.servicio.refresh_from_db()
        self.assertEqual(
            (
                self.servicio.nombre,
                self.servicio.tipo_equipo,
                self.servicio.precio_mano_obra,
                self.servicio.activo,
            ),
            ("Pantalla original", "tablet", Decimal("450.00"), False),
        )
        self.assertEqual(
            list(self.registros().values_list("accion", flat=True)),
            [AccionAuditoria.PRECIO_CAMBIADO, AccionAuditoria.SERVICIO_DESACTIVADO],
        )

    def test_put_exige_todos_los_campos(self):
        self.entrar(self.administrador)
        respuesta = self.client.put(
            ruta_de(self.servicio), {"nombre": "Otro nombre"}, format="json"
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("precioRefaccion", respuesta.json()["errores"])

    def test_editar_con_datos_invalidos_responde_400_y_no_cambia_nada(self):
        self.entrar(self.administrador)
        respuesta = self.client.patch(
            ruta_de(self.servicio), {"precioManoObra": -5}, format="json"
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(
            respuesta.json()["errores"],
            {"precioManoObra": "Precio de mano de obra no puede ser menor que 0."},
        )
        self.servicio.refresh_from_db()
        self.assertEqual(self.servicio.precio_mano_obra, Decimal("400.00"))
        self.assertFalse(self.registros().exists())

    def test_el_id_no_se_puede_cambiar(self):
        self.entrar(self.administrador)
        respuesta = self.client.patch(
            ruta_de(self.servicio), {"id": 777, "nombre": "Pantalla"}, format="json"
        )
        self.assertEqual(respuesta.json()["id"], self.servicio.pk)
        self.assertFalse(Servicio.objects.filter(pk=777).exists())

    def test_solo_el_administrador_edita(self):
        for usuario in (self.recepcionista, self.tecnico, self.cliente):
            for metodo in ("patch", "put"):
                with self.subTest(rol=usuario.username, metodo=metodo):
                    self.entrar(usuario)
                    respuesta = getattr(self.client, metodo)(
                        ruta_de(self.servicio),
                        datos_validos(precioRefaccion=1),
                        format="json",
                    )
                    self.assertEqual(respuesta.status_code, 403)
        self.servicio.refresh_from_db()
        self.assertEqual(self.servicio.precio_refaccion, Decimal("850.00"))
        self.assertFalse(self.registros().exists())

    def test_editar_un_servicio_que_no_existe_responde_404(self):
        self.entrar(self.administrador)
        respuesta = self.client.patch(f"{RUTA}999999/", {"nombre": "Otro"})
        self.assertEqual(respuesta.status_code, 404)


class ActivarYDesactivarTests(BaseServiciosTests):
    def setUp(self):
        self.servicio = crear_servicio("Cambio de batería")

    def test_desactivar_y_activar_responden_200_y_dejan_su_registro(self):
        self.entrar(self.administrador)

        respuesta = self.client.post(ruta_de(self.servicio, "desactivar"))
        self.assertEqual(respuesta.status_code, 200)
        self.assertFalse(respuesta.json()["activo"])
        self.servicio.refresh_from_db()
        self.assertFalse(self.servicio.activo)

        respuesta = self.client.post(ruta_de(self.servicio, "activar"))
        self.assertEqual(respuesta.status_code, 200)
        self.assertTrue(respuesta.json()["activo"])

        registros = list(RegistroAuditoria.objects.order_by("id"))
        self.assertEqual(
            [registro.accion for registro in registros],
            [AccionAuditoria.SERVICIO_DESACTIVADO, AccionAuditoria.SERVICIO_ACTIVADO],
        )
        self.assertEqual(
            registros[0].detalle,
            {
                "nombre": "Cambio de batería",
                "antes": {"activo": True},
                "despues": {"activo": False},
            },
        )
        self.assertEqual(registros[1].detalle["despues"], {"activo": True})
        for registro in registros:
            self.assertEqual(registro.usuario, self.administrador)
            self.assertEqual(registro.objeto_id, str(self.servicio.pk))

    def test_repetir_la_accion_no_cambia_nada_ni_deja_registro(self):
        self.entrar(self.administrador)
        respuesta = self.client.post(ruta_de(self.servicio, "activar"))
        self.assertEqual(respuesta.status_code, 200)
        self.assertTrue(respuesta.json()["activo"])
        self.assertFalse(RegistroAuditoria.objects.exists())

    def test_el_tecnico_deja_de_ver_un_servicio_desactivado(self):
        self.entrar(self.administrador)
        self.client.post(ruta_de(self.servicio, "desactivar"))
        self.entrar(self.tecnico)
        self.assertEqual(self.client.get(RUTA).data["total"], 0)

    def test_solo_el_administrador_activa_o_desactiva(self):
        for usuario in (self.recepcionista, self.tecnico, self.cliente):
            for accion in ("activar", "desactivar"):
                with self.subTest(rol=usuario.username, accion=accion):
                    self.entrar(usuario)
                    respuesta = self.client.post(ruta_de(self.servicio, accion))
                    self.assertEqual(respuesta.status_code, 403)
                    self.assertEqual(respuesta.json()["codigo"], "SIN_PERMISO")
        self.servicio.refresh_from_db()
        self.assertTrue(self.servicio.activo)
        self.assertFalse(RegistroAuditoria.objects.exists())

    def test_un_servicio_que_no_existe_responde_404(self):
        self.entrar(self.administrador)
        respuesta = self.client.post(f"{RUTA}999999/desactivar/")
        self.assertEqual(respuesta.status_code, 404)


class ServiciosSinBorradoTests(BaseServiciosTests):
    """Los servicios no tienen DELETE: se desactivan (sección 10).

    Regla de métodos: un método que no existe responde 405 con sesión y 401 sin
    sesión; una acción con ruta y sin permiso para el rol responde 403.
    """

    def test_delete_con_sesion_responde_405_y_el_servicio_sigue_ahi(self):
        servicio = crear_servicio()
        for usuario in (self.administrador, self.recepcionista):
            with self.subTest(rol=usuario.username):
                self.entrar(usuario)
                respuesta = self.client.delete(ruta_de(servicio))
                self.assertEqual(respuesta.status_code, 405)
                self.assertEqual(
                    respuesta.json(),
                    {
                        "mensaje": "Esta operación no está disponible en esta dirección.",
                        "codigo": "DESCONOCIDO",
                    },
                )
        servicio.refresh_from_db()
        self.assertTrue(servicio.activo)
        self.assertFalse(RegistroAuditoria.objects.exists())

    def test_delete_sin_sesion_responde_401(self):
        servicio = crear_servicio()
        respuesta = self.client.delete(ruta_de(servicio))
        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(respuesta.json()["codigo"], "SESION_EXPIRADA")
        self.assertTrue(Servicio.objects.filter(pk=servicio.pk).exists())

    def test_una_accion_con_ruta_y_sin_permiso_responde_403(self):
        servicio = crear_servicio()
        self.entrar(self.recepcionista)
        respuesta = self.client.post(ruta_de(servicio, "desactivar"))
        self.assertEqual(respuesta.status_code, 403)
        self.assertEqual(respuesta.json()["codigo"], "SIN_PERMISO")
        servicio.refresh_from_db()
        self.assertTrue(servicio.activo)

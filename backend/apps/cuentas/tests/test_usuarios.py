"""Gestión de usuarios del administrador y lista de técnicos (8.5)."""

from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APITestCase

from apps.clientes.tests.fabricas import crear_cliente
from apps.core.models import RegistroAuditoria
from apps.cuentas.filtros import MENSAJE_ACTIVO_INVALIDO
from apps.cuentas.models import Usuario, rol_de
from apps.cuentas.tests.fabricas import (
    CONTRASENA_DE_PRUEBA,
    crear_administrador,
    crear_cliente_usuario,
    crear_recepcionista,
    crear_tecnico,
    crear_usuario,
)
from apps.ordenes.models import Estado
from apps.ordenes.tests.fabricas import crear_orden

USUARIOS = "/api/usuarios/"
CAMPOS_DE_USUARIO = {
    "id",
    "nombre",
    "apellidos",
    "usuario",
    "correo",
    "telefono",
    "rol",
    "especialidad",
    "cliente",
    "activo",
}


def datos_nuevos(**cambios):
    return {
        "nombre": "Ana",
        "apellidos": "Ramírez Soto",
        "usuario": "ana.ramirez",
        "correo": "Ana.Ramirez@TecnoFix.mx",
        "telefono": "4181234567",
        "rol": "recepcionista",
        "contrasena": "Taller.Dolores-2026",
        **cambios,
    }


class PermisosDeUsuariosTests(APITestCase):
    """Solo el administrador gestiona usuarios; los demás roles reciben 403."""

    def setUp(self):
        self.objetivo = crear_recepcionista()

    def _peticiones(self):
        ruta = f"{USUARIOS}{self.objetivo.pk}/"
        return {
            "listar": lambda: self.client.get(USUARIOS),
            "crear": lambda: self.client.post(USUARIOS, datos_nuevos(), format="json"),
            "ver": lambda: self.client.get(ruta),
            "editar": lambda: self.client.patch(
                ruta, {"nombre": "Otro"}, format="json"
            ),
            "activar": lambda: self.client.post(f"{ruta}activar/"),
            "desactivar": lambda: self.client.post(f"{ruta}desactivar/"),
        }

    def test_sin_sesion_responden_401(self):
        for nombre, peticion in self._peticiones().items():
            with self.subTest(nombre):
                self.assertEqual(peticion().status_code, 401)

    def test_otros_roles_reciben_403(self):
        for usuario in (
            crear_cliente_usuario(),
            crear_recepcionista(),
            crear_tecnico(),
        ):
            self.client.force_authenticate(usuario)
            for nombre, peticion in self._peticiones().items():
                with self.subTest(rol=rol_de(usuario), endpoint=nombre):
                    respuesta = peticion()
                    self.assertEqual(respuesta.status_code, 403)
                    self.assertEqual(respuesta.json()["codigo"], "SIN_PERMISO")

    def test_el_administrador_puede_todo(self):
        self.client.force_authenticate(crear_administrador())
        esperados = {
            "listar": 200,
            "crear": 201,
            "ver": 200,
            "editar": 200,
            "activar": 200,
            "desactivar": 200,
        }
        for nombre, peticion in self._peticiones().items():
            with self.subTest(nombre):
                self.assertEqual(peticion().status_code, esperados[nombre])

    def test_put_y_delete_no_existen(self):
        """Con sesión, un método que la ruta no atiende es 405 en el formato único."""
        self.client.force_authenticate(crear_administrador())
        ruta = f"{USUARIOS}{self.objetivo.pk}/"
        for respuesta in (
            self.client.put(ruta, {}, format="json"),
            self.client.delete(ruta),
            self.client.delete(USUARIOS),
        ):
            self.assertEqual(respuesta.status_code, 405)
            self.assertEqual(
                respuesta.json(),
                {
                    "mensaje": "Esta operación no está disponible en esta dirección.",
                    "codigo": "DESCONOCIDO",
                },
            )
        self.assertTrue(Usuario.objects.filter(pk=self.objetivo.pk).exists())

    def test_delete_sin_sesion_responde_401(self):
        respuesta = self.client.delete(f"{USUARIOS}{self.objetivo.pk}/")
        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(
            respuesta.json(),
            {
                "mensaje": "Tu sesión terminó. Inicia sesión de nuevo.",
                "codigo": "SESION_EXPIRADA",
            },
        )
        self.assertTrue(Usuario.objects.filter(pk=self.objetivo.pk).exists())


class UsuariosTests(APITestCase):
    def setUp(self):
        self.administrador = crear_administrador(
            usuario="roberto", first_name="Roberto", last_name="Díaz"
        )
        self.client.force_authenticate(self.administrador)

    # -- Listado -----------------------------------------------------------

    def test_listado_paginado_sin_contrasena(self):
        crear_tecnico(first_name="Luis")
        respuesta = self.client.get(USUARIOS)
        self.assertEqual(respuesta.status_code, 200)
        cuerpo = respuesta.json()
        self.assertEqual(set(cuerpo), {"items", "total", "pagina", "porPagina"})
        self.assertEqual(cuerpo["total"], 2)
        for usuario in cuerpo["items"]:
            self.assertEqual(set(usuario), CAMPOS_DE_USUARIO)
        self.assertNotIn(b"password", respuesta.content)
        self.assertNotIn(b"contrasena", respuesta.content)

    def test_busqueda_y_filtros(self):
        crear_tecnico(first_name="Luis", last_name="Pérez", usuario="luis")
        crear_tecnico(first_name="Jorge", usuario="jorge", is_active=False)
        crear_recepcionista(first_name="Ana", email="ana@tecnofix.mx")
        crear_usuario(None, usuario="superusuario")  # Sin rol: no aparece.

        def usuarios(**parametros):
            cuerpo = self.client.get(USUARIOS, parametros).json()
            return sorted(usuario["usuario"] for usuario in cuerpo["items"])

        self.assertEqual(usuarios(q="pérez"), ["luis"])
        self.assertEqual(len(usuarios(q="ana@tecnofix")), 1)
        self.assertEqual(usuarios(rol="tecnico"), ["jorge", "luis"])
        self.assertEqual(usuarios(rol="tecnico", activo="false"), ["jorge"])
        self.assertNotIn("superusuario", usuarios())

    def test_qa15_el_filtro_activo_acepta_true_false_1_y_0(self):
        crear_tecnico(first_name="Jorge", usuario="jorge", is_active=False)

        def usuarios(activo):
            respuesta = self.client.get(USUARIOS, {"activo": activo})
            self.assertEqual(respuesta.status_code, 200)
            return sorted(usuario["usuario"] for usuario in respuesta.json()["items"])

        for valor in ("true", "1"):
            with self.subTest(valor=valor):
                self.assertEqual(usuarios(valor), ["roberto"])
        for valor in ("false", "0"):
            with self.subTest(valor=valor):
                self.assertEqual(usuarios(valor), ["jorge"])
        self.assertEqual(usuarios(""), ["jorge", "roberto"])

    def test_qa15_otro_valor_de_activo_responde_400(self):
        respuesta = self.client.get(USUARIOS, {"activo": "x"})
        self.assertEqual(respuesta.status_code, 400)
        cuerpo = respuesta.json()
        self.assertEqual(cuerpo["codigo"], "VALIDACION")
        self.assertEqual(
            cuerpo["errores"],
            {"activo": MENSAJE_ACTIVO_INVALIDO},
        )

    def test_orden_por_nombre_usuario_y_rol(self):
        crear_tecnico(first_name="Zoe", usuario="a.zoe")
        crear_cliente_usuario(first_name="Bruno", usuario="z.bruno")

        def nombres(orden):
            cuerpo = self.client.get(USUARIOS, {"orden": orden}).json()
            return [usuario["nombre"] for usuario in cuerpo["items"]]

        self.assertEqual(nombres("nombre"), ["Bruno", "Roberto", "Zoe"])
        self.assertEqual(nombres("-nombre"), ["Zoe", "Roberto", "Bruno"])
        self.assertEqual(nombres("usuario"), ["Zoe", "Roberto", "Bruno"])
        self.assertEqual(nombres("rol"), ["Roberto", "Bruno", "Zoe"])

    def test_filtro_invalido_responde_400(self):
        respuesta = self.client.get(USUARIOS, {"rol": "jefe"})
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("rol", respuesta.json()["errores"])

    # -- Crear -------------------------------------------------------------

    def test_crear_usuario(self):
        respuesta = self.client.post(USUARIOS, datos_nuevos(), format="json")
        self.assertEqual(respuesta.status_code, 201)
        cuerpo = respuesta.json()
        self.assertEqual(set(cuerpo), CAMPOS_DE_USUARIO)
        self.assertEqual(cuerpo["correo"], "ana.ramirez@tecnofix.mx")
        self.assertEqual(cuerpo["rol"], "recepcionista")
        self.assertIsNone(cuerpo["especialidad"])
        self.assertIsNone(cuerpo["cliente"])
        self.assertTrue(cuerpo["activo"])
        self.assertNotIn(b"Taller.Dolores-2026", respuesta.content)
        usuario = Usuario.objects.get(pk=cuerpo["id"])
        self.assertTrue(usuario.check_password("Taller.Dolores-2026"))
        self.assertEqual(usuario.groups.count(), 1)
        self.assertFalse(usuario.is_staff)

    def test_tecnico_exige_especialidad(self):
        respuesta = self.client.post(
            USUARIOS, datos_nuevos(rol="tecnico"), format="json"
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("especialidad", respuesta.json()["errores"])
        respuesta = self.client.post(
            USUARIOS,
            datos_nuevos(rol="tecnico", especialidad="celulares"),
            format="json",
        )
        self.assertEqual(respuesta.status_code, 201)
        self.assertEqual(respuesta.json()["especialidad"], "celulares")

    def test_especialidad_solo_para_tecnicos(self):
        respuesta = self.client.post(
            USUARIOS, datos_nuevos(especialidad="general"), format="json"
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("especialidad", respuesta.json()["errores"])

    def test_cliente_ligado_solo_con_rol_cliente(self):
        cliente = crear_cliente()
        respuesta = self.client.post(
            USUARIOS, datos_nuevos(cliente=cliente.pk), format="json"
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("cliente", respuesta.json()["errores"])

        respuesta = self.client.post(
            USUARIOS, datos_nuevos(rol="cliente", cliente=cliente.pk), format="json"
        )
        self.assertEqual(respuesta.status_code, 201)
        self.assertEqual(respuesta.json()["cliente"], cliente.pk)
        cliente.refresh_from_db()
        self.assertEqual(cliente.usuario_id, respuesta.json()["id"])

    def test_no_se_liga_un_cliente_que_ya_tiene_cuenta_o_no_existe(self):
        con_cuenta = crear_cliente(con_cuenta=True)
        for cliente_id in (con_cuenta.pk, 999999):
            respuesta = self.client.post(
                USUARIOS, datos_nuevos(rol="cliente", cliente=cliente_id), format="json"
            )
            self.assertEqual(respuesta.status_code, 400)
            self.assertIn("cliente", respuesta.json()["errores"])

    def test_usuario_y_correo_unicos(self):
        crear_recepcionista(usuario="ana.ramirez")
        respuesta = self.client.post(USUARIOS, datos_nuevos(), format="json")
        self.assertEqual(
            respuesta.json()["errores"],
            {"usuario": "Ya existe un usuario con ese nombre."},
        )
        crear_recepcionista(email="ANA.RAMIREZ@tecnofix.mx")
        respuesta = self.client.post(
            USUARIOS, datos_nuevos(usuario="otra.ana"), format="json"
        )
        self.assertEqual(
            respuesta.json()["errores"],
            {"correo": "Ya existe un usuario con ese correo."},
        )

    def test_limites_de_la_tabla_6_7(self):
        casos = {
            "nombre": ["A", "N" * 61, "Ana3"],
            "apellidos": ["R", "R" * 81],
            "usuario": ["an", "a" * 31, "Ana", "ana-ramirez"],
            "correo": ["no-es-correo"],
            "telefono": ["418123456", "41812345678", "418-123-45"],
            "rol": ["jefe"],
            "contrasena": ["corta1", "x" * 129],
        }
        for campo, valores in casos.items():
            for valor in valores:
                with self.subTest(campo=campo, valor=valor):
                    respuesta = self.client.post(
                        USUARIOS, datos_nuevos(**{campo: valor}), format="json"
                    )
                    self.assertEqual(respuesta.status_code, 400)
                    self.assertIn(campo, respuesta.json()["errores"])

    def test_telefono_solo_acepta_digitos_del_0_al_9(self):
        """QA-11: dígitos de otros alfabetos no cuentan como los 10 dígitos."""
        for valor in ("٤١٨١٢٣٤٥٦٧", "４１８１２３４５６７", "418123456٧"):
            with self.subTest(valor=valor):
                respuesta = self.client.post(
                    USUARIOS, datos_nuevos(telefono=valor), format="json"
                )
                self.assertEqual(respuesta.status_code, 400)
                self.assertIn("telefono", respuesta.json()["errores"])
        usuario = crear_recepcionista()
        respuesta = self.client.patch(
            f"{USUARIOS}{usuario.pk}/", {"telefono": "٤١٨١٢٣٤٥٦٧"}, format="json"
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("telefono", respuesta.json()["errores"])

    def test_telefono_es_opcional(self):
        datos = datos_nuevos()
        del datos["telefono"]
        respuesta = self.client.post(USUARIOS, datos, format="json")
        self.assertEqual(respuesta.status_code, 201)
        self.assertEqual(respuesta.json()["telefono"], "")

    def test_contrasena_inicial_pasa_por_los_validadores(self):
        for debil in ("12345678", "password", "ana.ramirez1"):
            with self.subTest(debil=debil):
                respuesta = self.client.post(
                    USUARIOS, datos_nuevos(contrasena=debil), format="json"
                )
                self.assertEqual(respuesta.status_code, 400)
                self.assertEqual(list(respuesta.json()["errores"]), ["contrasena"])
        self.assertFalse(Usuario.objects.filter(username="ana.ramirez").exists())

    # -- Ver y editar ------------------------------------------------------

    def test_ver_un_usuario_y_404_si_no_existe(self):
        tecnico = crear_tecnico()
        respuesta = self.client.get(f"{USUARIOS}{tecnico.pk}/")
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["rol"], "tecnico")
        self.assertEqual(self.client.get(f"{USUARIOS}999999/").status_code, 404)

    def test_editar_ignora_usuario_y_contrasena(self):
        objetivo = crear_recepcionista(usuario="ana")
        respuesta = self.client.patch(
            f"{USUARIOS}{objetivo.pk}/",
            {"nombre": "Anita", "usuario": "otra", "contrasena": "Nueva.Clave-2026"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200)
        objetivo.refresh_from_db()
        self.assertEqual(objetivo.first_name, "Anita")
        self.assertEqual(objetivo.username, "ana")
        self.assertTrue(objetivo.check_password(CONTRASENA_DE_PRUEBA))

    def test_cambiar_rol_deja_exactamente_un_grupo_y_ajusta_extras(self):
        objetivo = crear_recepcionista()
        ruta = f"{USUARIOS}{objetivo.pk}/"
        sin_especialidad = self.client.patch(ruta, {"rol": "tecnico"}, format="json")
        self.assertEqual(sin_especialidad.status_code, 400)

        respuesta = self.client.patch(
            ruta, {"rol": "tecnico", "especialidad": "general"}, format="json"
        )
        self.assertEqual(respuesta.json()["rol"], "tecnico")
        self.assertEqual(objetivo.groups.count(), 1)

        respuesta = self.client.patch(ruta, {"rol": "recepcionista"}, format="json")
        self.assertEqual(respuesta.json()["rol"], "recepcionista")
        self.assertIsNone(respuesta.json()["especialidad"])

    def test_cambiar_de_cliente_a_otro_rol_lo_desliga(self):
        cliente = crear_cliente(con_cuenta=True)
        ruta = f"{USUARIOS}{cliente.usuario_id}/"
        self.assertEqual(self.client.get(ruta).json()["cliente"], cliente.pk)
        respuesta = self.client.patch(ruta, {"rol": "recepcionista"}, format="json")
        self.assertEqual(respuesta.status_code, 200)
        self.assertIsNone(respuesta.json()["cliente"])
        cliente.refresh_from_db()
        self.assertIsNone(cliente.usuario_id)

    def test_cambiar_el_cliente_ligado(self):
        primero = crear_cliente(con_cuenta=True)
        segundo = crear_cliente()
        ruta = f"{USUARIOS}{primero.usuario_id}/"
        respuesta = self.client.patch(ruta, {"cliente": segundo.pk}, format="json")
        self.assertEqual(respuesta.json()["cliente"], segundo.pk)
        primero.refresh_from_db()
        self.assertIsNone(primero.usuario_id)
        respuesta = self.client.patch(ruta, {"cliente": None}, format="json")
        self.assertIsNone(respuesta.json()["cliente"])

    def test_editar_correo_repetido_responde_400(self):
        crear_recepcionista(email="ocupado@tecnofix.mx")
        objetivo = crear_recepcionista()
        respuesta = self.client.patch(
            f"{USUARIOS}{objetivo.pk}/",
            {"correo": "OCUPADO@tecnofix.mx"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("correo", respuesta.json()["errores"])

    # -- Activar y desactivar ---------------------------------------------

    def test_desactivar_y_activar(self):
        objetivo = crear_recepcionista()
        ruta = f"{USUARIOS}{objetivo.pk}/"
        respuesta = self.client.post(f"{ruta}desactivar/")
        self.assertEqual(respuesta.status_code, 200)
        self.assertFalse(respuesta.json()["activo"])
        respuesta = self.client.post(f"{ruta}activar/")
        self.assertTrue(respuesta.json()["activo"])

    def test_el_administrador_no_puede_desactivarse_a_si_mismo(self):
        respuesta = self.client.post(f"{USUARIOS}{self.administrador.pk}/desactivar/")
        self.assertEqual(respuesta.status_code, 409)
        self.assertEqual(
            respuesta.json(),
            {
                "mensaje": "No puedes desactivar tu propia cuenta.",
                "codigo": "CONFLICTO",
            },
        )
        self.administrador.refresh_from_db()
        self.assertTrue(self.administrador.is_active)

    def test_el_administrador_no_puede_cambiarse_su_propio_rol(self):
        ruta = f"{USUARIOS}{self.administrador.pk}/"
        total = RegistroAuditoria.objects.count()
        respuesta = self.client.patch(
            ruta, {"rol": "recepcionista", "telefono": "4181112233"}, format="json"
        )
        self.assertEqual(respuesta.status_code, 409)
        self.assertEqual(
            respuesta.json(),
            {
                "mensaje": (
                    "No puedes cambiar tu propio rol. "
                    "Pide a otro administrador que lo haga."
                ),
                "codigo": "CONFLICTO",
            },
        )
        self.administrador.refresh_from_db()
        self.assertEqual(rol_de(self.administrador), "administrador")
        self.assertEqual(self.administrador.telefono, "")
        self.assertEqual(RegistroAuditoria.objects.count(), total)

    def test_el_administrador_puede_mandar_su_mismo_rol(self):
        respuesta = self.client.patch(
            f"{USUARIOS}{self.administrador.pk}/",
            {"rol": "administrador", "nombre": "Beto"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["rol"], "administrador")
        self.assertEqual(respuesta.json()["nombre"], "Beto")

    def test_el_administrador_cambia_el_rol_de_otro_usuario(self):
        otro = crear_administrador()
        respuesta = self.client.patch(
            f"{USUARIOS}{otro.pk}/", {"rol": "recepcionista"}, format="json"
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json()["rol"], "recepcionista")

    def test_activar_o_desactivar_un_inexistente_responde_404(self):
        for accion in ("activar", "desactivar"):
            respuesta = self.client.post(f"{USUARIOS}999999/{accion}/")
            self.assertEqual(respuesta.status_code, 404)

    def test_ninguna_respuesta_de_usuarios_lleva_la_contrasena(self):
        objetivo = crear_recepcionista()
        ruta = f"{USUARIOS}{objetivo.pk}/"
        respuestas = [
            self.client.get(USUARIOS),
            self.client.get(ruta),
            self.client.post(USUARIOS, datos_nuevos(), format="json"),
            self.client.patch(ruta, {"nombre": "Otra"}, format="json"),
            self.client.post(f"{ruta}desactivar/"),
            self.client.post(f"{ruta}activar/"),
        ]
        for respuesta in respuestas:
            self.assertLess(respuesta.status_code, 300)
            self.assertNotIn(b"password", respuesta.content)
            self.assertNotIn(b"contrasena", respuesta.content)
            self.assertNotIn(b"md5$", respuesta.content)


class TecnicosTests(APITestCase):
    def test_permisos(self):
        self.assertEqual(self.client.get("/api/tecnicos/").status_code, 401)
        for usuario, esperado in (
            (crear_cliente_usuario(), 403),
            (crear_tecnico(), 403),
            (crear_recepcionista(), 200),
            (crear_administrador(), 200),
        ):
            self.client.force_authenticate(usuario)
            with self.subTest(rol=rol_de(usuario)):
                self.assertEqual(
                    self.client.get("/api/tecnicos/").status_code, esperado
                )

    def test_solo_activos_con_sus_ordenes_abiertas(self):
        luis = crear_tecnico(
            first_name="Luis", last_name="Pérez", especialidad="celulares"
        )
        jorge = crear_tecnico(first_name="Jorge", especialidad="laptops_tablets")
        crear_tecnico(first_name="Inactivo", is_active=False)
        for estado in (Estado.RECIBIDO, Estado.DIAGNOSTICO, Estado.TERMINADO):
            crear_orden(estado, tecnico=luis)
        crear_orden(Estado.ENTREGADO, tecnico=luis)
        crear_orden(Estado.DEVUELTO, tecnico=luis)
        crear_orden(Estado.ENTREGADO, tecnico=jorge)

        self.client.force_authenticate(crear_recepcionista())
        with CaptureQueriesContext(connection) as consultas:
            respuesta = self.client.get("/api/tecnicos/")
        self.assertEqual(respuesta.status_code, 200)
        cuerpo = respuesta.json()
        self.assertEqual(set(cuerpo), {"items", "total", "pagina", "porPagina"})
        self.assertEqual(
            cuerpo["items"],
            [
                {
                    "id": jorge.pk,
                    "nombre": jorge.get_full_name(),
                    "especialidad": "laptops_tablets",
                    "ordenesAbiertas": 0,
                },
                {
                    "id": luis.pk,
                    "nombre": "Luis Pérez",
                    "especialidad": "celulares",
                    "ordenesAbiertas": 3,
                },
            ],
        )
        self._sin_consultas_por_tecnico(len(consultas))

    def _sin_consultas_por_tecnico(self, consultas_con_dos):
        """Con más técnicos no hay más consultas: las órdenes abiertas salen de
        una sola consulta agregada (más el conteo de la paginación)."""
        for _ in range(4):
            crear_orden(Estado.RECIBIDO, tecnico=crear_tecnico())
        with CaptureQueriesContext(connection) as consultas:
            respuesta = self.client.get("/api/tecnicos/")
        self.assertEqual(respuesta.json()["total"], 6)
        self.assertEqual(len(consultas), consultas_con_dos)
        con_conteo = [
            consulta["sql"]
            for consulta in consultas.captured_queries
            if "ordenes_ordenservicio" in consulta["sql"] and "LIMIT" in consulta["sql"]
        ]
        self.assertEqual(len(con_conteo), 1, "La página sale de una sola consulta")

"""Pruebas del modelo de usuario, los grupos de roles, rol_de() y su panel
(secciones 6.1 y 6.3). Las restricciones se prueban contra la base, sin
pasar por serializers."""

import itertools
from unittest import mock

from django.contrib import admin
from django.contrib.auth.models import AnonymousUser, Group
from django.contrib.auth.password_validation import UserAttributeSimilarityValidator
from django.db import IntegrityError, transaction
from django.db.models import ProtectedError
from django.test import TestCase

from apps.cuentas.models import GRUPO_POR_ROL, Especialidad, Rol, Usuario, rol_de
from apps.cuentas.serializers import formato_usuario, solo_letras
from apps.cuentas.tests import fabricas
from apps.cuentas.tests.fabricas import (
    CONTRASENA_DE_PRUEBA,
    crear_usuario,
    en_letras,
    grupo_de,
)
from apps.ordenes.tests.fabricas import crear_orden

# Las contraseñas que usan las pruebas de todos los agentes. Si una prueba nueva
# usa otra, se agrega aquí.
CONTRASENAS_DE_LAS_PRUEBAS = (
    CONTRASENA_DE_PRUEBA,
    "demo1234",
    "clave-larga-9",
    "tornillo-azul-82",
    "Secreta.Unica-9931",
    "Otra.Clave-2026",
    "Nueva.Clave-2026",
    "Taller.Dolores-2026",
    "Taller.Dolores.26",
    "ana.ramirez1",
    "12345678901",
    "password",
    "secreta",
    "incorrecta",
    "equivocada",
)


class GruposDeRolesTests(TestCase):
    def test_los_cuatro_grupos_existen_en_cuanto_se_migra(self):
        nombres = set(Group.objects.values_list("name", flat=True))
        self.assertTrue(
            {"Cliente", "Recepcionista", "Tecnico", "Administrador"} <= nombres
        )

    def test_los_grupos_no_llevan_permisos_de_django(self):
        for nombre in GRUPO_POR_ROL.values():
            self.assertFalse(Group.objects.get(name=nombre).permissions.exists())


class RolDeTests(TestCase):
    def test_devuelve_el_rol_de_su_unico_grupo(self):
        for rol in Rol:
            with self.subTest(rol=rol):
                self.assertEqual(rol_de(crear_usuario(rol)), rol)

    def test_sin_usuario_o_anonimo_no_hay_rol(self):
        self.assertIsNone(rol_de(None))
        self.assertIsNone(rol_de(AnonymousUser()))

    def test_sin_grupo_no_hay_rol(self):
        self.assertIsNone(rol_de(crear_usuario(None)))

    def test_con_dos_grupos_no_hay_rol(self):
        usuario = crear_usuario(Rol.CLIENTE)
        usuario.groups.add(grupo_de(Rol.ADMINISTRADOR))
        self.assertIsNone(rol_de(usuario))

    def test_un_grupo_ajeno_a_los_roles_no_da_rol(self):
        usuario = crear_usuario(None)
        usuario.groups.add(Group.objects.create(name="Otro"))
        self.assertIsNone(rol_de(usuario))


class RestriccionesDelUsuarioTests(TestCase):
    def test_el_correo_es_unico_sin_distinguir_mayusculas(self):
        crear_usuario(email="ana@example.com")
        with self.assertRaises(IntegrityError), transaction.atomic():
            crear_usuario(email="ANA@example.com")

    def test_el_correo_es_obligatorio(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            Usuario.objects.create(username="sincorreo", email="")

    def test_la_especialidad_solo_acepta_sus_opciones(self):
        usuario = crear_usuario(Rol.TECNICO)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Usuario.objects.filter(pk=usuario.pk).update(especialidad="motos")

    def test_la_especialidad_puede_quedar_vacia(self):
        self.assertIsNone(crear_usuario(Rol.RECEPCIONISTA).especialidad)

    def test_un_usuario_con_ordenes_no_se_borra(self):
        orden = crear_orden()
        with self.assertRaises(ProtectedError):
            orden.recibida_por.delete()


class FabricaDeUsuariosTests(TestCase):
    def test_crea_usuarios_validos_de_cada_rol_con_la_contrasena_de_prueba(self):
        for rol in Rol:
            with self.subTest(rol=rol):
                usuario = crear_usuario(rol)
                usuario.full_clean()
                self.assertTrue(usuario.check_password(CONTRASENA_DE_PRUEBA))
                self.assertTrue(usuario.is_active)
                self.assertFalse(usuario.is_staff)
                self.assertFalse(usuario.is_superuser)

    def test_los_nombres_son_distintos_y_la_api_los_acepta(self):
        usuarios = [crear_usuario() for _ in range(30)]
        self.assertEqual(len({usuario.last_name for usuario in usuarios}), 30)
        for usuario in usuarios:
            solo_letras(usuario.first_name)
            solo_letras(usuario.last_name)

    def test_nada_se_parece_a_las_contrasenas_con_ningun_contador(self):
        """El validador tumbaba pruebas según cuántos usuarios se crearon antes."""
        letras = set(fabricas.LETRAS_DEL_CODIGO)
        for contrasena in CONTRASENAS_DE_LAS_PRUEBAS:
            # Sin letras en común, un código más largo solo puede parecerse menos:
            # por eso basta con probar unos cuantos valores del contador.
            self.assertFalse(letras & set(contrasena.lower()), contrasena)
        validador = UserAttributeSimilarityValidator()
        for inicio in (1, 179, 6**6 - 1, 10**9):
            with mock.patch.object(fabricas, "_consecutivo", itertools.count(inicio)):
                usuarios = [crear_usuario(rol) for rol in (*Rol, None)]
            for usuario, contrasena in itertools.product(
                usuarios, CONTRASENAS_DE_LAS_PRUEBAS
            ):
                with self.subTest(usuario=usuario.username, contrasena=contrasena):
                    validador.validate(contrasena, usuario)

    def test_el_nombre_de_usuario_es_distinto_y_la_api_lo_acepta(self):
        nombres = [crear_usuario().username for _ in range(50)]
        self.assertEqual(len(set(nombres)), 50)
        for nombre in nombres:
            formato_usuario(nombre)
            self.assertLessEqual(len(nombre), 30)

    def test_en_letras_no_repite(self):
        self.assertEqual(
            [en_letras(numero) for numero in (1, 26, 27, 52, 53, 702, 703)],
            ["A", "Z", "AA", "AZ", "BA", "ZZ", "AAA"],
        )

    def test_el_tecnico_tiene_especialidad_y_los_demas_no(self):
        self.assertEqual(crear_usuario(Rol.TECNICO).especialidad, Especialidad.GENERAL)
        tecnico = crear_usuario(Rol.TECNICO, especialidad=Especialidad.CELULARES)
        self.assertEqual(tecnico.especialidad, Especialidad.CELULARES)
        cliente = crear_usuario(Rol.CLIENTE, especialidad=Especialidad.CELULARES)
        self.assertIsNone(cliente.especialidad)


class PanelDeUsuariosTests(TestCase):
    def test_un_usuario_de_cualquier_rol_no_entra_al_panel(self):
        for rol in Rol:
            with self.subTest(rol=rol):
                self.client.force_login(crear_usuario(rol))
                respuesta = self.client.get("/django-admin/")
                self.assertEqual(respuesta.status_code, 302)
                self.assertIn("/django-admin/login/", respuesta["Location"])

    def test_el_superusuario_sin_rol_entra_con_su_contrasena(self):
        jefe = Usuario.objects.create_superuser(
            "jefe", "jefe@example.com", "clave-larga-9"
        )
        self.assertIsNone(rol_de(jefe))
        respuesta = self.client.post(
            "/django-admin/login/?next=/django-admin/",
            {"username": "jefe", "password": "clave-larga-9"},
        )
        self.assertRedirects(respuesta, "/django-admin/")

    def test_la_contrasena_propia_no_se_cambia_desde_el_panel(self):
        """QA-03: ese cambio no dejaba rastro en la bitácora."""
        jefe = Usuario.objects.create_superuser(
            "jefe", "jefe@example.com", "clave-larga-9"
        )
        self.client.force_login(jefe)
        datos = {
            "old_password": "clave-larga-9",
            "new_password1": "Otra.Clave-2026",
            "new_password2": "Otra.Clave-2026",
        }
        for ruta in ("password_change/", "password_change/done/"):
            with self.subTest(ruta=ruta):
                ruta = f"/django-admin/{ruta}"
                self.assertEqual(self.client.get(ruta).status_code, 404)
                self.assertEqual(self.client.post(ruta, datos).status_code, 404)
        jefe.refresh_from_db()
        self.assertTrue(jefe.check_password("clave-larga-9"))

    def test_ninguna_pagina_del_panel_se_rompe(self):
        jefe = Usuario.objects.create_superuser("jefe", "jefe@example.com", "x")
        self.client.force_login(jefe)
        crear_orden()
        self.assertEqual(self.client.get("/django-admin/").status_code, 200)
        for modelo, panel in admin.site._registry.items():
            opciones = modelo._meta
            base = f"/django-admin/{opciones.app_label}/"
            rutas = [base, f"{base}{opciones.model_name}/"]
            objeto = modelo.objects.first()
            if objeto is not None:
                rutas += [
                    f"{rutas[1]}{objeto.pk}/change/",
                    f"{rutas[1]}{objeto.pk}/history/",
                ]
            if panel.has_add_permission(mock.Mock(user=jefe)):
                rutas.append(f"{rutas[1]}add/")
            for ruta in rutas:
                with self.subTest(ruta=ruta):
                    self.assertEqual(self.client.get(ruta).status_code, 200)

    def test_el_superusuario_ve_y_busca_usuarios(self):
        self.client.force_login(
            Usuario.objects.create_superuser("jefe", "jefe@example.com", "x")
        )
        crear_usuario(Rol.TECNICO, usuario="luisito")
        respuesta = self.client.get(
            "/django-admin/cuentas/usuario/",
            {"q": "luisito", "groups__id__exact": grupo_de(Rol.TECNICO).pk},
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertContains(respuesta, "luisito")


class PanelSinCambiosDeCuentasTests(TestCase):
    """QA-05: en el panel, los usuarios y los grupos de roles solo se
    consultan (6.3 y 8.6)."""

    USUARIOS = "/django-admin/cuentas/usuario/"
    GRUPOS = "/django-admin/auth/group/"

    def setUp(self):
        self.jefe = Usuario.objects.create_superuser("jefe", "jefe@example.com", "x")
        self.client.force_login(self.jefe)
        self.tecnico = crear_usuario(Rol.TECNICO)

    def borrar_en_lote(self, ruta, objeto):
        self.client.post(
            ruta,
            {
                "action": "delete_selected",
                "_selected_action": [objeto.pk],
                "post": "yes",
            },
        )

    def test_no_se_borra_un_usuario_ni_uno_por_uno_ni_en_lote(self):
        ruta = f"{self.USUARIOS}{self.tecnico.pk}/delete/"
        respuesta = self.client.post(ruta, {"post": "yes"})
        self.assertEqual(respuesta.status_code, 403)
        self.borrar_en_lote(self.USUARIOS, self.tecnico)
        self.assertTrue(Usuario.objects.filter(pk=self.tecnico.pk).exists())
        self.assertNotContains(self.client.get(self.USUARIOS), "delete_selected")

    def test_la_ficha_se_consulta_sin_mostrar_la_contrasena(self):
        respuesta = self.client.get(f"{self.USUARIOS}{self.tecnico.pk}/change/")
        self.assertContains(respuesta, self.tecnico.username)
        self.assertContains(respuesta, "Tecnico")
        self.assertNotContains(respuesta, 'name="_save"')
        for secreto in (self.tecnico.password, "md5$", "../password/"):
            self.assertNotContains(respuesta, secreto)

    def test_ninguna_escritura_forzada_cambia_una_cuenta(self):
        datos = {
            "username": "otro",
            "first_name": "Otro",
            "last_name": "Nombre",
            "email": "otro@example.com",
            "telefono": "4180000000",
            "especialidad": "celulares",
            "is_staff": "on",
            "is_superuser": "on",
            "groups": [grupo_de(Rol.ADMINISTRADOR).pk],
            "user_permissions": [1],
            "date_joined_0": "2026-01-01",
            "date_joined_1": "10:00:00",
            "password1": "clave-larga-9",
            "password2": "clave-larga-9",
            "usable_password": "true",
            "set-password": "1",
        }
        antes = list(Usuario.objects.order_by("pk").values())
        # La ficha, el alta y las contraseñas: la de otro y la propia por id.
        for ruta in (
            f"{self.tecnico.pk}/change/",
            "add/",
            "add/?_popup=1",
            f"{self.tecnico.pk}/password/",
            f"{self.jefe.pk}/password/",
            f"{self.jefe.pk}/change/",
        ):
            with self.subTest(ruta=ruta):
                respuesta = self.client.post(f"{self.USUARIOS}{ruta}", datos)
                self.assertEqual(respuesta.status_code, 403)
        for ruta in (
            "add/",
            f"{self.tecnico.pk}/password/",
            f"{self.jefe.pk}/password/",
        ):
            with self.subTest(ruta=ruta, metodo="get"):
                respuesta = self.client.get(f"{self.USUARIOS}{ruta}")
                self.assertEqual(respuesta.status_code, 403)
        # Inhabilitar la contraseña equivaldría a desactivar la cuenta.
        self.client.post(
            f"{self.USUARIOS}{self.tecnico.pk}/password/",
            {"usable_password": "false", "unset-password": "1"},
        )
        self.assertEqual(list(Usuario.objects.order_by("pk").values()), antes)
        self.assertEqual(rol_de(self.tecnico), Rol.TECNICO)
        self.assertFalse(self.tecnico.user_permissions.exists())

    def test_los_grupos_de_roles_solo_se_consultan(self):
        grupo = grupo_de(Rol.TECNICO)
        ficha = f"{self.GRUPOS}{grupo.pk}/change/"
        self.assertEqual(self.client.get(self.GRUPOS).status_code, 200)
        self.assertEqual(self.client.get(ficha).status_code, 200)
        for ruta in (
            f"{self.GRUPOS}add/",
            ficha,
            f"{self.GRUPOS}{grupo.pk}/delete/",
        ):
            with self.subTest(ruta=ruta):
                respuesta = self.client.post(ruta, {"name": "Otro", "post": "yes"})
                self.assertEqual(respuesta.status_code, 403)
        self.borrar_en_lote(self.GRUPOS, grupo)
        self.assertTrue(Group.objects.filter(pk=grupo.pk, name="Tecnico").exists())
        self.assertFalse(Group.objects.filter(name="Otro").exists())

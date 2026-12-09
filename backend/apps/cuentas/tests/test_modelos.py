"""Pruebas del modelo de usuario, los grupos de roles, rol_de() y su panel
(secciones 6.1 y 6.3). Las restricciones se prueban contra la base, sin
pasar por serializers."""

from django.contrib.auth.models import AnonymousUser, Group
from django.db import IntegrityError, transaction
from django.db.models import ProtectedError
from django.test import TestCase

from apps.cuentas.models import GRUPO_POR_ROL, Especialidad, Rol, Usuario, rol_de
from apps.cuentas.tests.fabricas import (
    CONTRASENA_DE_PRUEBA,
    crear_usuario,
    grupo_de,
)
from apps.ordenes.tests.fabricas import crear_orden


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

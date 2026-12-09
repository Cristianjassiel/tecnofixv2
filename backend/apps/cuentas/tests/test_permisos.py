"""Matriz de permisos, ``puede()`` y ``TienePermiso`` (secciones 7.2 y 7.3)."""

from typing import ClassVar

from django.contrib.auth.models import AnonymousUser
from django.test import RequestFactory, TestCase
from rest_framework import viewsets
from rest_framework.exceptions import MethodNotAllowed, NotAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.cuentas.models import Rol
from apps.cuentas.permisos import (
    MATRIZ,
    PERMISOS,
    TienePermiso,
    permisos_de,
    permisos_de_rol,
    puede,
)
from apps.cuentas.tests.fabricas import (
    crear_administrador,
    crear_cliente_usuario,
    crear_recepcionista,
    crear_tecnico,
    crear_usuario,
)


class MatrizTests(TestCase):
    def test_tiene_los_31_permisos_de_la_tabla(self):
        self.assertEqual(len(PERMISOS), 31)
        for permiso in PERMISOS:
            entidad, accion = permiso.split(":")
            self.assertTrue(entidad and accion)

    def test_el_administrador_tiene_todo_menos_aprobar_y_calificar(self):
        faltan = set(PERMISOS) - set(permisos_de_rol(Rol.ADMINISTRADOR))
        self.assertEqual(faltan, {"ordenes:aprobar", "ordenes:calificar"})

    def test_aprobar_y_calificar_son_solo_del_cliente(self):
        for permiso in ("ordenes:aprobar", "ordenes:calificar"):
            self.assertEqual(MATRIZ[permiso], (Rol.CLIENTE,))

    def test_permisos_del_cliente(self):
        self.assertEqual(
            permisos_de_rol(Rol.CLIENTE),
            ["ordenes:ver", "ordenes:aprobar", "ordenes:calificar"],
        )

    def test_permisos_del_tecnico(self):
        self.assertEqual(
            permisos_de_rol(Rol.TECNICO),
            [
                "equipos:ver",
                "catalogo:ver",
                "ordenes:ver",
                "ordenes:diagnosticar",
                "ordenes:cotizar",
                "ordenes:terminar",
                "evidencias:subir",
                "dashboard:ver",
            ],
        )

    def test_sin_rol_no_hay_permisos(self):
        self.assertEqual(permisos_de_rol(None), [])


class PuedeTests(TestCase):
    def test_cada_rol_tiene_exactamente_su_columna(self):
        usuarios = {
            Rol.CLIENTE: crear_cliente_usuario(),
            Rol.RECEPCIONISTA: crear_recepcionista(),
            Rol.TECNICO: crear_tecnico(),
            Rol.ADMINISTRADOR: crear_administrador(),
        }
        for permiso, roles in MATRIZ.items():
            for rol, usuario in usuarios.items():
                with self.subTest(permiso=permiso, rol=rol):
                    self.assertEqual(puede(usuario, permiso), rol in roles)

    def test_anonimo_y_none_no_pueden(self):
        self.assertFalse(puede(AnonymousUser(), "ordenes:ver"))
        self.assertFalse(puede(None, "ordenes:ver"))

    def test_usuario_inactivo_no_puede(self):
        administrador = crear_administrador(is_active=False)
        self.assertFalse(puede(administrador, "usuarios:ver"))
        self.assertEqual(permisos_de(administrador), [])

    def test_usuario_sin_rol_no_puede(self):
        self.assertFalse(puede(crear_usuario(None), "ordenes:ver"))

    def test_permiso_desconocido_no_se_concede(self):
        self.assertFalse(puede(crear_administrador(), "ordenes:borrar"))

    def test_nunca_lanza_excepciones(self):
        class UsuarioRaro:
            is_authenticated = True
            is_active = True

            @property
            def groups(self):
                raise AttributeError("sin grupos")

        self.assertFalse(puede(UsuarioRaro(), "ordenes:ver"))
        self.assertFalse(puede(object(), "ordenes:ver"))
        self.assertFalse(puede(crear_administrador(), None))


class VistaFalsa:
    """Imita un viewset: ``action`` es la acción enrutada (``None`` si no hay)."""

    def __init__(self, action=None, permisos=None):
        self.action = action
        self.action_map = {}
        if permisos is not None:
            self.permisos = permisos


class APIViewFalsa:
    permisos: ClassVar[dict[str, str]] = {"post": "ordenes:crear"}

    def post(self, request):
        return None


class TienePermisoTests(TestCase):
    def _peticion(self, usuario, metodo="get"):
        peticion = Request(getattr(RequestFactory(), metodo)("/"))
        peticion.user = usuario
        return peticion

    def test_sin_sesion_lanza_no_autenticado(self):
        with self.assertRaises(NotAuthenticated):
            TienePermiso().has_permission(
                self._peticion(AnonymousUser()), VistaFalsa("list", {"list": "x:y"})
            )

    def test_usa_la_accion_del_viewset(self):
        vista = VistaFalsa("list", {"list": "clientes:ver"})
        self.assertTrue(
            TienePermiso().has_permission(self._peticion(crear_recepcionista()), vista)
        )
        self.assertFalse(
            TienePermiso().has_permission(self._peticion(crear_tecnico()), vista)
        )

    def test_en_un_apiview_usa_el_metodo_http(self):
        peticion = self._peticion(crear_recepcionista(), "post")
        self.assertTrue(TienePermiso().has_permission(peticion, APIViewFalsa()))
        peticion = self._peticion(crear_tecnico(), "post")
        self.assertFalse(TienePermiso().has_permission(peticion, APIViewFalsa()))

    def test_un_metodo_que_la_ruta_no_atiende_responde_405(self):
        administrador = crear_administrador()
        with self.assertRaises(MethodNotAllowed):
            TienePermiso().has_permission(
                self._peticion(administrador, "delete"), VistaFalsa(None, {})
            )
        with self.assertRaises(MethodNotAllowed):
            TienePermiso().has_permission(
                self._peticion(administrador, "put"), APIViewFalsa()
            )

    def test_una_accion_sin_declarar_se_niega(self):
        administrador = crear_administrador()
        vista = VistaFalsa("destroy", {"list": "clientes:ver"})
        self.assertFalse(
            TienePermiso().has_permission(self._peticion(administrador), vista)
        )
        sin_diccionario = VistaFalsa("list")
        self.assertFalse(
            TienePermiso().has_permission(
                self._peticion(administrador), sin_diccionario
            )
        )


class VistaDePrueba(viewsets.ViewSet):
    """Viewset real con dos acciones enrutadas; solo ``list`` está en ``permisos``."""

    permission_classes = (TienePermiso,)
    permisos: ClassVar[dict[str, str]] = {"list": "usuarios:ver"}

    def list(self, request, pk=None):
        return Response([])

    def destroy(self, request, pk=None):
        return Response(status=204)


class ReglaDeTienePermisoDePuntaAPuntaTests(TestCase):
    """Regla decidida por Cristian: 401 sin sesión, 405 si el método no existe en
    la ruta, 403 si la acción tiene ruta pero no está en ``permisos``. Todo en el
    formato único de error."""

    def _responder(self, metodo, acciones, usuario=None):
        peticion = getattr(APIRequestFactory(), metodo)("/api/prueba/1/")
        if usuario is not None:
            force_authenticate(peticion, user=usuario)
        respuesta = VistaDePrueba.as_view(acciones)(peticion, pk=1)
        respuesta.render()
        return respuesta

    def test_accion_con_ruta_sin_declarar_responde_403_sin_permiso(self):
        respuesta = self._responder(
            "delete", {"delete": "destroy"}, crear_administrador()
        )
        self.assertEqual(respuesta.status_code, 403)
        self.assertEqual(
            respuesta.data,
            {
                "mensaje": "No tienes permiso para realizar esta acción.",
                "codigo": "SIN_PERMISO",
            },
        )

    def test_metodo_sin_ruta_responde_405_desconocido(self):
        respuesta = self._responder("delete", {"get": "list"}, crear_administrador())
        self.assertEqual(respuesta.status_code, 405)
        self.assertEqual(respuesta.data["codigo"], "DESCONOCIDO")
        self.assertEqual(set(respuesta.data), {"mensaje", "codigo"})

    def test_sin_sesion_responde_401_antes_que_405_o_403(self):
        for acciones in ({"get": "list"}, {"delete": "destroy"}):
            respuesta = self._responder("delete", acciones)
            self.assertEqual(respuesta.status_code, 401)
            self.assertEqual(respuesta.data["codigo"], "SESION_EXPIRADA")

    def test_accion_declarada_la_decide_puede(self):
        permitida = self._responder("get", {"get": "list"}, crear_administrador())
        self.assertEqual(permitida.status_code, 200)
        negada = self._responder("get", {"get": "list"}, crear_recepcionista())
        self.assertEqual(negada.status_code, 403)
        self.assertEqual(negada.data["codigo"], "SIN_PERMISO")

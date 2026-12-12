"""Reglas de los datos (secciones 6.3, 9.2 y 15.7): el estado solo cambia por el
flujo, el folio no se repite y lo histórico no se modifica."""

import ast

from django.conf import settings
from django.contrib import admin
from django.contrib.auth.models import Group
from django.test import SimpleTestCase

from apps.catalogo.models import Servicio
from apps.catalogo.tests.fabricas import crear_servicio
from apps.core.models import RegistroAuditoria
from apps.core.tests.fabricas import crear_registro_auditoria
from apps.cuentas.models import GRUPO_POR_ROL, Rol, Usuario
from apps.cuentas.tests.fabricas import crear_tecnico
from apps.ordenes.models import (
    Calificacion,
    ContadorFolio,
    Cotizacion,
    Estado,
    EvidenciaFoto,
    HistorialEstado,
    OrdenServicio,
)
from apps.ordenes.tests.fabricas import crear_calificacion, crear_evidencia

from .utilidades import PruebaTransversal, navegador

DE_SOLO_LECTURA = (
    OrdenServicio,
    Cotizacion,
    Calificacion,
    EvidenciaFoto,
    HistorialEstado,
    ContadorFolio,
    RegistroAuditoria,
)


def escribe_el_estado(nodo):
    """``True`` si el nodo del código asigna el estado de una orden."""
    if isinstance(nodo, ast.Assign | ast.AugAssign | ast.AnnAssign):
        destinos = nodo.targets if isinstance(nodo, ast.Assign) else [nodo.target]
        return any(
            isinstance(d, ast.Attribute) and d.attr == "estado" for d in destinos
        )
    if not isinstance(nodo, ast.Call):
        return False
    nombre = getattr(nodo.func, "attr", getattr(nodo.func, "id", ""))
    if nombre in ("update", "create", "OrdenServicio", "get_or_create"):
        return "estado" in {clave.arg for clave in nodo.keywords}
    if nombre == "setattr":
        campo = nodo.args[1]
        return isinstance(campo, ast.Constant) and campo.value == "estado"
    return nombre in ("bulk_update", "raw", "execute") and any(
        isinstance(hijo, ast.Constant) and "estado" in str(hijo.value)
        for hijo in ast.walk(nodo)
    )


class ElEstadoSoloCambiaPorElFlujoTests(SimpleTestCase):
    """Busca en el código cualquier escritura del estado fuera de ``flujo.py``."""

    def test_nadie_mas_escribe_el_estado(self):
        hallazgos = []
        for archivo in sorted((settings.BASE_DIR / "apps").rglob("*.py")):
            ruta = archivo.relative_to(settings.BASE_DIR).as_posix()
            if ruta == "apps/ordenes/flujo.py" or any(
                parte in ruta for parte in ("/tests/", "/migrations/", "/commands/")
            ):
                continue
            for nodo in ast.walk(ast.parse(archivo.read_text(encoding="utf-8"))):
                if escribe_el_estado(nodo):
                    hallazgos.append(f"{ruta}:{nodo.lineno}")
        self.assertEqual(hallazgos, [])

    def test_la_busqueda_si_encuentra_lo_que_busca(self):
        for codigo in (
            "orden.estado = 'x'",
            "consulta.update(estado='x')",
            "setattr(orden, 'estado', 'x')",
            "consulta.bulk_update(ordenes, ['estado'])",
        ):
            with self.subTest(codigo=codigo):
                nodos = ast.walk(ast.parse(codigo))
                self.assertTrue(any(escribe_el_estado(nodo) for nodo in nodos))


class LoHistoricoNoSeTocaPorLaApiTests(PruebaTransversal):
    def foto(self, orden):
        return (
            list(RegistroAuditoria.objects.values()),
            list(HistorialEstado.objects.values()),
            OrdenServicio.objects.filter(pk=orden.pk).values().get(),
        )

    def test_no_hay_escrituras_en_bitacoras_ni_borrado_de_ordenes(self):
        orden = self.orden(Estado.ENTREGADO)
        registro = crear_registro_auditoria()
        evento = HistorialEstado.objects.filter(orden=orden).first()
        antes = self.foto(orden)
        sesion = navegador(self.administrador)
        for ruta in (
            "/api/auditoria/",
            f"/api/auditoria/{registro.pk}/",
            "/api/bitacora/",
            f"/api/bitacora/{evento.pk}/",
            f"/api/ordenes/{orden.folio}/historial/",
            f"/api/ordenes/{orden.folio}/historial/{evento.pk}/",
            f"/api/ordenes/{orden.folio}/evidencias/1/",
        ):
            for metodo in ("post", "put", "patch", "delete"):
                with self.subTest(ruta=ruta, metodo=metodo):
                    respuesta = getattr(sesion, metodo)(ruta, {}, format="json")
                    self.assertIn(respuesta.status_code, (404, 405))
        ruta = f"/api/ordenes/{orden.folio}/"
        self.assertEqual(sesion.delete("/api/ordenes/").status_code, 405)
        self.assertEqual(sesion.delete(ruta).status_code, 405)
        self.assertEqual(sesion.put(ruta, {}, format="json").status_code, 405)
        self.assertEqual(self.foto(orden), antes)

    def test_los_folios_son_consecutivos(self):
        folio = self.orden().folio
        self.assertGreaterEqual(folio, 1001)
        self.assertEqual(self.orden().folio, folio + 1)


class PanelTests(PruebaTransversal):
    """``/django-admin/`` visto por un superusuario, que lo puede casi todo."""

    def setUp(self):
        super().setUp()
        self.client.force_login(
            Usuario.objects.create_superuser("jefa", "jefa@example.com", "x")
        )

    def url(self, modelo, *partes):
        meta = modelo._meta
        tramos = ("django-admin", meta.app_label, meta.model_name, *partes)
        return "/" + "/".join(str(tramo) for tramo in tramos) + "/"

    def test_lo_historico_es_de_solo_lectura(self):
        entregada = self.orden(Estado.ENTREGADO)
        crear_calificacion(entregada)
        crear_evidencia(entregada)
        crear_registro_auditoria()
        for modelo in DE_SOLO_LECTURA:
            objeto = modelo.objects.first()
            self.assertIsNotNone(objeto, modelo)
            antes = list(modelo.objects.values())
            with self.subTest(modelo=modelo.__name__):
                for partes in (
                    ("add",),
                    (objeto.pk, "change"),
                    (objeto.pk, "delete"),
                ):
                    respuesta = self.client.post(
                        self.url(modelo, *partes),
                        {"post": "yes", "estado": "recibido", "accion": "logout"},
                    )
                    self.assertEqual(respuesta.status_code, 403, partes)
                self.client.post(
                    self.url(modelo),
                    {
                        "action": "delete_selected",
                        "_selected_action": [objeto.pk],
                        "post": "yes",
                    },
                )
                self.assertEqual(list(modelo.objects.values()), antes)

    def test_ningun_formulario_interno_deja_editar_lo_historico(self):
        for modelo, opciones in admin.site._registry.items():
            if modelo in DE_SOLO_LECTURA:
                continue
            for interno in opciones.inlines:
                with self.subTest(modelo=modelo.__name__):
                    self.assertNotIn(interno.model, DE_SOLO_LECTURA)

    def test_el_panel_no_borra_el_catalogo_ni_cambia_precios(self):
        servicio = crear_servicio()
        respuesta = self.client.post(
            self.url(Servicio, servicio.pk, "delete"), {"post": "yes"}
        )
        self.assertEqual(respuesta.status_code, 403)
        self.client.post(
            self.url(Servicio, servicio.pk, "change"),
            {
                "nombre": servicio.nombre,
                "tipo_equipo": servicio.tipo_equipo,
                "precio_refaccion": "1",
                "precio_mano_obra": "1",
            },
        )
        servicio.refresh_from_db()
        self.assertEqual((servicio.precio_mano_obra, servicio.activo), (400, True))

    def test_el_personal_y_los_clientes_no_entran_al_panel(self):
        for usuario in self.por_rol.values():
            with self.subTest(usuario=usuario.username):
                self.client.force_login(usuario)
                self.assertEqual(self.client.get("/django-admin/").status_code, 302)

    # -- QA-05 ------------------------------------------------------------------

    def guardar_usuario(self, usuario, **cambios):
        """Guarda el formulario del panel con los datos del usuario y los cambios."""
        datos = {
            "username": usuario.username,
            "first_name": usuario.first_name,
            "last_name": usuario.last_name,
            "email": usuario.email,
            "telefono": usuario.telefono,
            "especialidad": usuario.especialidad,
            "is_active": "on",
            "groups": [grupo.pk for grupo in usuario.groups.all()],
            "date_joined_0": "2026-01-01",
            "date_joined_1": "10:00:00",
            **cambios,
        }
        self.client.post(
            self.url(Usuario, usuario.pk, "change"),
            {clave: valor for clave, valor in datos.items() if valor is not None},
        )
        usuario.refresh_from_db()

    def test_qa05_los_usuarios_no_se_borran(self):
        """QA-05: los usuarios se desactivan, no se borran (6.3)."""
        tecnico = crear_tecnico()
        self.client.post(self.url(Usuario, tecnico.pk, "delete"), {"post": "yes"})
        self.assertTrue(
            Usuario.objects.filter(pk=tecnico.pk).exists(), "El panel borró al usuario"
        )

    def test_qa05_el_rol_no_cambia_sin_rastro(self):
        """QA-05: o el panel no cambia el rol, o queda en la bitácora (8.6 y 12)."""
        tecnico = crear_tecnico()
        administrador = Group.objects.get(name=GRUPO_POR_ROL[Rol.ADMINISTRADOR])
        self.guardar_usuario(tecnico, groups=[administrador.pk])
        self.assertFalse(
            administrador in tecnico.groups.all()
            and not RegistroAuditoria.objects.exists(),
            "El técnico quedó como administrador sin registro en la bitácora",
        )

    def test_qa05_una_cuenta_no_se_desactiva_sin_rastro(self):
        tecnico = crear_tecnico()
        self.guardar_usuario(tecnico, is_active=None)
        self.assertTrue(
            tecnico.is_active or RegistroAuditoria.objects.exists(),
            "La cuenta se desactivó sin registro en la bitácora",
        )

    def test_qa05_usuarios_y_grupos_solo_se_consultan(self):
        """QA-05: ni altas, ni contraseña, ni accesos; tampoco los grupos (6.3)."""
        tecnico = crear_tecnico()
        grupo = Group.objects.get(name=GRUPO_POR_ROL[Rol.ADMINISTRADOR])
        antes = Usuario.objects.filter(pk=tecnico.pk).values().get()
        cuantos = Usuario.objects.count()
        clave = "Taller.Dolores.26"
        datos = {
            "username": "otro",
            "name": "Otro",
            "is_staff": "on",
            "is_superuser": "on",
            "password1": clave,
            "password2": clave,
            "post": "yes",
        }
        for ruta in (
            self.url(Usuario, "add"),
            self.url(Usuario, tecnico.pk, "change"),
            self.url(Usuario, tecnico.pk, "password"),
            self.url(Usuario, tecnico.pk, "delete"),
            self.url(Group, "add"),
            self.url(Group, grupo.pk, "change"),
            self.url(Group, grupo.pk, "delete"),
        ):
            with self.subTest(ruta=ruta):
                self.assertEqual(self.client.post(ruta, datos).status_code, 403)
        self.assertEqual(Usuario.objects.filter(pk=tecnico.pk).values().get(), antes)
        self.assertEqual(Usuario.objects.count(), cuantos)
        self.assertEqual(Group.objects.count(), 4)

    def test_qa03_la_contrasena_propia_no_se_cambia_en_el_panel(self):
        for ruta in ("password_change/", "password_change/done/"):
            with self.subTest(ruta=ruta):
                respuesta = self.client.post(
                    f"/django-admin/{ruta}",
                    {
                        "old_password": "x",
                        "new_password1": "Taller.Dolores.26",
                        "new_password2": "Taller.Dolores.26",
                    },
                )
                self.assertEqual(respuesta.status_code, 404)
        self.assertTrue(Usuario.objects.get(username="jefa").check_password("x"))


class PrimerAdministradorTests(PruebaTransversal):
    def test_el_administrador_no_se_quita_su_rol_ni_se_desactiva(self):
        """8.5: el taller no se queda sin administrador."""
        ruta = f"/api/usuarios/{self.administrador.pk}/"
        sesion = navegador(self.administrador)
        for respuesta in (
            sesion.patch(ruta, {"rol": "recepcionista"}, format="json"),
            sesion.post(f"{ruta}desactivar/"),
        ):
            self.assertError(respuesta, 409, "CONFLICTO")
        self.assertFalse(RegistroAuditoria.objects.exists())
        mismo = sesion.patch(ruta, {"rol": "administrador"}, format="json")
        self.assertEqual(mismo.status_code, 200)
        self.assertEqual(sesion.get("/api/usuarios/").status_code, 200)

"""Pruebas de clientes y equipos: restricciones, borrado protegido y panel
(secciones 6.1 y 6.3)."""

from django.core.exceptions import ValidationError
from django.db import IntegrityError, connection, transaction
from django.db.models import ProtectedError
from django.test import TestCase

from apps.clientes.models import (
    MENSAJE_SERIE_REPETIDA_DEL_CLIENTE,
    Cliente,
    Equipo,
)
from apps.clientes.serializers import ClienteSerializer, EquipoEscrituraSerializer
from apps.clientes.tests.fabricas import crear_cliente, crear_equipo, dar_cuenta
from apps.cuentas.models import Rol, Usuario, rol_de
from apps.cuentas.tests.fabricas import crear_usuario
from apps.ordenes.tests.fabricas import crear_orden


class ClienteTests(TestCase):
    def test_la_fabrica_crea_clientes_validos_con_y_sin_cuenta(self):
        sin_cuenta = crear_cliente()
        sin_cuenta.full_clean()
        self.assertIsNone(sin_cuenta.usuario)
        self.assertIsNone(sin_cuenta.correo)
        con_cuenta = crear_cliente(con_cuenta=True)
        self.assertEqual(rol_de(con_cuenta.usuario), Rol.CLIENTE)
        self.assertEqual(con_cuenta.correo, con_cuenta.usuario.email)

    def test_la_fabrica_crea_nombres_distintos_que_la_api_acepta(self):
        clientes = [crear_cliente() for _ in range(30)]
        self.assertEqual(len({cliente.nombre_completo for cliente in clientes}), 30)
        for cliente in clientes:
            datos = {
                "nombre_completo": cliente.nombre_completo,
                "telefono": cliente.telefono,
            }
            serializador = ClienteSerializer(data=datos)
            self.assertTrue(serializador.is_valid(), serializador.errors)

    def test_dar_cuenta_liga_una_cuenta_de_cliente(self):
        cliente = dar_cuenta(crear_cliente())
        self.assertEqual(rol_de(cliente.usuario), Rol.CLIENTE)

    def test_el_correo_es_unico_sin_distinguir_mayusculas(self):
        crear_cliente(correo="maria@example.com")
        with self.assertRaises(IntegrityError), transaction.atomic():
            crear_cliente(correo="Maria@Example.com")

    def test_varios_clientes_pueden_no_tener_correo(self):
        crear_cliente()
        crear_cliente()
        self.assertEqual(Cliente.objects.filter(correo__isnull=True).count(), 2)

    def test_el_correo_vacio_se_guarda_como_nulo_y_no_como_texto_vacio(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            crear_cliente(correo="")

    def test_un_cliente_con_equipos_no_se_borra(self):
        equipo = crear_equipo()
        with self.assertRaises(ProtectedError):
            equipo.cliente.delete()

    def test_la_base_impide_borrar_un_cliente_con_equipos_aunque_se_salte_django(self):
        equipo = crear_equipo()
        with self.assertRaises(IntegrityError), transaction.atomic():
            with connection.cursor() as cursor:
                cursor.execute(
                    "DELETE FROM clientes_cliente WHERE id = %s", [equipo.cliente_id]
                )
            connection.check_constraints()

    def test_la_cuenta_de_un_cliente_no_se_borra(self):
        cliente = crear_cliente(con_cuenta=True)
        with self.assertRaises(ProtectedError):
            cliente.usuario.delete()


class EquipoTests(TestCase):
    def test_la_fabrica_crea_equipos_validos(self):
        equipo = crear_equipo()
        equipo.full_clean()

    def test_el_numero_de_serie_se_guarda_en_mayusculas(self):
        self.assertEqual(
            crear_equipo(numero_serie="r58t-90ab").numero_serie, "R58T-90AB"
        )

    def test_la_base_rechaza_un_numero_de_serie_en_minusculas(self):
        equipo = crear_equipo()
        with self.assertRaises(IntegrityError), transaction.atomic():
            Equipo.objects.filter(pk=equipo.pk).update(numero_serie="abc-123")

    def test_un_cliente_no_repite_numero_de_serie(self):
        cliente = crear_equipo(numero_serie="SERIE-1").cliente
        for serie in ("SERIE-1", "serie-1"):
            with (
                self.subTest(serie=serie),
                self.assertRaises(IntegrityError),
                transaction.atomic(),
            ):
                crear_equipo(cliente, numero_serie=serie)
        repetido = Equipo(
            cliente=cliente,
            tipo="celular",
            marca="Samsung",
            modelo="A54",
            numero_serie="SERIE-1",
        )
        with self.assertRaises(ValidationError) as error:
            repetido.full_clean()
        self.assertEqual(
            error.exception.messages,
            ["Este cliente ya tiene un equipo con ese número de serie."],
        )

    def test_otro_cliente_si_puede_tener_el_mismo_numero_de_serie(self):
        """Un aparato vendido se da de alta otra vez con su dueño nuevo."""
        crear_equipo(numero_serie="SERIE-1")
        crear_equipo(numero_serie="serie-1").full_clean()
        self.assertEqual(Equipo.objects.filter(numero_serie="SERIE-1").count(), 2)

    def test_un_equipo_no_pasa_a_un_cliente_que_ya_tiene_esa_serie(self):
        equipo, otro = (crear_equipo(numero_serie="SERIE-1") for _ in range(2))
        with self.assertRaises(IntegrityError), transaction.atomic():
            Equipo.objects.filter(pk=equipo.pk).update(cliente=otro.cliente)

    def test_la_restriccion_no_agrega_validadores_a_la_api(self):
        """Con ``fields``, DRF pondría el error fuera de ``numeroSerie``."""
        self.assertEqual(EquipoEscrituraSerializer().validators, [])

    def test_el_tipo_solo_acepta_sus_opciones(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            crear_equipo(tipo="consola")

    def test_un_equipo_con_ordenes_no_se_borra(self):
        orden = crear_orden()
        with self.assertRaises(ProtectedError):
            orden.equipo.delete()


class PanelDeClientesTests(TestCase):
    def setUp(self):
        self.client.force_login(
            Usuario.objects.create_superuser("jefe", "jefe@example.com", "x")
        )
        self.equipo = crear_equipo(
            crear_cliente(nombre_completo="Rosa Méndez"), numero_serie="XYZ-9"
        )

    def test_clientes_con_busqueda_y_filtros(self):
        respuesta = self.client.get(
            "/django-admin/clientes/cliente/",
            {"q": "Rosa", "usuario__isempty": "1"},
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertContains(respuesta, "Rosa Méndez")

    def test_equipos_con_busqueda_y_filtros(self):
        respuesta = self.client.get(
            "/django-admin/clientes/equipo/", {"q": "XYZ", "tipo": "celular"}
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertContains(respuesta, "XYZ-9")

    def test_clientes_y_equipos_se_pueden_editar(self):
        for ruta in (
            f"/django-admin/clientes/cliente/{self.equipo.cliente_id}/change/",
            f"/django-admin/clientes/equipo/{self.equipo.pk}/change/",
        ):
            with self.subTest(ruta=ruta):
                respuesta = self.client.get(ruta)
                self.assertEqual(respuesta.status_code, 200)
                self.assertContains(respuesta, 'name="_save"')

    def guardar_cliente(self, cliente, ruta, **campos):
        return self.client.post(
            f"/django-admin/clientes/cliente/{ruta}/",
            {
                "nombre_completo": cliente.nombre_completo,
                "telefono": cliente.telefono,
                "fecha_registro_0": "2026-01-01",
                "fecha_registro_1": "10:00:00",
                "equipos-TOTAL_FORMS": 0,
                "equipos-INITIAL_FORMS": 0,
                **campos,
            },
        )

    def guardar_equipo(self, equipo, cliente):
        return self.client.post(
            f"/django-admin/clientes/equipo/{equipo.pk}/change/",
            {
                "cliente": cliente.pk,
                "tipo": equipo.tipo,
                "marca": "Corregida",
                "modelo": equipo.modelo,
                "numero_serie": equipo.numero_serie,
                "color": equipo.color,
            },
        )

    def enviar_equipo(self, ruta, cliente, serie):
        return self.client.post(
            f"/django-admin/clientes/equipo/{ruta}/",
            {
                "cliente": cliente.pk,
                "tipo": "celular",
                "marca": "Samsung",
                "modelo": "Galaxy A54",
                "numero_serie": serie,
            },
        )

    def test_la_cuenta_ligada_no_cambia_al_editar_un_cliente(self):
        cuenta = crear_usuario(Rol.CLIENTE)
        sin_cuenta, con_cuenta = crear_cliente(), crear_cliente(con_cuenta=True)
        original = con_cuenta.usuario
        for cliente, enviado in (
            (sin_cuenta, cuenta.pk),
            (con_cuenta, cuenta.pk),
            (con_cuenta, ""),
        ):
            respuesta = self.guardar_cliente(
                cliente, f"{cliente.pk}/change", usuario=enviado, direccion="Nueva"
            )
            self.assertEqual(respuesta.status_code, 302)
        sin_cuenta.refresh_from_db()
        con_cuenta.refresh_from_db()
        self.assertEqual((sin_cuenta.usuario, con_cuenta.usuario), (None, original))
        self.assertEqual(sin_cuenta.direccion, "Nueva")

    def test_un_cliente_nuevo_se_da_de_alta_sin_cuenta(self):
        cuenta = crear_usuario(Rol.CLIENTE)
        nuevo = Cliente(nombre_completo="Ana Ruiz", telefono="4180000000")
        respuesta = self.guardar_cliente(nuevo, "add", usuario=cuenta.pk)
        self.assertEqual(respuesta.status_code, 302)
        self.assertIsNone(Cliente.objects.get(nombre_completo="Ana Ruiz").usuario)

    def test_un_equipo_con_ordenes_no_cambia_de_cliente(self):
        """QA-14: con el equipo cambiarían de dueño sus órdenes."""
        crear_orden(equipo=self.equipo)
        respuesta = self.guardar_equipo(self.equipo, crear_cliente())
        self.assertEqual(respuesta.status_code, 302)
        dueno = self.equipo.cliente_id
        self.equipo.refresh_from_db()
        # Lo demás del equipo sí se guardó.
        self.assertEqual(
            (self.equipo.cliente_id, self.equipo.marca), (dueno, "Corregida")
        )

    def test_un_equipo_sin_ordenes_si_cambia_de_cliente(self):
        otro = crear_cliente()
        self.guardar_equipo(self.equipo, otro)
        self.equipo.refresh_from_db()
        self.assertEqual(self.equipo.cliente_id, otro.pk)

    def test_un_equipo_ajeno_no_se_toma_desde_la_ficha_de_otro_cliente(self):
        crear_orden(equipo=self.equipo)
        dueno, otro = self.equipo.cliente_id, crear_cliente()
        self.guardar_cliente(
            otro,
            f"{otro.pk}/change",
            **{
                "equipos-TOTAL_FORMS": 1,
                "equipos-INITIAL_FORMS": 1,
                "equipos-0-id": self.equipo.pk,
                "equipos-0-cliente": otro.pk,
                "equipos-0-tipo": self.equipo.tipo,
                "equipos-0-marca": self.equipo.marca,
                "equipos-0-modelo": self.equipo.modelo,
                "equipos-0-numero_serie": self.equipo.numero_serie,
            },
        )
        self.equipo.refresh_from_db()
        self.assertEqual(self.equipo.cliente_id, dueno)

    def filas(self, *equipos):
        """Los equipos en línea de la ficha: ``(equipo o None, serie, extras)``."""
        datos = {
            "equipos-TOTAL_FORMS": len(equipos),
            "equipos-INITIAL_FORMS": sum(1 for fila in equipos if fila[0]),
        }
        for numero, (equipo, serie, *extras) in enumerate(equipos):
            fila = {
                "id": equipo.pk if equipo else "",
                "tipo": "celular",
                "marca": "Samsung",
                "modelo": "Galaxy A54",
                "numero_serie": serie,
                **(extras[0] if extras else {}),
            }
            for campo, valor in fila.items():
                datos[f"equipos-{numero}-{campo}"] = valor
        return datos

    def assertSerieRepetida(self, respuesta):
        self.assertContains(respuesta, MENSAJE_SERIE_REPETIDA_DEL_CLIENTE, count=1)

    def test_el_formulario_de_equipo_avisa_de_la_serie_repetida(self):
        dueno = self.equipo.cliente
        otro = crear_equipo(dueno, numero_serie="XYZ-10")
        con_ordenes = crear_equipo(dueno, numero_serie="XYZ-11")
        # Con órdenes, el cliente es de solo lectura y Django no lo revisa solo.
        crear_orden(equipo=con_ordenes)
        for ruta, serie in (
            ("add", "XYZ-9"),
            ("add", "xyz-9"),
            (f"{otro.pk}/change", "XYZ-9"),
            (f"{con_ordenes.pk}/change", "XYZ-9"),
            (f"{con_ordenes.pk}/change", "xyz-9"),
        ):
            with self.subTest(ruta=ruta, serie=serie):
                self.assertSerieRepetida(self.enviar_equipo(ruta, dueno, serie))
        self.assertEqual(dueno.equipos.filter(numero_serie="XYZ-9").count(), 1)

    def test_el_formulario_de_equipo_permite_la_serie_con_otro_cliente(self):
        otro = crear_cliente()
        respuesta = self.enviar_equipo("add", otro, "XYZ-9")
        self.assertEqual(respuesta.status_code, 302)
        self.assertTrue(otro.equipos.filter(numero_serie="XYZ-9").exists())

    def test_la_ficha_del_equipo_guarda_la_serie_en_mayusculas(self):
        dueno = self.equipo.cliente
        con_ordenes = crear_equipo(dueno, numero_serie="XYZ-11")
        crear_orden(equipo=con_ordenes)
        for ruta, serie in (
            ("add", "nueva-1a"),
            (f"{self.equipo.pk}/change", "editada-1a"),
            # La misma serie, en minúsculas, no choca consigo misma.
            (f"{self.equipo.pk}/change", "Editada-1a"),
            (f"{con_ordenes.pk}/change", "con-orden-1a"),
            # Justo en el máximo después de alargarse.
            ("add", "a" * 58 + "ß"),
        ):
            with self.subTest(ruta=ruta, serie=serie):
                respuesta = self.enviar_equipo(ruta, dueno, serie)
                self.assertEqual(respuesta.status_code, 302)
                self.assertTrue(dueno.equipos.filter(numero_serie=serie.upper()))
        self.assertEqual(dueno.equipos.count(), 4)

    def test_los_equipos_en_linea_guardan_la_serie_en_mayusculas(self):
        dueno = self.equipo.cliente
        respuesta = self.guardar_cliente(
            dueno,
            f"{dueno.pk}/change",
            **self.filas((self.equipo, "editada-1a"), (None, "nueva-1a")),
        )
        self.assertEqual(respuesta.status_code, 302)
        self.assertEqual(
            list(dueno.equipos.order_by("pk").values_list("numero_serie", flat=True)),
            ["EDITADA-1A", "NUEVA-1A"],
        )

    def test_una_serie_que_se_alarga_de_mas_avisa_junto_a_su_campo(self):
        """«ß» pasa a «SS»: 60 caracteres escritos serían 61 guardados."""
        dueno = self.equipo.cliente
        serie = "a" * 59 + "ß"
        ficha = self.enviar_equipo("add", dueno, serie)
        self.assertEqual(ficha.status_code, 200)
        errores = [ficha.context["adminform"].form.errors]
        en_linea = self.guardar_cliente(
            dueno, f"{dueno.pk}/change", **self.filas((None, serie))
        )
        self.assertEqual(en_linea.status_code, 200)
        errores += en_linea.context["inline_admin_formsets"][0].formset.errors
        for error in errores:
            self.assertEqual(list(error), ["numero_serie"])
            self.assertIn("60", error["numero_serie"][0])
        self.assertEqual(dueno.equipos.get(), self.equipo)

    def test_un_cambio_al_cliente_que_ya_tiene_la_serie_avisa(self):
        otro = crear_equipo(numero_serie="XYZ-9").cliente
        self.assertSerieRepetida(self.guardar_equipo(self.equipo, otro))

    def test_los_equipos_en_linea_avisan_de_la_serie_repetida(self):
        dueno = self.equipo.cliente
        segundo = crear_equipo(dueno, numero_serie="XYZ-10")
        for caso, filas in {
            "fila nueva con una serie que ya tiene": [
                (self.equipo, "XYZ-9"),
                (segundo, "XYZ-10"),
                (None, "XYZ-9"),
            ],
            "fila nueva sin mandar la existente": [(None, "xyz-9")],
            "dos filas nuevas iguales": [(None, "NUEVA-1"), (None, "NUEVA-1")],
            "dos filas nuevas con distintas mayúsculas": [
                (None, "nueva-1"),
                (None, "Nueva-1"),
            ],
            "edición a la serie de otra fila": [
                (self.equipo, "XYZ-9"),
                (segundo, "XYZ-9"),
            ],
        }.items():
            with self.subTest(caso=caso):
                respuesta = self.guardar_cliente(
                    dueno, f"{dueno.pk}/change", **self.filas(*filas)
                )
                self.assertSerieRepetida(respuesta)
        # Intercambiar las series: la base no lo acepta paso a paso.
        respuesta = self.guardar_cliente(
            dueno,
            f"{dueno.pk}/change",
            **self.filas((self.equipo, "XYZ-10"), (segundo, "XYZ-9")),
        )
        self.assertContains(respuesta, MENSAJE_SERIE_REPETIDA_DEL_CLIENTE, count=2)
        self.assertEqual(
            list(dueno.equipos.order_by("pk").values_list("numero_serie", flat=True)),
            ["XYZ-9", "XYZ-10"],
        )

    def test_un_cliente_nuevo_no_se_guarda_con_dos_equipos_iguales(self):
        nuevo = Cliente(nombre_completo="Ana Ruiz", telefono="4180000000")
        respuesta = self.guardar_cliente(
            nuevo, "add", **self.filas((None, "NUEVA-1"), (None, "NUEVA-1"))
        )
        self.assertSerieRepetida(respuesta)
        self.assertFalse(Cliente.objects.filter(nombre_completo="Ana Ruiz").exists())

    def test_los_equipos_en_linea_se_guardan_si_no_se_repiten(self):
        nuevo = Cliente(nombre_completo="Ana Ruiz", telefono="4180000000")
        # La serie es de un equipo de Rosa; una fila borrada tampoco estorba.
        respuesta = self.guardar_cliente(
            nuevo,
            "add",
            **self.filas((None, "XYZ-9"), (None, "XYZ-9", {"DELETE": "on"})),
        )
        self.assertEqual(respuesta.status_code, 302)
        ana = Cliente.objects.get(nombre_completo="Ana Ruiz")
        self.assertEqual(ana.equipos.get().numero_serie, "XYZ-9")

    AVISO_DE_CUENTA = "su cuenta del portal está activa. Desactívala primero"

    def borrar(self, *clientes, en_lote=False):
        ruta = "/django-admin/clientes/cliente/"
        if not en_lote:
            return self.client.post(
                f"{ruta}{clientes[0].pk}/delete/", {"post": "yes"}, follow=True
            )
        return self.client.post(
            ruta,
            {
                "action": "delete_selected",
                "_selected_action": [cliente.pk for cliente in clientes],
                "post": "yes",
            },
            follow=True,
        )

    def existe(self, cliente):
        return Cliente.objects.filter(pk=cliente.pk).exists()

    def test_un_cliente_con_cuenta_activa_no_se_borra(self):
        cliente = crear_cliente(con_cuenta=True)
        confirmacion = self.client.get(
            f"/django-admin/clientes/cliente/{cliente.pk}/delete/"
        )
        self.assertContains(confirmacion, self.AVISO_DE_CUENTA)
        for en_lote in (False, True):
            with self.subTest(en_lote=en_lote):
                respuesta = self.borrar(cliente, en_lote=en_lote)
                self.assertContains(respuesta, self.AVISO_DE_CUENTA)
                self.assertTrue(self.existe(cliente))

    def test_si_uno_del_lote_tiene_cuenta_activa_no_se_borra_ninguno(self):
        libre, bloqueado = crear_cliente(), crear_cliente(con_cuenta=True)
        respuesta = self.borrar(libre, bloqueado, en_lote=True)
        self.assertContains(respuesta, f"{bloqueado}: {self.AVISO_DE_CUENTA}")
        self.assertNotContains(respuesta, f"{libre}: {self.AVISO_DE_CUENTA}")
        self.assertTrue(self.existe(libre) and self.existe(bloqueado))

    def test_se_borra_un_cliente_sin_cuenta_o_con_la_cuenta_desactivada(self):
        for en_lote in (False, True):
            desactivado = crear_cliente(
                usuario=crear_usuario("cliente", is_active=False)
            )
            for cliente in (crear_cliente(), desactivado):
                with self.subTest(cliente=str(cliente), en_lote=en_lote):
                    self.borrar(cliente, en_lote=en_lote)
                    self.assertFalse(self.existe(cliente))
            # La cuenta no se va con el cliente.
            self.assertTrue(Usuario.objects.filter(pk=desactivado.usuario_id).exists())

    def test_con_equipos_no_se_borra_aunque_la_cuenta_este_desactivada(self):
        cliente = crear_cliente(usuario=crear_usuario("cliente", is_active=False))
        crear_equipo(cliente)
        for en_lote in (False, True):
            with self.subTest(en_lote=en_lote):
                respuesta = self.borrar(cliente, en_lote=en_lote)
                self.assertNotContains(respuesta, self.AVISO_DE_CUENTA)
                self.assertTrue(self.existe(cliente))

"""Llenar la caché no borra un bloqueo vigente (secciones 4.2 y 8.3)."""

from datetime import timedelta
from unittest import mock

from django.core.cache import cache, caches
from django.db import connection
from django.test import SimpleTestCase, TestCase
from django.utils import timezone

from config.settings import base

# Como las llaves reales de bloqueo: de las primeras por orden alfabético.
LLAVE_DE_BLOQUEO = "cuentas:login:bloqueo:usuario:" + "0" * 64
OPCIONES = base.CACHES["default"]["OPTIONS"]


class ConfiguracionDeLaCacheTests(SimpleTestCase):
    def test_valores_publicados(self):
        self.assertEqual(
            OPCIONES, {"MAX_ENTRIES": 10_000, "CULL_FREQUENCY": 1_000_000_000}
        )


class LlenarLaCacheTests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        cache.set(LLAVE_DE_BLOQUEO, "bloqueada", 900)

    def llenar(self, cuantas, prefijo="throttle", segundos=600):
        """Agrega entradas directo a la tabla: con ``cache.set`` tardaría mucho."""
        expira = connection.ops.adapt_datetimefield_value(
            (timezone.now() + timedelta(seconds=segundos)).replace(microsecond=0)
        )
        with connection.cursor() as cursor:
            cursor.executemany(
                "INSERT INTO cache_tecnofix (cache_key, value, expires)"
                " VALUES (%s, %s, %s)",
                [
                    (cache.make_key(f"{prefijo}:{numero}"), "gASUAC4=", expira)
                    for numero in range(cuantas)
                ],
            )

    def entradas(self):
        with connection.cursor() as cursor:
            cursor.execute("SELECT COUNT(*) FROM cache_tecnofix")
            return cursor.fetchone()[0]

    def test_pasarse_del_limite_no_borra_el_bloqueo(self):
        self.llenar(OPCIONES["MAX_ENTRIES"] * 2)
        antes = self.entradas()
        for numero in range(5):
            cache.set(f"nueva:{numero}", 1, 60)
        self.assertEqual(cache.get(LLAVE_DE_BLOQUEO), "bloqueada")
        self.assertEqual(self.entradas(), antes + 5)

    def test_al_pasarse_si_borra_lo_vencido(self):
        self.llenar(OPCIONES["MAX_ENTRIES"] + 1, prefijo="vencida", segundos=-60)
        cache.set("nueva", 1, 60)
        self.assertEqual(cache.get(LLAVE_DE_BLOQUEO), "bloqueada")
        self.assertEqual(self.entradas(), 2)

    def test_con_los_valores_de_django_si_se_borraria(self):
        """Control: demuestra que las dos pruebas anteriores miden el defecto."""
        respaldo = caches["default"]
        with (
            mock.patch.object(respaldo, "_max_entries", 300),
            mock.patch.object(respaldo, "_cull_frequency", 3),
        ):
            self.llenar(400)
            cache.set("nueva", 1, 60)
        self.assertIsNone(cache.get(LLAVE_DE_BLOQUEO))

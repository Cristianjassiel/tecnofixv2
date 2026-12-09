"""FiltroBusqueda: el parámetro q busca en varios campos a la vez."""

from django.contrib.auth import get_user_model
from django.test import SimpleTestCase

from apps.core.filtros import FiltroBusqueda


class FiltroBusquedaTests(SimpleTestCase):
    def setUp(self):
        self.consulta = get_user_model().objects.all()

    def test_sin_texto_no_filtra(self):
        filtro = FiltroBusqueda(campos=["username"])
        self.assertIs(filtro.filter(self.consulta, "   "), self.consulta)

    def test_busca_en_todos_los_campos(self):
        filtro = FiltroBusqueda(campos=["username", "email"])
        sql = str(filtro.filter(self.consulta, "ana").query).lower()
        self.assertIn("username", sql)
        self.assertIn("email", sql)
        self.assertIn(" or ", sql)

    def test_limite_de_100_caracteres(self):
        self.assertEqual(FiltroBusqueda(campos=["username"]).extra["max_length"], 100)

    def test_exige_campos(self):
        with self.assertRaises(ValueError):
            FiltroBusqueda(campos=[])

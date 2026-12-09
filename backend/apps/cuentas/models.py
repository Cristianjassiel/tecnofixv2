"""MARCADOR PROVISIONAL del arquitecto (fase B1, secciones 3.1 y 6.3).

Django exige el usuario personalizado desde la primera migración, así que el
arquitecto deja este modelo mínimo. A partir de la fase B2 este archivo es del
agente de base de datos, que lo completa con los campos de la sección 6.1
mediante migraciones nuevas encima de la 0001.
"""

from django.contrib.auth.models import AbstractUser


class Usuario(AbstractUser):
    pass

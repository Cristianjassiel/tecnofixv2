"""Lectura del cuerpo de las peticiones: lo ilegible es un 400, nunca un 500 (5.4).

Lo carga ``rest_framework.views`` (``DEFAULT_PARSER_CLASSES``), así que no puede
importar ``apps.core.errores``: sería una importación circular.
"""

from djangorestframework_camel_case.parser import CamelCaseJSONParser
from rest_framework.exceptions import ParseError


class LectorJson(CamelCaseJSONParser):
    """El lector de JSON de siempre, que además rechaza el JSON demasiado anidado."""

    def parse(self, stream, media_type=None, parser_context=None):
        try:
            return super().parse(stream, media_type, parser_context)
        except RecursionError as error:
            raise ParseError() from error

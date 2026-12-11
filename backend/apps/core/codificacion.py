"""Revisión de la codificación de las peticiones (sección 5.4)."""

from apps.core.errores import error_400


class RevisarCodificacion:
    """Rechaza las peticiones cuyo ``charset`` no sirve para leer texto.

    Python conoce codificaciones que no son de texto (``hex``, ``zlib``). Con
    una de ellas fallaría la lectura del JSON y de los formularios; por eso se
    revisa antes que todo.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.encoding:
            try:
                b"a".decode(request.encoding, "replace")
            except (LookupError, UnicodeError):
                return error_400(request)
        return self.get_response(request)

"""Límites de peticiones de ``login`` y ``recuperar`` (4.2 y 8.3), exactos también
con peticiones simultáneas (QA-21) y siempre por IP (QA-25).

El límite de Django REST Framework lee la lista de peticiones de la caché, decide
y la guarda en pasos separados: dos procesos que la leían a la vez se pisaban.
Aquí esos pasos ocurren por turnos, uno por clave.
"""

from contextlib import contextmanager

from django.db import connection, transaction
from rest_framework.throttling import ScopedRateThrottle


@contextmanager
def _turno(cache, clave):
    """Transacción corta en la que nadie más cuenta con la misma ``clave``.

    La caché vive en la misma base de datos, así que su escritura y el turno
    terminan juntos, en el commit. ``durable`` impide que otra transacción la
    envuelva: el turno duraría hasta el final de esa, con la revisión de la
    contraseña incluida.
    """
    with transaction.atomic(durable=True):
        if connection.vendor == "postgresql":
            with connection.cursor() as cursor:
                cursor.execute(
                    "SELECT pg_advisory_xact_lock(hashtextextended(%s, 0))", [clave]
                )
        else:
            # SQLite solo admite un escritor. Si la transacción empieza
            # escribiendo (aunque no borre nada), espera su turno; si empezara
            # leyendo, la escritura posterior fallaría sin esperar.
            cache.delete(f"turno:{clave}")
        yield


class LimiteDeAlcanceExacto(ScopedRateThrottle):
    """``ScopedRateThrottle`` que cuenta por IP y decide en un solo paso."""

    def get_cache_key(self, request, view):
        # El de DRF cuenta por usuario cuando hay sesión: cada cuenta daría un
        # contador nuevo. ``get_ident`` es la IP y respeta ``NUM_PROXIES``.
        return self.cache_format % {
            "scope": self.scope,
            "ident": self.get_ident(request),
        }

    def allow_request(self, request, view):
        self.scope = view.throttle_scope
        with _turno(self.cache, self.get_cache_key(request, view)):
            # Lee la caché y la hora ya con el turno tomado.
            return super().allow_request(request, view)

"""Deja la base lista justo antes de la revisión (documento técnico, sección 14.1).

``python manage.py preparar_demo --no-input``:

1. ``migrate``: aplica las migraciones (los grupos de roles y el contador de
   folios llegan con ellas).
2. ``flush``: borra **todos** los datos de la base, incluidos los
   superusuarios.
3. ``createcachetable``: tabla de la caché compartida (bloqueo de login).
4. ``seed_demo``: carga los datos de demostración.
5. Comprueba los casos del guion y falla si falta alguno.

En la revisión corre dentro del contenedor de la API, sin nadie que conteste:
por eso se usa siempre con ``--no-input``. Sin esa opción pide confirmación.
"""

from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError

from apps.core.management.commands.seed_demo import (
    FOLIO_COTIZACION_PENDIENTE_DE_MARIA,
    FOLIO_ENTREGADA_HACE_5_DIAS,
    FOLIO_ENTREGADA_HACE_45_DIAS,
    FOLIO_RECHAZADA,
    FOLIO_RECIBIDA_ASIGNADA_A_LUIS,
    FOLIO_TERMINADA,
    comprobar_casos_del_guion,
)

CASOS_DEL_GUION = (
    (FOLIO_COTIZACION_PENDIENTE_DE_MARIA, "maria: revisión con cotización pendiente"),
    (FOLIO_RECIBIDA_ASIGNADA_A_LUIS, "recibida y asignada a luis"),
    (FOLIO_TERMINADA, "terminada, para entrega y cobro"),
    (FOLIO_RECHAZADA, "rechazada, para devolución con cobro de diagnóstico"),
    (FOLIO_ENTREGADA_HACE_5_DIAS, "entregada hace 5 días, sin calificar"),
    (FOLIO_ENTREGADA_HACE_45_DIAS, "entregada hace 45 días, garantía vencida"),
)


class Command(BaseCommand):
    help = (
        "Deja la base lista para la revisión: migrate, flush (borra TODOS los "
        "datos, incluidos los superusuarios), createcachetable y seed_demo, y "
        "comprueba los casos del guion. En el contenedor de la revisión se corre "
        "sin interacción: python manage.py preparar_demo --no-input."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--no-input",
            "--noinput",
            action="store_false",
            dest="interactive",
            help=(
                "No pide confirmación. Obligatoria cuando no hay nadie que conteste, "
                "como dentro del contenedor de la revisión."
            ),
        )

    def handle(self, *args, **opciones):
        verbosidad = opciones["verbosity"]
        if opciones["interactive"]:
            respuesta = input(
                "Esto borra TODOS los datos de la base, incluidos los superusuarios, "
                "y carga los datos de demostración.\n"
                "Escribe «si» para continuar: "
            )
            if respuesta.strip().lower() not in ("si", "sí"):
                raise CommandError("Cancelado: la base no se modificó.")

        call_command("migrate", interactive=False, verbosity=verbosidad)
        call_command("flush", interactive=False, verbosity=verbosidad)
        call_command("createcachetable", verbosity=verbosidad)
        call_command("seed_demo", verbosity=verbosidad, stdout=self.stdout)

        faltantes = comprobar_casos_del_guion()
        if faltantes:
            raise CommandError("Faltan casos del guion: " + "; ".join(faltantes))
        self.stdout.write(self.style.SUCCESS("Base lista para la revisión."))
        for folio, descripcion in CASOS_DEL_GUION:
            self.stdout.write(f"  #{folio}: {descripcion}")

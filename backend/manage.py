#!/usr/bin/env python
"""Utilidad de línea de comandos de Django para TecnoFix Dolores."""

import os
import sys

from config.entorno import cargar_archivo_de_entorno


def main():
    cargar_archivo_de_entorno()
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")
    from django.core.management import execute_from_command_line

    execute_from_command_line(sys.argv)


if __name__ == "__main__":
    main()

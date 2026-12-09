"""Crea la fila única del contador de folios: el primer folio será 1001 (sección 6.1)."""

from django.db import migrations

ID_DEL_CONTADOR = 1
ULTIMO_FOLIO_INICIAL = 1000


def crear_contador(apps, schema_editor):
    ContadorFolio = apps.get_model("ordenes", "ContadorFolio")
    ContadorFolio.objects.get_or_create(
        pk=ID_DEL_CONTADOR, defaults={"valor": ULTIMO_FOLIO_INICIAL}
    )


def borrar_contador(apps, schema_editor):
    ContadorFolio = apps.get_model("ordenes", "ContadorFolio")
    ContadorFolio.objects.filter(pk=ID_DEL_CONTADOR).delete()


class Migration(migrations.Migration):
    dependencies = [
        ("ordenes", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(crear_contador, borrar_contador),
    ]

"""Crea los cuatro grupos de roles (documento técnico, secciones 6.1 y 6.3).

Los grupos no llevan permisos de Django: la matriz de permisos vive en
``apps/cuentas/permisos.py`` (agente de autenticación). Los nombres se escriben
aquí tal cual, sin importar el modelo, para que la migración no cambie si el
código cambia después.
"""

from django.db import migrations

GRUPOS_DE_ROLES = ("Cliente", "Recepcionista", "Tecnico", "Administrador")


def crear_grupos(apps, schema_editor):
    Group = apps.get_model("auth", "Group")
    for nombre in GRUPOS_DE_ROLES:
        Group.objects.get_or_create(name=nombre)


def borrar_grupos(apps, schema_editor):
    Group = apps.get_model("auth", "Group")
    Group.objects.filter(name__in=GRUPOS_DE_ROLES).delete()


class Migration(migrations.Migration):
    dependencies = [
        ("auth", "0012_alter_user_first_name_max_length"),
        ("cuentas", "0002_campos_del_usuario"),
    ]

    operations = [
        migrations.RunPython(crear_grupos, borrar_grupos),
    ]

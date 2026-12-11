from django.apps import apps as installed_apps
from django.contrib.auth.management import create_permissions
from django.db import migrations

PERMISSION_NAMES = {
    "agent.add_alwaysonagentinstance": "Start always-on agent instances, and see the ones you started",
    "agent.push_events_alwaysonagentinstance": "Send events to your own always-on agent instances",
    "agent.view_alwaysonagentinstance": "See everyone's always-on agent instances",
    "agent.manage_alwaysonagentinstance": "Pause, resume and terminate anyone's always-on agent instances",
}


def set_permission_names(apps, schema_editor):
    create_permissions(installed_apps.get_app_config("agent"), verbosity=0)

    permission_model = apps.get_model("auth", "Permission")
    for code, name in PERMISSION_NAMES.items():
        app_label, codename = code.split(".")
        permission_model.objects.filter(content_type__app_label=app_label, codename=codename).update(name=name)


class Migration(migrations.Migration):
    dependencies = [
        ("account", "0016_drop_django_admin"),
        ("agent", "0040_always_on_agent_instance_manage_permission"),
        ("auth", "0012_alter_user_first_name_max_length"),
    ]

    operations = [migrations.RunPython(set_permission_names, migrations.RunPython.noop)]

from django.db import migrations, models
from django.db.models import F


def backfill_finished_at(apps, schema_editor):
    events = apps.get_model("agent", "AlwaysOnAgentEvent")
    events.objects.filter(status__in=["finished", "failed"]).update(finished_at=F("updated_at"))


class Migration(migrations.Migration):

    dependencies = [
        ('agent', '0042_always_on_agent_instance_terminated_status'),
    ]

    operations = [
        migrations.AddField(
            model_name='alwaysonagentevent',
            name='finished_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.RunPython(backfill_finished_at, migrations.RunPython.noop),
    ]

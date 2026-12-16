from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('agent', '0043_always_on_agent_event_finished_at'),
    ]

    operations = [
        migrations.AlterModelOptions(
            name='alwaysonagentinstance',
            options={'ordering': ['-created_at'], 'permissions': [('manage_alwaysonagentinstance', 'Can manage any always-on agent instance'), ('push_events_alwaysonagentinstance', 'Can push events to own always-on agent instances'), ('manage_own_alwaysonagentinstance', 'Can manage own always-on agent instances')]},
        ),
    ]

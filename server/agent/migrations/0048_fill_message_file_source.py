from django.apps.registry import Apps
from django.db import migrations
from django.db.backends.base.schema import BaseDatabaseSchemaEditor
from django.db.models import Case, Value, When


# Read from the text, which outlives the file and has named the agent since agents could send files.
def fill_file_source(apps: Apps, schema_editor: BaseDatabaseSchemaEditor) -> None:
    file_messages = apps.get_model("agent", "Message").objects.filter(type="file", file_source=None)
    file_messages.update(
        file_source=Case(When(text__startswith="The agent created ", then=Value("agent")), default=Value("user"))
    )


class Migration(migrations.Migration):
    # Apart from 0047, so the lock that adds the column is not held while the rows are filled.
    dependencies = [
        ("agent", "0047_message_file_source"),
    ]

    operations = [
        migrations.RunPython(fill_file_source, migrations.RunPython.noop),
    ]

from django.contrib.postgres.operations import AddIndexConcurrently
from django.db import migrations, models


class Migration(migrations.Migration):
    # Built concurrently, so messages can still be saved while the index is created on a large table.
    atomic = False

    dependencies = [
        ("agent", "0045_conversation_file_source"),
    ]

    operations = [
        AddIndexConcurrently(
            model_name="message",
            index=models.Index(fields=["conversation", "-created_at"], name="message_conversation_latest"),
        ),
    ]

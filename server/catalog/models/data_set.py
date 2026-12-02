from django.db import models


class DataSetManager(models.Manager):
    def get_queryset(self) -> models.QuerySet:
        return super().get_queryset().filter(is_temporary=False)


class DataSet(models.Model):
    name = models.CharField(max_length=30)
    language_model_provider = models.CharField(default="OpenAI")
    language_model = models.CharField(default="gpt-4o")
    embedding_provider = models.CharField(max_length=255, default="OpenAI")
    embedding_model = models.CharField(max_length=255, default="text-embedding-3-large")
    embedding_vector_dimensions = models.IntegerField(default=512)
    embedding_chunk_size = models.IntegerField(default=3000)
    embedding_chunk_overlap = models.IntegerField(default=150)
    is_temporary = models.BooleanField(
        default=False, db_comment="Created for a short-lived purpose, e.g. an evaluation run; hidden and deleted after."
    )
    sandbox_provider = models.CharField(
        max_length=255, blank=True, default="", db_comment="NAME of the sandbox provider; empty turns sandboxing off."
    )
    sandbox_persist_workspace = models.BooleanField(
        default=False, db_comment="Keep sandbox workspace files between sandbox sessions."
    )
    sandbox_max_memory_mb = models.PositiveIntegerField(
        null=True, blank=True, db_comment="Sandbox memory cap; empty uses the instance maximum."
    )
    sandbox_max_cpus = models.FloatField(
        null=True, blank=True, db_comment="Sandbox CPU cap; empty uses the instance maximum."
    )
    sandbox_max_workspace_mb = models.PositiveIntegerField(
        null=True, blank=True, db_comment="Sandbox workspace size cap; empty uses the instance maximum."
    )
    sandbox_max_command_timeout_seconds = models.PositiveIntegerField(
        null=True, blank=True, db_comment="Sandbox per-command time cap; empty uses the instance maximum."
    )

    objects = DataSetManager()
    all_objects = models.Manager()

    class Meta:
        db_table_comment = (
            "List of various data sets. One data set may be the whole company's content such as blog "
            "posts, or some part of it: a data set may be represent a brand or department."
        )

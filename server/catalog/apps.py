from django.apps import AppConfig


class CatalogConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "catalog"

    def ready(self) -> None:
        from catalog.entities.registry import entity_registry

        entity_registry.build_from_settings()

        # Imported here so a malformed ECL_OAUTH_FRONTEND_URL stops the server at startup, not on its first request.
        import catalog.integrations.oauth.config  # noqa: F401

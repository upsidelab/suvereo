import logging
from collections.abc import Callable
from typing import Any

from celery.exceptions import SoftTimeLimitExceeded
from django.db import transaction
from django.db.models import Q, QuerySet
from django.utils import timezone
from suvereo_common.sandbox import (
    BaseSandbox,
    BaseSandboxProvider,
    BaseSandboxService,
    ExecResult,
    SandboxError,
    SandboxResourcesConfig,
    SandboxUnavailable,
)
from suvereo_common.tools import BaseFileTool

from agent.core.registries.sandboxes import SandboxProviderRegistry
from agent.models import SandboxSession
from agent.sandbox.resources_config_resolver import SandboxResourcesConfigResolver
from agent.sandbox.workspace_snapshots import WorkspaceSnapshots
from pecl import settings

logger = logging.getLogger(__name__)


class SandboxService(BaseSandboxService):
    def __init__(
        self,
        provider_registry: SandboxProviderRegistry | None = None,
        resources_config_resolver: SandboxResourcesConfigResolver | None = None,
    ):
        self._provider_registry = provider_registry or SandboxProviderRegistry()
        self._resources_config_resolver = resources_config_resolver or SandboxResourcesConfigResolver()
        self._providers: dict[str, BaseSandboxProvider] = {}
        self._snapshots = WorkspaceSnapshots()

    def get(self, data_set_id: Any, scope: str, resources_config: SandboxResourcesConfig | None = None) -> BaseSandbox:
        provider = None
        created_refs: list[str] = []
        try:
            data_set = self._provider_registry.get_data_set(data_set_id)
            provider = self._provider_registry.provider_instance_for(data_set)
            with transaction.atomic(durable=True):
                session, _ = SandboxSession.objects.select_for_update().get_or_create(
                    data_set_id=data_set_id, scope=scope
                )
                session.data_set = data_set
                sandbox = self._attach_or_create(provider, session, resources_config, created_refs)
                session.last_used_at = timezone.now()
                session.save()
        except BaseException as e:
            for sandbox_ref in created_refs:
                self._destroy_ref_quietly(provider, sandbox_ref, scope)
            self._raise_as_sandbox_error(e)
        return sandbox

    def sandbox_class(self, data_set_id: Any) -> type[BaseSandbox]:
        provider_class = self._provider_class(data_set_id)
        if provider_class.SANDBOX is None:
            raise SandboxUnavailable(f"Sandbox provider '{provider_class.NAME}' doesn't set SANDBOX.")
        return provider_class.SANDBOX

    def tools(self, data_set_id: Any) -> list[type[BaseFileTool]]:
        return list(self._provider_class(data_set_id).TOOLS)

    def _provider_class(self, data_set_id: Any) -> type[BaseSandboxProvider]:
        try:
            return self._provider_registry.provider_class_for(self._provider_registry.get_data_set(data_set_id))
        except BaseException as e:
            self._raise_as_sandbox_error(e)

    def release(self, data_set_id: Any, scope: str) -> None:
        try:
            with transaction.atomic():
                session = (
                    SandboxSession.objects.select_for_update().filter(data_set_id=data_set_id, scope=scope).first()
                )
                if session:
                    self._save_and_destroy(session)
        except BaseException as e:
            self._raise_as_sandbox_error(e)

    def report_reset(self, data_set_id: Any, scope: str, result: ExecResult) -> ExecResult:
        sessions = SandboxSession.objects.filter(data_set_id=data_set_id, scope=scope)
        try:
            reset = sessions.exclude(unreported_reset="").values_list("unreported_reset", flat=True).first()
            if not reset or not sessions.filter(unreported_reset=reset).update(unreported_reset=""):
                return result
        except Exception:
            logger.exception("Could not report the restart of the sandbox of %s", scope)
            return result
        workspace_cleared = reset == SandboxSession.Reset.WORKSPACE_CLEARED
        return result.model_copy(update={"state_reset": True, "workspace_cleared": workspace_cleared})

    def release_expired(self) -> None:
        for session in self._expired_sessions(SandboxSession.objects.all()):
            with transaction.atomic():
                locked = self._expired_sessions(
                    SandboxSession.objects.select_for_update().filter(pk=session.pk)
                ).first()
                if locked:
                    self._destroy_quietly(locked, self._save_and_destroy)

    def release_sessions(self, sessions: QuerySet[SandboxSession]) -> list[SandboxSession]:
        locked = list(sessions)
        return [
            session for session in locked if session.sandbox_ref and not self._destroy_quietly(session, self._destroy)
        ]

    def _attach_or_create(
        self,
        provider: BaseSandboxProvider,
        session: SandboxSession,
        requested: SandboxResourcesConfig | None,
        created_refs: list[str],
    ) -> BaseSandbox:
        if self._can_reuse(provider, session):
            return provider.attach(session.sandbox_ref)
        restarted = session.started_at is not None
        if session.sandbox_ref:
            self._save_and_destroy(session)
        resources_config = self._resources_config_resolver.resolve(requested)
        labels = {"suvereo.sandbox": "1", "suvereo.data_set": str(session.data_set_id), "suvereo.scope": session.scope}
        sandbox_ref = provider.create(resources_config, labels)
        created_refs.append(sandbox_ref)
        sandbox = provider.attach(sandbox_ref)
        session.sandbox_ref = sandbox_ref
        session.provider = provider.NAME
        session.image = resources_config.image
        session.started_at = timezone.now()
        restored = self._snapshots.restore(session, sandbox)
        if restarted:
            session.unreported_reset = (
                SandboxSession.Reset.WORKSPACE_RESTORED if restored else SandboxSession.Reset.WORKSPACE_CLEARED
            )
        return sandbox

    @staticmethod
    def _can_reuse(provider: BaseSandboxProvider, session: SandboxSession) -> bool:
        too_old = session.started_at and session.started_at < timezone.now() - settings.SANDBOX_MAX_LIFETIME
        return bool(
            session.sandbox_ref
            and session.provider == provider.NAME
            and not too_old
            and provider.is_alive(session.sandbox_ref)
        )

    def _save_and_destroy(self, session: SandboxSession) -> None:
        if session.sandbox_ref and (provider := self._installed_provider(session.provider)):
            self._snapshots.save(session, lambda: provider.attach(session.sandbox_ref))
            session.save(update_fields=["snapshot"])
        self._destroy(session)

    def _destroy(self, session: SandboxSession) -> None:
        if session.sandbox_ref:
            if provider := self._installed_provider(session.provider):
                provider.destroy(session.sandbox_ref)
            else:
                logger.warning(
                    "Sandbox provider %s isn't installed; forgetting sandbox %s", session.provider, session.sandbox_ref
                )
        session.sandbox_ref = ""
        session.save()

    def _destroy_quietly(self, session: SandboxSession, destroy: Callable[[SandboxSession], None]) -> bool:
        try:
            destroy(session)
        except Exception:
            logger.exception("Could not destroy sandbox %s of %s", session.sandbox_ref, session.scope)
            return False
        return True

    @staticmethod
    def _destroy_ref_quietly(provider: BaseSandboxProvider, sandbox_ref: str, scope: str) -> None:
        try:
            provider.destroy(sandbox_ref)
        except Exception:
            logger.exception("Could not destroy sandbox %s of %s", sandbox_ref, scope)

    def _installed_provider(self, name: str) -> BaseSandboxProvider | None:
        if name not in self._providers:
            try:
                self._provider_registry.provider_class_by_name(name)
            except KeyError:
                return None
            self._providers[name] = self._provider_registry.provider_instance_by_name(name)
        return self._providers[name]

    @staticmethod
    def _raise_as_sandbox_error(error: BaseException) -> None:
        if isinstance(error, SandboxError | SoftTimeLimitExceeded) or not isinstance(error, Exception):
            raise error
        raise SandboxUnavailable(str(error)) from error

    @staticmethod
    def _expired_sessions(sessions: QuerySet[SandboxSession]) -> QuerySet[SandboxSession]:
        now = timezone.now()
        return sessions.exclude(sandbox_ref="").filter(
            Q(last_used_at__lt=now - settings.SANDBOX_IDLE_TIMEOUT)
            | Q(started_at__lt=now - settings.SANDBOX_MAX_LIFETIME - settings.SANDBOX_IDLE_TIMEOUT)
        )

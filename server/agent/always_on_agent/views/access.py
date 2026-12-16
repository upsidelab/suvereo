from django.contrib.auth.base_user import AbstractBaseUser
from django.db.models import Exists, OuterRef, Q, QuerySet
from django.shortcuts import get_object_or_404
from rest_framework.request import Request
from rest_framework.views import APIView

from account.authorization import (
    PERMISSIONS,
    datasets_with_permission,
    enforce_dataset_scoped_permission,
    has_dataset_perm,
)
from agent.models import Agent, AlwaysOnAgentInstance, AlwaysOnAgentInstanceOwner


def enforce_create_access(view: APIView, agent_id: int) -> Agent:
    agent = get_object_or_404(Agent, pk=agent_id)
    enforce_dataset_scoped_permission(
        view, PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.CREATE, agent.dataset, obscured_model=Agent
    )
    return agent


def instances_visible_to(request: Request) -> QuerySet[AlwaysOnAgentInstance]:
    view_all_datasets = datasets_with_permission(request.user, PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.VIEW_ALL)
    return (
        AlwaysOnAgentInstance.objects.select_related("agent", "conversation")
        .annotate(
            is_owner=Exists(AlwaysOnAgentInstanceOwner.objects.filter(instance=OuterRef("pk"), user=request.user))
        )
        .filter(Q(owners__user=request.user) | Q(agent__dataset__in=view_all_datasets))
        .distinct()
    )


def is_owner(user: AbstractBaseUser, instance: AlwaysOnAgentInstance) -> bool:
    return instance.owners.filter(user=user).exists()


def can_push_events(user: AbstractBaseUser, instance: AlwaysOnAgentInstance) -> bool:
    return is_owner(user, instance) and has_dataset_perm(
        user, PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.PUSH_EVENTS, instance.agent.dataset
    )


def can_manage_instance(user: AbstractBaseUser, instance: AlwaysOnAgentInstance) -> bool:
    dataset = instance.agent.dataset
    if has_dataset_perm(user, PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.MANAGE_ALL, dataset):
        return True
    return is_owner(user, instance) and has_dataset_perm(user, PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.MANAGE, dataset)


def enforce_manage_access(view: APIView, instance: AlwaysOnAgentInstance) -> None:
    if not can_manage_instance(view.request.user, instance):
        view.permission_denied(view.request)

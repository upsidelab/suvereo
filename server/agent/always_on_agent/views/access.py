from django.db.models import Q, QuerySet
from django.shortcuts import get_object_or_404
from rest_framework.request import Request
from rest_framework.views import APIView

from account.authorization import PERMISSIONS, datasets_with_permission, enforce_dataset_scoped_permission
from agent.models import Agent, AlwaysOnAgentInstance


def enforce_create_access(view: APIView, agent_id: int) -> Agent:
    agent = get_object_or_404(Agent, pk=agent_id)
    enforce_dataset_scoped_permission(
        view, PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.CREATE, agent.dataset, obscured_model=Agent
    )
    return agent


def instances_visible_to(request: Request) -> QuerySet[AlwaysOnAgentInstance]:
    view_all_datasets = datasets_with_permission(request.user, PERMISSIONS.ALWAYS_ON_AGENT_INSTANCE.VIEW_ALL)
    return AlwaysOnAgentInstance.objects.select_related("agent", "conversation").filter(
        Q(conversation__user=request.user) | Q(agent__dataset__in=view_all_datasets)
    )

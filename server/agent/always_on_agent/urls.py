from django.urls import path

from agent.always_on_agent.views import (
    AlwaysOnAgentDefinitionsView,
    AlwaysOnAgentEventDetailView,
    AlwaysOnAgentEventsView,
    AlwaysOnAgentInstanceDetailView,
    AlwaysOnAgentInstancesView,
)

urlpatterns = [
    path(
        "api/agents/<int:agent_id>/always-on-agent-definitions/",
        AlwaysOnAgentDefinitionsView.as_view(),
        name="always-on-agent-definitions",
    ),
    path(
        "api/agents/<int:agent_id>/always-on-agent-instances/",
        AlwaysOnAgentInstancesView.as_view(),
        name="always-on-agent-instances",
    ),
    path(
        "api/always-on-agent-instances/<int:instance_id>/",
        AlwaysOnAgentInstanceDetailView.as_view(),
        name="always-on-agent-instance-detail",
    ),
    path(
        "api/always-on-agent-instances/<int:instance_id>/events/",
        AlwaysOnAgentEventsView.as_view(),
        name="always-on-agent-events",
    ),
    path(
        "api/always-on-agent-instances/<int:instance_id>/events/<int:event_id>/",
        AlwaysOnAgentEventDetailView.as_view(),
        name="always-on-agent-event-detail",
    ),
]

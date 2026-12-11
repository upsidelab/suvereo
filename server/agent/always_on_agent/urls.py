from django.urls import path

from agent.always_on_agent.views import (
    AlwaysOnAgentDefinitionsView,
    AlwaysOnAgentEventDetailView,
    AlwaysOnAgentEventsView,
    AlwaysOnAgentInstanceDetailView,
    AlwaysOnAgentInstancesView,
    PauseInstanceView,
    ResumeInstanceView,
    StopInstanceView,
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
    path(
        "api/always-on-agent-instances/<int:instance_id>/pause/",
        PauseInstanceView.as_view(),
        name="always-on-agent-instance-pause",
    ),
    path(
        "api/always-on-agent-instances/<int:instance_id>/resume/",
        ResumeInstanceView.as_view(),
        name="always-on-agent-instance-resume",
    ),
    path(
        "api/always-on-agent-instances/<int:instance_id>/stop/",
        StopInstanceView.as_view(),
        name="always-on-agent-instance-stop",
    ),
]

from django.urls import path

from agent.conversation import views

urlpatterns = (
    path("api/conversations", views.ConversationListView.as_view(), name="conversation-list"),
    path("api/conversations/agents", views.ConversationAgentListView.as_view(), name="conversation-agent-list"),
    path("api/conversations/<int:conversation_id>", views.ConversationView.as_view(), name="conversation-details"),
    path(
        "api/conversations/<int:conversation_id>/upload/",
        views.ConversationFileUploadView.as_view(),
        name="conversation-upload",
    ),
    path(
        "api/conversations/<int:conversation_id>/files/<int:file_id>",
        views.ConversationFileDownloadView.as_view(),
        name="conversation-file-download",
    ),
    path("api/supported-file-types/", views.SupportedFileTypesView.as_view(), name="supported-file-types"),
    path("api/messages/<int:id>/feedback/", views.MessageFeedbackView.as_view()),
)

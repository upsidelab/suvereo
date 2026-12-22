from django.db.models import QuerySet
from django_filters import ChoiceFilter, FilterSet
from rest_framework.filters import SearchFilter
from rest_framework.request import Request
from rest_framework.views import APIView
from utils.filters import TRUE, IdFilter, MineFilter

from agent.models import Agent, Conversation


class ConversationFilter(FilterSet):
    data_set_id = IdFilter(field_name="data_set_id")
    agent_id = IdFilter(field_name="agent_id")
    mine = MineFilter(owner_field="user")
    origin = ChoiceFilter(choices=Conversation.Origin.choices, empty_label=None, method="filter_origin")

    class Meta:
        model = Conversation
        fields = ["data_set_id", "agent_id", "mine", "origin"]

    def filter_origin(self, conversations: QuerySet[Conversation], name: str, origin: str) -> QuerySet[Conversation]:
        return conversations.with_origin(origin)


class ConversationSearchFilter(SearchFilter):
    def get_search_fields(self, view: APIView, request: Request) -> list[str]:
        # The caller owns every chat in "mine", so their name or email would match them all.
        if request.query_params.get("mine") == TRUE:
            return ["summary"]
        return super().get_search_fields(view, request)


class ConversationAgentFilter(FilterSet):
    data_set_id = IdFilter(field_name="dataset_id")

    class Meta:
        model = Agent
        fields = ["data_set_id"]

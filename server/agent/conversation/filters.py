from django.db.models import QuerySet
from django_filters import ChoiceFilter, FilterSet
from utils.filters import IdFilter, MineFilter

from agent.models import Conversation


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

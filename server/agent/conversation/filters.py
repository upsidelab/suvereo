from django_filters import FilterSet
from utils.filters import IdFilter, MineFilter

from agent.models import Conversation


class ConversationFilter(FilterSet):
    data_set_id = IdFilter(field_name="data_set_id")
    agent_id = IdFilter(field_name="agent_id")
    mine = MineFilter(owner_field="user")

    class Meta:
        model = Conversation
        fields = ["data_set_id", "agent_id", "mine"]

from django import forms
from django.db.models import QuerySet
from django_filters import BaseInFilter, ChoiceFilter, FilterSet, NumberFilter
from rest_framework.exceptions import ValidationError

from agent.models.agentic_execution import AgenticExecution

TRUE = "true"


class IdFilter(NumberFilter):
    field_class = forms.IntegerField


class StatusInFilter(BaseInFilter, ChoiceFilter):
    # Form fields skip the choice check for empty values, so "?status=," would match nothing at all.
    def filter(self, queryset: QuerySet, value: list[str] | None) -> QuerySet:
        if value and "" in value:
            raise ValidationError({self.field_name: ["A status cannot be empty."]})
        return super().filter(queryset, value)


class AgenticExecutionFilter(FilterSet):
    # Each filter refuses what it cannot read with a 400 rather than ignoring it, so a typo never widens the list.
    dataset_id = IdFilter(field_name="agent__dataset_id")
    agent_id = IdFilter(field_name="agent_id")
    status = StatusInFilter(field_name="status", choices=AgenticExecution.Status.choices, empty_label=None)
    mine = ChoiceFilter(choices=[(TRUE, TRUE), ("false", "false")], method="filter_mine", empty_label=None)

    class Meta:
        model = AgenticExecution
        fields = ["dataset_id", "agent_id", "status", "mine"]

    def filter_mine(self, queryset: QuerySet[AgenticExecution], name: str, value: str) -> QuerySet[AgenticExecution]:
        return queryset.filter(conversation__user=self.request.user) if value == TRUE else queryset

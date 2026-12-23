from django import forms
from django.db.models import QuerySet
from django_filters import ChoiceFilter, NumberFilter
from rest_framework.filters import OrderingFilter

TRUE = "true"


class IdFilter(NumberFilter):
    field_class = forms.IntegerField


class MineFilter(ChoiceFilter):
    # true: only what the caller owns; false or absent: everything they may see; anything else: a 400.
    def __init__(self, *, owner_field: str, **kwargs: object) -> None:
        super().__init__(choices=[(TRUE, TRUE), ("false", "false")], empty_label=None, **kwargs)
        self.owner_field = owner_field

    def filter(self, queryset: QuerySet, value: str) -> QuerySet:
        if value != TRUE:
            return queryset
        request = getattr(self.parent, "request", None)
        if request is None:
            raise ValueError("MineFilter needs the FilterSet to be given the request.")
        return queryset.filter(**{self.owner_field: request.user})


class StableOrderingFilter(OrderingFilter):
    def get_ordering(self, request: object, queryset: QuerySet, view: object) -> list[str]:
        ordering = list(super().get_ordering(request, queryset, view) or [])
        if ordering and not {"id", "-id", "pk", "-pk"} & set(ordering):
            ordering.append("-pk" if ordering[0].startswith("-") else "pk")
        return ordering

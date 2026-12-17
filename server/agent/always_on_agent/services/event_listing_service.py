from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Self

from django.db.models import Count, IntegerField, OuterRef, Q, QuerySet, Subquery, Value
from django.db.models.functions import Coalesce

from agent.models import AlwaysOnAgentEvent, AlwaysOnAgentInstance

SETTLED = [AlwaysOnAgentEvent.Status.FINISHED, AlwaysOnAgentEvent.Status.FAILED]
KEYS = {"id": ("id",), "finished_at": ("finished_at", "id")}
FLOORS = {"id": 0, "finished_at": datetime(1970, 1, 1, tzinfo=UTC)}


def _before(key: tuple[str, ...]) -> Q:
    condition = Q()
    for position, column in enumerate(key):
        condition |= Q(**{k: OuterRef(k) for k in key[:position]}, **{f"{column}__lt": OuterRef(column)})
    return condition


def _after_previous(key: tuple[str, ...]) -> Q:
    condition = Q()
    for position, column in enumerate(key):
        equal = {k: OuterRef(f"previous_{k}") for k in key[:position]}
        condition |= Q(**equal, **{f"{column}__gt": OuterRef(f"previous_{column}")})
    return condition


def _annotate_event_count_between_previous_of_type(
    events: QuerySet[AlwaysOnAgentEvent], instance: AlwaysOnAgentInstance, event_types: list[str], ordering_field: str
) -> QuerySet[AlwaysOnAgentEvent]:
    key = KEYS[ordering_field]
    scope = instance.events.filter(status__in=SETTLED) if ordering_field == "finished_at" else instance.events.all()
    previous = scope.filter(_before(key), type__in=event_types).order_by(*[f"-{column}" for column in key])
    between = (
        scope.exclude(type__in=event_types)
        .filter(_before(key))
        .filter(_after_previous(key))
        .order_by()
        .values("instance")
        .annotate(total=Count("id"))
        .values("total")
    )
    annotated = events.annotate(
        **{
            f"previous_{column}": Coalesce(Subquery(previous.values(column)[:1]), Value(FLOORS[column]))
            for column in key
        }
    )
    return annotated.annotate(
        event_count_between_previous_of_type=Coalesce(Subquery(between, output_field=IntegerField()), Value(0))
    )


ORDERINGS = {
    "id": ("id",),
    "-id": ("-id",),
    "finished_at": ("finished_at", "id"),
    "-finished_at": ("-finished_at", "-id"),
}
PRIORITIES = {choice.name.lower(): choice.value for choice in AlwaysOnAgentEvent.Priority}
QUEUE_ORDER = ("-priority", "id")


class InvalidEventFiltersError(Exception):
    def __init__(self, errors: dict[str, list[str]]) -> None:
        super().__init__(errors)
        self.errors = errors


def _split(value: str | None) -> list[str]:
    return [part for part in (value or "").split(",") if part]


@dataclass(frozen=True)
class EventFilters:
    types: list[str] = field(default_factory=list)
    statuses: list[str] = field(default_factory=list)
    priority: str | None = None
    ordering: str | None = None
    with_event_count_between_previous_of_type: bool = False

    @classmethod
    def from_query_params(cls, params: Mapping[str, str]) -> Self:
        return cls(
            types=_split(params.get("type")),
            statuses=_split(params.get("status")),
            priority=params.get("priority"),
            ordering=params.get("ordering"),
            with_event_count_between_previous_of_type=params.get("event_count_between_previous_of_type") == "true",
        )


class AlwaysOnAgentEventListingService:
    def list(self, instance: AlwaysOnAgentInstance, filters: EventFilters) -> QuerySet[AlwaysOnAgentEvent]:
        events = self._filter(instance.events.all(), filters)
        ordering = self._resolve_ordering(filters)
        if filters.with_event_count_between_previous_of_type:
            events = self._with_event_count_between_previous_of_type(events, instance, filters, ordering)
        return events.order_by(*(QUEUE_ORDER if ordering is None else ORDERINGS[ordering]))

    @staticmethod
    def _filter(events: QuerySet[AlwaysOnAgentEvent], filters: EventFilters) -> QuerySet[AlwaysOnAgentEvent]:
        if filters.types:
            events = events.filter(type__in=filters.types)
        if filters.priority is not None:
            if filters.priority not in PRIORITIES:
                raise InvalidEventFiltersError({"priority": [f"Must be one of: {', '.join(PRIORITIES)}."]})
            events = events.filter(priority=PRIORITIES[filters.priority])
        unknown = [status for status in filters.statuses if status not in AlwaysOnAgentEvent.Status.values]
        if unknown:
            raise InvalidEventFiltersError({"status": [f"Unknown status: {', '.join(unknown)}."]})
        if filters.statuses:
            events = events.filter(status__in=filters.statuses)
        return events

    @staticmethod
    def _resolve_ordering(filters: EventFilters) -> str | None:
        if filters.ordering is None:
            return None if filters.statuses == [AlwaysOnAgentEvent.Status.PENDING] else "-id"
        if filters.ordering not in ORDERINGS:
            raise InvalidEventFiltersError({"ordering": [f"Must be one of: {', '.join(ORDERINGS)}."]})
        return filters.ordering

    @staticmethod
    def _with_event_count_between_previous_of_type(
        events: QuerySet[AlwaysOnAgentEvent],
        instance: AlwaysOnAgentInstance,
        filters: EventFilters,
        ordering: str | None,
    ) -> QuerySet[AlwaysOnAgentEvent]:
        errors = []
        if not filters.types:
            errors.append("Requires the type filter.")
        if ordering is None:
            errors.append("Requires ordering by id or finished_at.")
        ordering_field = (ordering or "id").lstrip("-")
        if ordering_field == "finished_at" and not (filters.statuses and set(filters.statuses) <= set(SETTLED)):
            errors.append("Ordering by finished_at requires status to be finished, failed or both.")
        if errors:
            raise InvalidEventFiltersError({"event_count_between_previous_of_type": errors})
        return _annotate_event_count_between_previous_of_type(events, instance, filters.types, ordering_field)

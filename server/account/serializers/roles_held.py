from dataclasses import dataclass
from functools import cached_property
from typing import Literal

from django.core.exceptions import ImproperlyConfigured
from django.db.models import Prefetch, QuerySet
from rest_framework import serializers

from account.authorization import PERMISSIONS, datasets_visible_to
from account.models import (
    DatasetGroupRoleAssignment,
    DatasetRole,
    DatasetUserRoleAssignment,
    GlobalRole,
    User,
    UserGroup,
)
from catalog.models import DataSet


def calling_user(field: serializers.Field) -> User:
    request = field.context.get("request")
    if request is None:
        raise ImproperlyConfigured(f"{type(field).__name__} needs the request in its context.")
    return request.user


@dataclass(frozen=True)
class RoleHeld:
    role: GlobalRole | DatasetRole
    scope: Literal["global", "data_set"]
    data_set: DataSet | None = None
    via_group: UserGroup | None = None

    @property
    def id(self) -> int:
        return self.role.id

    @property
    def name(self) -> str:
        return self.role.name

    @property
    def sort_key(self) -> tuple:
        return (
            self.scope != "global",
            self.data_set.name.casefold() if self.data_set else "",
            self.data_set.id if self.data_set else 0,
            self.role.name.casefold(),
            self.role.id,
            self.via_group is not None,
            self.via_group.name.casefold() if self.via_group else "",
            self.via_group.id if self.via_group else 0,
        )


class NamedReferenceSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name = serializers.CharField()


class RoleHeldSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name = serializers.CharField()
    scope = serializers.ChoiceField(choices=["global", "data_set"])
    data_set = NamedReferenceSerializer(allow_null=True)
    via_group = NamedReferenceSerializer(allow_null=True)


@dataclass(frozen=True)
class RolesReadableBy:
    global_roles: bool
    data_set_roles: bool
    groups: bool
    data_set_ids: set[int] | None  # None when every workspace is visible.

    @classmethod
    def caller(cls, user: User) -> "RolesReadableBy":
        sees_every_data_set = user.has_perm(PERMISSIONS.DATA_SET.VIEW)
        return cls(
            global_roles=user.has_perm(PERMISSIONS.GLOBAL_ROLE.VIEW),
            data_set_roles=user.has_perm(PERMISSIONS.DATA_SET_ROLE.VIEW),
            groups=user.has_perm(PERMISSIONS.GROUP.VIEW),
            data_set_ids=None if sees_every_data_set else set(datasets_visible_to(user).values_list("id", flat=True)),
        )

    @classmethod
    def everything(cls) -> "RolesReadableBy":
        return cls(global_roles=True, data_set_roles=True, groups=True, data_set_ids=None)

    @property
    def any_role(self) -> bool:
        return self.global_roles or self.data_set_roles

    # An entry is shown only when the caller could read everything it names.
    def can_read(self, role_held: RoleHeld) -> bool:
        if role_held.via_group is not None and not self.groups:
            return False
        if role_held.scope == "global":
            return self.global_roles
        return self.data_set_roles and (self.data_set_ids is None or role_held.data_set.id in self.data_set_ids)


# Needs roles_held_prefetches; without them each account costs several queries.
class RolesHeldSerializer(serializers.ListSerializer):
    def __init__(self, **kwargs: object) -> None:
        kwargs.setdefault("source", "*")
        kwargs.setdefault("read_only", True)
        kwargs.setdefault("allow_null", True)
        super().__init__(child=RoleHeldSerializer(), **kwargs)

    # null rather than an empty list when the caller may read no kind of role, so "hidden" never reads as "none".
    def get_attribute(self, user: User) -> User | None:
        return user if self._readable_for(user).any_role else None

    def to_representation(self, user: User) -> list:
        readable_for = self._readable_for(user)
        readable = [role_held for role_held in self._roles_held_by(user) if readable_for.can_read(role_held)]
        return super().to_representation(sorted(readable, key=lambda role_held: role_held.sort_key))

    def _roles_held_by(self, user: User) -> list[RoleHeld]:
        held = [RoleHeld(role, "global") for role in user.global_roles.all()]
        held += self._data_set_roles(user.datasetuserroleassignment_set.all())
        for group in user.user_groups.all():
            held += [RoleHeld(role, "global", via_group=group) for role in group.global_roles.all()]
            held += self._data_set_roles(group.datasetgrouproleassignment_set.all(), via_group=group)
        return held

    def _data_set_roles(
        self,
        assignments: QuerySet[DatasetUserRoleAssignment] | QuerySet[DatasetGroupRoleAssignment],
        via_group: UserGroup | None = None,
    ) -> list[RoleHeld]:
        return [
            RoleHeld(assignment.role, "data_set", data_set=assignment.dataset, via_group=via_group)
            for assignment in assignments
            # Temporary workspaces (evaluation sandboxes) are hidden everywhere else, so here too.
            if not assignment.dataset.is_temporary
        ]

    def _readable_for(self, user: User) -> RolesReadableBy:
        if user.pk == calling_user(self).pk:
            return RolesReadableBy.everything()
        return self._readable_by_caller

    # A list reuses this field for every row, so the caller's rights are read once per response.
    @cached_property
    def _readable_by_caller(self) -> RolesReadableBy:
        return RolesReadableBy.caller(calling_user(self))


def roles_held_prefetches() -> list[str | Prefetch]:
    return [
        "global_roles",
        Prefetch(
            "datasetuserroleassignment_set",
            queryset=DatasetUserRoleAssignment.objects.select_related("role", "dataset"),
        ),
        "user_groups__global_roles",
        Prefetch(
            "user_groups__datasetgrouproleassignment_set",
            queryset=DatasetGroupRoleAssignment.objects.select_related("role", "dataset"),
        ),
    ]

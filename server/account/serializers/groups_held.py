from rest_framework import serializers

from account.authorization import PERMISSIONS
from account.models import User, UserGroup
from account.serializers.roles_held import NamedReferenceSerializer, calling_user


# null rather than an empty list when the caller may not read groups, so "hidden" never reads as "none".
class GroupsHeldSerializer(serializers.ListSerializer):
    def __init__(self, **kwargs: object) -> None:
        kwargs.setdefault("source", "user_groups")
        kwargs.setdefault("read_only", True)
        kwargs.setdefault("allow_null", True)
        super().__init__(child=NamedReferenceSerializer(), **kwargs)

    def get_attribute(self, user: User) -> list[UserGroup] | None:
        caller = calling_user(self)
        if user.pk != caller.pk and not caller.has_perm(PERMISSIONS.GROUP.VIEW):
            return None
        groups = super().get_attribute(user).all()
        return sorted(groups, key=lambda group: (group.name.casefold(), group.id))

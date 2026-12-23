from django.conf import settings
from rest_framework import serializers

from account.authorization import PUBLIC_CODES
from account.models import User
from account.serializers.roles_held import RolesHeldSerializer
from account.serializers.users import name_field


class AccountSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    email = serializers.EmailField()
    first_name = serializers.CharField()
    last_name = serializers.CharField()
    is_admin = serializers.BooleanField(source="is_superuser")
    permissions = serializers.SerializerMethodField()
    roles = RolesHeldSerializer()
    support_contact = serializers.SerializerMethodField()

    def get_support_contact(self, user: User) -> str | None:
        return settings.SUPPORT_CONTACT.strip() or None

    def get_permissions(self, user: User) -> list[str]:
        return sorted(PUBLIC_CODES[codename] for codename in user.get_all_permissions() if codename in PUBLIC_CODES)


# Names only: email and admin stay with the people who manage users.
class AccountUpdateSerializer(serializers.Serializer):
    first_name = name_field()
    last_name = name_field()

    def update(self, user: User, validated_data: dict) -> User:
        for attribute, value in validated_data.items():
            setattr(user, attribute, value)
        user.save(update_fields=list(validated_data))
        return user

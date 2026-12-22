from django.db import transaction
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied
from rest_framework.validators import UniqueValidator

from account.models import User
from account.serializers.groups_held import GroupsHeldSerializer
from account.serializers.roles_held import RolesHeldSerializer
from account.services import LastAdminGuard, RefreshTokenRevocationService


def unique_email_field() -> serializers.EmailField:
    return serializers.EmailField(
        validators=[
            UniqueValidator(
                queryset=User.objects.all(),
                message="An account with this email already exists.",
            )
        ]
    )


class OnlyAdminsManageAdminsMixin:
    def validate(self, attrs: dict) -> dict:
        if attrs.get("is_superuser") and not self._requested_by_admin():
            raise PermissionDenied("Only an admin can grant admin access.")
        if self.instance is not None:
            self._refuse_admin_target(self.instance)
        return super().validate(attrs)

    # Updates go through here: the account may have become an admin since validate saw it.
    def lock_for_update(self, instance: User, changes: dict) -> User:
        guard = LastAdminGuard()
        locked = guard.lock_for_change(instance, changes)
        self._refuse_admin_target(locked)
        guard.ensure_an_admin_remains(locked, changes)
        return locked

    def _refuse_admin_target(self, user: User) -> None:
        if user.is_superuser and not self._requested_by_admin():
            raise PermissionDenied("Only an admin can modify an admin account.")

    def _requested_by_admin(self) -> bool:
        request = self.context.get("request")
        return request is None or request.user.is_superuser


def name_field() -> serializers.CharField:
    return serializers.CharField(max_length=150, required=False, allow_blank=True)


class UserSerializer(OnlyAdminsManageAdminsMixin, serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    email = unique_email_field()
    first_name = name_field()
    last_name = name_field()
    is_active = serializers.BooleanField()
    is_admin = serializers.BooleanField(source="is_superuser")
    password = serializers.CharField(write_only=True)

    def create(self, validated_data: dict) -> User:
        return User.objects.create_user(
            email=validated_data["email"],
            password=validated_data["password"],
            first_name=validated_data.get("first_name", ""),
            last_name=validated_data.get("last_name", ""),
            is_active=validated_data["is_active"],
            is_superuser=validated_data["is_superuser"],
        )


class UserDetailSerializer(serializers.ModelSerializer):
    is_admin = serializers.BooleanField(source="is_superuser", read_only=True)
    roles = RolesHeldSerializer()
    groups = GroupsHeldSerializer()

    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "is_active", "is_admin", "roles", "groups"]
        read_only_fields = fields


class UserUpdateSerializer(OnlyAdminsManageAdminsMixin, serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    email = unique_email_field()
    first_name = name_field()
    last_name = name_field()
    is_active = serializers.BooleanField()
    is_admin = serializers.BooleanField(source="is_superuser")

    def update(self, instance: User, validated_data: dict) -> User:
        with transaction.atomic():
            instance = self.lock_for_update(instance, validated_data)
            for attribute, value in validated_data.items():
                setattr(instance, attribute, value)
            instance.save(update_fields=list(validated_data))
        return instance


class UserUpdatePasswordSerializer(OnlyAdminsManageAdminsMixin, serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    password = serializers.CharField(write_only=True)

    def update(self, instance: User, validated_data: dict) -> User:
        with transaction.atomic():
            instance = self.lock_for_update(instance, validated_data)
            instance.set_password(validated_data["password"])
            instance.save(update_fields=["password"])
            RefreshTokenRevocationService().revoke_all(instance)
        return instance


class UserSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "is_service_account"]


class UserReferenceSerializer(serializers.Serializer):
    user_id = serializers.PrimaryKeyRelatedField(source="user", queryset=User.objects.all())

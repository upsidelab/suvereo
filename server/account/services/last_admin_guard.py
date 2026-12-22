from django.db import connection
from django.db.models import Q
from rest_framework import status
from rest_framework.exceptions import APIException, NotFound

from account.models import User

# Only people count: a service account cannot sign in to the panel, so it cannot stand in as the last admin.
ACTIVE_ADMINS = Q(is_superuser=True, is_active=True, is_service_account=False)


class LastAdminError(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = "This is the last active admin. Make someone else an admin, or reactivate one, first."
    default_code = "last_admin"


class LastAdminGuard:
    # Call inside a transaction and change the returned row, not the copy you loaded. Changes that could remove an
    # admin run one at a time, so each one sees the admins the last one left.
    def lock_for_change(self, user: User, changes: dict) -> User:
        if not user.is_service_account and self._could_remove_an_admin(changes):
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_advisory_xact_lock(hashtext('account.last_admin'))")
        # NO KEY, so rows that point at the user stay writable.
        locked = User.objects.select_for_update(no_key=True).filter(pk=user.pk).first()
        if locked is None:
            raise NotFound()
        return locked

    def ensure_an_admin_remains(self, user: User, changes: dict) -> None:
        if user.is_service_account or not (user.is_superuser and user.is_active):
            return
        if not self._could_remove_an_admin(changes):
            return
        if not User.objects.filter(ACTIVE_ADMINS).exclude(pk=user.pk).exists():
            raise LastAdminError()

    def _could_remove_an_admin(self, changes: dict) -> bool:
        return changes.get("is_superuser") is False or changes.get("is_active") is False

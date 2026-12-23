import pytest
from django.urls import reverse

from account.tests.helpers import client_for

pytestmark = pytest.mark.django_db


def test_the_account_names_who_to_ask_for_access(user, settings):
    settings.SUPPORT_CONTACT = " it-help@example.com "

    response = client_for(user).get(reverse("account"))

    assert response.data["support_contact"] == "it-help@example.com"


@pytest.mark.parametrize("unset", ["", "   "])
def test_the_contact_is_null_when_none_is_set(user, settings, unset):
    settings.SUPPORT_CONTACT = unset

    response = client_for(user).get(reverse("account"))

    assert response.data["support_contact"] is None

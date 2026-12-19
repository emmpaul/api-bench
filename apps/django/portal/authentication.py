from dataclasses import dataclass
from decimal import Decimal

from rest_framework.authentication import BaseAuthentication, get_authorization_header
from rest_framework.exceptions import AuthenticationFailed

from portal import procedures


@dataclass(frozen=True)
class CustomerSession:
    token: str
    catalog_id: int
    balance: Decimal
    is_authenticated: bool = True


class SessionTokenAuthentication(BaseAuthentication):
    keyword = "Bearer"

    def authenticate(self, request):
        scheme, _, token = get_authorization_header(request).decode("latin-1").partition(" ")
        token = token.strip()
        if scheme.lower() != self.keyword.lower() or not token:
            return None
        session = procedures.call_single("GetBalance", token=token)
        if session["outcome"] != "ok":
            raise AuthenticationFailed
        customer = CustomerSession(
            token=token,
            catalog_id=session["catalog_id"],
            balance=session["balance"] or Decimal(0),
        )
        return customer, token

    def authenticate_header(self, request):
        return self.keyword

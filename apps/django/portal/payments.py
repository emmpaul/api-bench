from dataclasses import dataclass
from decimal import Decimal, InvalidOperation
from enum import Enum, auto
from urllib.parse import quote

import urllib3
from django.conf import settings

TIMEOUT_SECONDS = 3

http = urllib3.PoolManager(
    maxsize=settings.CORE_DB_POOL,
    retries=False,
    timeout=urllib3.Timeout(total=TIMEOUT_SECONDS),
)


class ChargeState(Enum):
    APPROVED = auto()
    DECLINED = auto()
    NOT_FOUND = auto()
    UNREACHABLE = auto()


@dataclass(frozen=True)
class Charge:
    state: ChargeState
    charge_id: str | None = None
    amount: Decimal = Decimal(0)


NOTHING_TO_CHARGE = Charge(ChargeState.APPROVED)
STATES = {"approved": ChargeState.APPROVED, "declined": ChargeState.DECLINED}


def charge(order_number, amount, payment_token):
    if amount == 0:
        return NOTHING_TO_CHARGE
    body = {"orderNumber": order_number, "amount": f"{amount:.2f}", "paymentToken": payment_token}
    sent = request("POST", "/charges", json=body)
    if sent.state is ChargeState.UNREACHABLE:
        return find_charge(order_number)
    return sent


def find_charge(order_number):
    return request("GET", f"/charges/{quote(order_number, safe='')}")


def request(method, path, **options):
    try:
        response = http.request(method, settings.PAYMENT_URL + path, **options)
        if response.status == 404:
            return Charge(ChargeState.NOT_FOUND)
        body = response.json()
        return Charge(STATES[body["status"]], body["chargeId"], Decimal(body["amount"]))
    except (urllib3.exceptions.HTTPError, ValueError, KeyError, TypeError, InvalidOperation):
        return Charge(ChargeState.UNREACHABLE)

from django.conf import settings
from django.db import transaction

from portal import payments, procedures
from portal.errors import UnexpectedOutcome, refusal
from portal.payments import ChargeState

REPLAY = "replay"


def checkout(token, attempt_key, payment_token):
    place = {"hold": place_with_hold, "lock": place_with_lock}[settings.CHECKOUT_MODE]
    placed = place(token, attempt_key, payment_token)
    return read_order(token, placed["order_number"]), placed["outcome"] == REPLAY


def place_with_hold(token, attempt_key, payment_token):
    placed = procedures.call_single("HoldOrder", token=token, attempt_key=attempt_key)
    if placed["outcome"] == REPLAY:
        return placed
    if placed["outcome"] != "held":
        raise refusal(placed["outcome"])
    charge = payments.charge(placed["order_number"], placed["credit_amount"], payment_token)
    if charge.state in (ChargeState.APPROVED, ChargeState.DECLINED):
        settle(placed["order_number"], charge)
    return placed


@transaction.atomic(durable=True)
def place_with_lock(token, attempt_key, payment_token):
    placed = procedures.call_single("LockOrder", token=token, attempt_key=attempt_key)
    if placed["outcome"] == REPLAY:
        return placed
    if placed["outcome"] != "locked":
        raise refusal(placed["outcome"])
    charge = payments.charge(placed["order_number"], placed["credit_amount"], payment_token)
    finished = procedures.call_single(
        "FinishLockedOrder",
        order_number=placed["order_number"],
        approved=charge.state is ChargeState.APPROVED,
        charge_id=charge.charge_id,
        charged_amount=charge.amount,
    )
    if finished["outcome"] not in ("confirmed", "declined"):
        raise UnexpectedOutcome(finished["outcome"])
    return placed


def settle(order_number, charge):
    if charge.state is ChargeState.APPROVED:
        settled = procedures.call_single(
            "ConfirmOrder",
            order_number=order_number,
            charge_id=charge.charge_id,
            charged_amount=charge.amount,
        )
    else:
        settled = procedures.call_single("ReleaseOrder", order_number=order_number)
    if settled["outcome"] not in ("confirmed", "released", "not_pending"):
        raise UnexpectedOutcome(settled["outcome"])


def read_order(token, order_number):
    lines = procedures.call("GetReceipt", token=token, order_number=order_number)
    header = lines[0]
    if header["outcome"] != "ok":
        raise refusal(header["outcome"])
    taxes = [
        {
            "code": header[f"tax{position}_code"],
            "rate": header[f"tax{position}_rate"],
            "amount": header[f"tax{position}_amount"],
        }
        for position in (1, 2)
    ]
    return {**header, "taxes": taxes, "lines": lines}

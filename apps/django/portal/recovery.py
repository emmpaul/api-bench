import fcntl
import logging
import tempfile
import threading
from pathlib import Path

from django.db import close_old_connections, connection

from portal import orders, payments, procedures
from portal.payments import ChargeState

INTERVAL_SECONDS = 5
LOCK_FILE = Path(tempfile.gettempdir(), "order-recovery.lock")

logger = logging.getLogger(__name__)


class OrderRecovery(threading.Thread):
    def __init__(self):
        super().__init__(name="order-recovery", daemon=True)
        self._stopping = threading.Event()

    def run(self):
        with LOCK_FILE.open("w") as lock:
            while not self._stopping.wait(INTERVAL_SECONDS):
                if is_elected(lock):
                    self._recover()
        connection.close()

    def stop(self):
        self._stopping.set()
        self.join()

    def _recover(self):
        close_old_connections()
        try:
            for order in procedures.call("ListOpenOrders"):
                if self._stopping.is_set() or not recover_order(order):
                    return
        except Exception:
            logger.exception("Reprise interrompue ; nouvel essai au prochain tour.")


def is_elected(lock):
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        return False
    return True


def recover_order(order):
    if order["credit_amount"] == 0:
        charge = payments.NOTHING_TO_CHARGE
    else:
        charge = payments.find_charge(order["order_number"])
    if charge.state is ChargeState.UNREACHABLE:
        return False
    try:
        orders.settle(order["order_number"], charge)
    except Exception:
        logger.exception("La commande %s n'a pas pu être tranchée.", order["order_number"])
    return True

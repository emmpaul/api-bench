from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal

CENT = Decimal("0.01")


@dataclass(frozen=True)
class CartLine:
    product_id: int
    name: str
    quantity: int
    unit_price: Decimal

    @property
    def line_total(self):
        return self.unit_price * self.quantity


@dataclass(frozen=True)
class Tax:
    code: str
    rate: Decimal
    amount: Decimal


@dataclass(frozen=True)
class PricedCart:
    lines: list[CartLine]
    subtotal: Decimal
    taxes: list[Tax]
    total: Decimal
    balance: Decimal
    gift_amount: Decimal
    credit_amount: Decimal


def price_cart(lines, rates, balance):
    subtotal = sum((line.line_total for line in lines), Decimal(0))
    taxes = [
        Tax(code, rate, (subtotal * rate).quantize(CENT, rounding=ROUND_HALF_UP))
        for code, rate in rates
    ]
    total = subtotal + sum(tax.amount for tax in taxes)
    gift_amount = min(balance, total)
    return PricedCart(
        lines=lines,
        subtotal=subtotal,
        taxes=taxes,
        total=total,
        balance=balance,
        gift_amount=gift_amount,
        credit_amount=total - gift_amount,
    )

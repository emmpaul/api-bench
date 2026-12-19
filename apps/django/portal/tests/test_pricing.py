import json
from decimal import Decimal
from pathlib import Path

from django.test import SimpleTestCase

from portal.pricing import CartLine, price_cart

PRICING_CASES = Path(__file__).parents[4] / "contract" / "pricing-cases.json"


class PriceCartTests(SimpleTestCase):
    def setUp(self):
        contract = json.loads(PRICING_CASES.read_text("utf-8"))
        self.cases = contract["cases"]
        self.rates = [(code, Decimal(rate)) for code, rate in contract["rates"].items()]

    def price(self, lines, balance):
        return price_cart(
            [
                CartLine(line["productId"], "Produit", line["quantity"], Decimal(line["unitPrice"]))
                for line in lines
            ],
            self.rates,
            Decimal(balance),
        )

    def test_the_contract_cases_are_priced_to_the_cent(self):
        self.assertEqual(len(self.cases), 13)
        for case in self.cases:
            with self.subTest(case["name"]):
                cart = self.price(case["lines"], "0.00")
                self.assertEqual(
                    [str(line.line_total) for line in cart.lines],
                    [line["lineTotal"] for line in case["lines"]],
                )
                self.assertEqual(
                    [cart.subtotal, *[tax.amount for tax in cart.taxes], cart.total, cart.credit_amount],
                    [Decimal(case[name]) for name in ("subtotal", "tax1", "tax2", "total", "total")],
                )

    def test_the_balance_pays_first_and_the_credit_takes_the_rest(self):
        line = {"productId": 4, "quantity": 1, "unitPrice": "99.99"}
        cart = self.price([line], "50.00")
        self.assertEqual((cart.gift_amount, cart.credit_amount), (Decimal("50.00"), Decimal("64.86")))

    def test_a_balance_above_the_total_leaves_no_credit(self):
        line = {"productId": 1, "quantity": 1, "unitPrice": "12.00"}
        cart = self.price([line], "50.00")
        self.assertEqual((cart.gift_amount, cart.credit_amount), (Decimal("13.79"), Decimal("0.00")))

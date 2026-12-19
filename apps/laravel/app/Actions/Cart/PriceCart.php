<?php

namespace App\Actions\Cart;

use BcMath\Number;
use RoundingMode;

class PriceCart
{
    /**
     * @param  list<array{productId: int, name: string, quantity: int, unitPrice: string}>  $lines
     * @param  list<array{code: string, rate: string}>  $rates
     */
    public function handle(array $lines, array $rates, string $balance): PricedCart
    {
        $pricedLines = [];
        $subtotal = new Number('0.00');

        foreach ($lines as $line) {
            $lineTotal = new Number($line['unitPrice']) * $line['quantity'];
            $subtotal += $lineTotal;
            $pricedLines[] = [...$line, 'lineTotal' => (string) $lineTotal];
        }

        $taxes = [];
        $total = $subtotal;

        foreach ($rates as $tax) {
            $amount = ($subtotal * $tax['rate'])->round(2, RoundingMode::HalfAwayFromZero);
            $total += $amount;
            $taxes[] = [...$tax, 'amount' => bcadd((string) $amount, '0', 2)];
        }

        $giftAmount = min(new Number($balance), $total);

        return new PricedCart(
            lines: $pricedLines,
            subtotal: (string) $subtotal,
            taxes: $taxes,
            total: (string) $total,
            balance: $balance,
            giftAmount: (string) $giftAmount,
            creditAmount: (string) ($total - $giftAmount),
        );
    }
}

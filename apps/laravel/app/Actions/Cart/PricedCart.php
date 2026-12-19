<?php

namespace App\Actions\Cart;

class PricedCart
{
    /**
     * @param  list<array{productId: int, name: string, quantity: int, unitPrice: string, lineTotal: string}>  $lines
     * @param  list<array{code: string, rate: string, amount: string}>  $taxes
     */
    public function __construct(
        public readonly array $lines,
        public readonly string $subtotal,
        public readonly array $taxes,
        public readonly string $total,
        public readonly string $balance,
        public readonly string $giftAmount,
        public readonly string $creditAmount,
    ) {}
}

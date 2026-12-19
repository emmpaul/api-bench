<?php

namespace App\Actions\Checkout;

class PlacedOrder
{
    public function __construct(
        public readonly string $number,
        public readonly bool $isReplay,
    ) {}
}

<?php

namespace App\Http\Resources;

use App\Actions\Cart\PricedCart;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin PricedCart
 */
class CartResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'lines' => $this->lines,
            'subtotal' => $this->subtotal,
            'taxes' => $this->taxes,
            'total' => $this->total,
            'balance' => $this->balance,
            'giftAmount' => $this->giftAmount,
            'creditAmount' => $this->creditAmount,
        ];
    }
}

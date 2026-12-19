<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use stdClass;

class OrderResource extends JsonResource
{
    /**
     * @param  non-empty-list<stdClass>  $receipt
     */
    public function __construct(private readonly array $receipt)
    {
        parent::__construct($receipt);
    }

    public function toArray(Request $request): array
    {
        $order = $this->receipt[0];

        return [
            'number' => $order->order_number,
            'status' => $order->status,
            'lines' => array_map(fn (stdClass $line): array => [
                'productId' => $line->product_id,
                'quantity' => $line->quantity,
                'unitPrice' => $line->unit_price,
                'lineTotal' => $line->line_total,
            ], $this->receipt),
            'subtotal' => $order->subtotal,
            'taxes' => [
                ['code' => $order->tax1_code, 'rate' => $order->tax1_rate, 'amount' => $order->tax1_amount],
                ['code' => $order->tax2_code, 'rate' => $order->tax2_rate, 'amount' => $order->tax2_amount],
            ],
            'total' => $order->total,
            'giftAmount' => $order->gift_amount,
            'creditAmount' => $order->credit_amount,
        ];
    }
}

<?php

namespace App\Actions\Checkout;

use App\Database\CoreProcedures;
use App\Enums\ChargeState;
use App\Payments\PaymentGateway;
use Throwable;

class RecoverOpenOrders
{
    public function __construct(
        private readonly CoreProcedures $procedures,
        private readonly PaymentGateway $payments,
        private readonly SettleOrder $settleOrder,
    ) {}

    public function handle(): void
    {
        foreach ($this->procedures->write('ListOpenOrders') as $order) {
            $charge = $this->payments->find($order->order_number, $order->credit_amount);

            if ($charge->state === ChargeState::Unreachable) {
                return;
            }

            try {
                $this->settleOrder->handle($order->order_number, $charge);
            } catch (Throwable $exception) {
                report($exception);
            }
        }
    }
}

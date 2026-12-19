<?php

namespace App\Actions\Checkout;

use App\Auth\PortalSession;
use App\Contracts\PlacesOrders;
use App\Database\CoreProcedures;
use App\Enums\ChargeState;
use App\Exceptions\RefusedException;
use App\Payments\PaymentGateway;

class PlaceHeldOrder implements PlacesOrders
{
    public function __construct(
        private readonly CoreProcedures $procedures,
        private readonly PaymentGateway $payments,
        private readonly SettleOrder $settleOrder,
    ) {}

    public function handle(PortalSession $session, string $attemptKey, string $paymentToken): PlacedOrder
    {
        [$order] = $this->procedures->write('HoldOrder', [
            'token' => $session->token,
            'attempt_key' => $attemptKey,
        ]);

        if ($order->outcome === 'replay') {
            return new PlacedOrder($order->order_number, isReplay: true);
        }

        if ($order->outcome !== 'held') {
            throw RefusedException::fromOutcome($order->outcome);
        }

        $charge = $this->payments->charge($order->order_number, $order->credit_amount, $paymentToken);

        if (in_array($charge->state, [ChargeState::Approved, ChargeState::Declined], true)) {
            $this->settleOrder->handle($order->order_number, $charge);
        }

        return new PlacedOrder($order->order_number, isReplay: false);
    }
}

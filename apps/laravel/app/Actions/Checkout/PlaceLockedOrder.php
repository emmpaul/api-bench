<?php

namespace App\Actions\Checkout;

use App\Auth\PortalSession;
use App\Contracts\PlacesOrders;
use App\Database\CoreProcedures;
use App\Enums\ChargeState;
use App\Exceptions\RefusedException;
use App\Exceptions\UnexpectedOutcomeException;
use App\Payments\PaymentGateway;
use Illuminate\Support\Facades\DB;

class PlaceLockedOrder implements PlacesOrders
{
    private const int SINGLE_ATTEMPT = 1;

    public function __construct(
        private readonly CoreProcedures $procedures,
        private readonly PaymentGateway $payments,
    ) {}

    public function handle(PortalSession $session, string $attemptKey, string $paymentToken): PlacedOrder
    {
        return DB::transaction(
            fn (): PlacedOrder => $this->place($session, $attemptKey, $paymentToken),
            self::SINGLE_ATTEMPT,
        );
    }

    private function place(PortalSession $session, string $attemptKey, string $paymentToken): PlacedOrder
    {
        [$order] = $this->procedures->write('LockOrder', [
            'token' => $session->token,
            'attempt_key' => $attemptKey,
        ]);

        if ($order->outcome === 'replay') {
            return new PlacedOrder($order->order_number, isReplay: true);
        }

        if ($order->outcome !== 'locked') {
            throw RefusedException::fromOutcome($order->outcome);
        }

        $charge = $this->payments->charge($order->order_number, $order->credit_amount, $paymentToken);

        [$finished] = $this->procedures->write('FinishLockedOrder', [
            'order_number' => $order->order_number,
            'approved' => $charge->state === ChargeState::Approved,
            'charge_id' => $charge->id,
            'charged_amount' => $charge->amount,
        ]);

        if (! in_array($finished->outcome, ['confirmed', 'declined'], true)) {
            throw new UnexpectedOutcomeException($finished->outcome);
        }

        return new PlacedOrder($order->order_number, isReplay: false);
    }
}

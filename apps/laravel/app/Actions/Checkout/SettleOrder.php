<?php

namespace App\Actions\Checkout;

use App\Database\CoreProcedures;
use App\Enums\ChargeState;
use App\Exceptions\UnexpectedOutcomeException;
use App\Payments\Charge;

class SettleOrder
{
    private const array SETTLED = ['confirmed', 'released', 'not_pending'];

    public function __construct(private readonly CoreProcedures $procedures) {}

    public function handle(string $orderNumber, Charge $charge): void
    {
        [$settled] = $charge->state === ChargeState::Approved
            ? $this->procedures->write('ConfirmOrder', [
                'order_number' => $orderNumber,
                'charge_id' => $charge->id,
                'charged_amount' => $charge->amount,
            ])
            : $this->procedures->write('ReleaseOrder', ['order_number' => $orderNumber]);

        if (! in_array($settled->outcome, self::SETTLED, true)) {
            throw new UnexpectedOutcomeException($settled->outcome);
        }
    }
}

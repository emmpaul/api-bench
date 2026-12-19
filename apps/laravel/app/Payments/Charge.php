<?php

namespace App\Payments;

use App\Enums\ChargeState;
use Illuminate\Http\Client\Response;

class Charge
{
    public function __construct(
        public readonly ChargeState $state,
        public readonly ?string $id = null,
        public readonly string $amount = '0.00',
    ) {}

    public static function fromResponse(Response $response): self
    {
        $charge = $response->json();

        return match ($charge['status'] ?? null) {
            'approved' => new self(ChargeState::Approved, $charge['chargeId'], $charge['amount']),
            'declined' => new self(ChargeState::Declined),
            default => new self(ChargeState::Unreachable),
        };
    }
}

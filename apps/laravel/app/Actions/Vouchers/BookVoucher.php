<?php

namespace App\Actions\Vouchers;

use App\Auth\PortalSession;
use App\Database\CoreProcedures;
use App\Exceptions\RefusedException;
use stdClass;

class BookVoucher
{
    public function __construct(private readonly CoreProcedures $procedures) {}

    public function handle(PortalSession $session, ?string $date): stdClass
    {
        [$booking] = $this->procedures->write('BookVoucher', [
            'token' => $session->token,
            'on_date' => $date,
        ]);

        return match ($booking->outcome) {
            'booked', 'replay' => $booking,
            default => throw RefusedException::fromOutcome($booking->outcome),
        };
    }
}

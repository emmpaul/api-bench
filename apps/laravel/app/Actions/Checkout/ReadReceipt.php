<?php

namespace App\Actions\Checkout;

use App\Auth\PortalSession;
use App\Database\CoreProcedures;
use App\Enums\ApiError;
use App\Exceptions\RefusedException;
use stdClass;

class ReadReceipt
{
    public function __construct(private readonly CoreProcedures $procedures) {}

    /**
     * @return non-empty-list<stdClass>
     */
    public function handle(PortalSession $session, string $orderNumber): array
    {
        $rows = $this->procedures->read('GetReceipt', [
            'token' => $session->token,
            'order_number' => $orderNumber,
        ]);

        return $rows[0]->outcome === 'ok' ? $rows : throw new RefusedException(ApiError::OrderNotFound);
    }
}

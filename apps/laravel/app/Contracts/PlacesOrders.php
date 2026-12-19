<?php

namespace App\Contracts;

use App\Actions\Checkout\PlacedOrder;
use App\Auth\PortalSession;

interface PlacesOrders
{
    public function handle(PortalSession $session, string $attemptKey, string $paymentToken): PlacedOrder;
}

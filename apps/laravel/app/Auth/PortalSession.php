<?php

namespace App\Auth;

use Illuminate\Auth\GenericUser;

class PortalSession extends GenericUser
{
    public function __construct(
        string $id,
        public readonly string $token,
        public readonly int $catalogId,
        public readonly ?string $balance,
    ) {
        parent::__construct(['id' => $id]);
    }
}

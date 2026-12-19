<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Carbon;
use stdClass;

/**
 * @mixin stdClass
 */
class SessionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'token' => $this->token,
            'kind' => $this->kind,
            'balance' => $this->balance,
            'expiresAt' => Carbon::parse($this->expires_at, 'UTC')->toIso8601ZuluString('millisecond'),
        ];
    }
}

<?php

namespace App\Actions\Sessions;

use App\Auth\PortalSession;
use App\Database\CoreProcedures;
use Illuminate\Http\Request;

class ResolveSession
{
    private const string BEARER_TOKEN = '/^Bearer +([A-Za-z0-9._~+\/-]+=*)\z/i';

    public function __construct(private readonly CoreProcedures $procedures) {}

    public function handle(Request $request): ?PortalSession
    {
        if (! preg_match(self::BEARER_TOKEN, $request->header('Authorization', ''), $matches)) {
            return null;
        }

        [$session] = $this->procedures->read('GetBalance', ['token' => $matches[1]]);

        return $session->outcome === 'ok'
            ? new PortalSession($session->session_id, $matches[1], $session->catalog_id, $session->balance)
            : null;
    }
}

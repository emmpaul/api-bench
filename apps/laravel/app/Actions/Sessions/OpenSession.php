<?php

namespace App\Actions\Sessions;

use App\Database\CoreProcedures;
use App\Enums\ApiError;
use App\Exceptions\RefusedException;
use App\Exceptions\UnexpectedOutcomeException;
use stdClass;

class OpenSession
{
    private const string ATTEMPT_WINDOW_SECONDS = '60';

    public function __construct(private readonly CoreProcedures $procedures) {}

    public function handle(string $code, string $clientKey, ?string $date): stdClass
    {
        [$session] = $this->procedures->write('EnterCode', [
            'code' => $code,
            'client_key' => $clientKey,
            'on_date' => $date,
        ]);

        return match ($session->outcome) {
            'ok' => $session,
            'refused' => throw new RefusedException(ApiError::CodeRefused),
            'limited' => throw new RefusedException(ApiError::TooManyAttempts, ['Retry-After' => self::ATTEMPT_WINDOW_SECONDS]),
            default => throw new UnexpectedOutcomeException($session->outcome),
        };
    }
}

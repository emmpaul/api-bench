<?php

namespace App\Database;

use Illuminate\Support\Str;
use PDOException;
use Throwable;

class DriverConnectionLoss
{
    private const string COMMUNICATION_LINK_FAILURE = '08S01';

    private const string SESSION_KILLED = 'Connection may have been terminated by the server';

    public static function matches(Throwable $exception): bool
    {
        return $exception instanceof PDOException
            && (($exception->errorInfo[0] ?? null) === self::COMMUNICATION_LINK_FAILURE
                || Str::contains($exception->getMessage(), self::SESSION_KILLED));
    }
}

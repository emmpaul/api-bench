<?php

namespace App\Exceptions;

use RuntimeException;

class UnexpectedOutcomeException extends RuntimeException
{
    public function __construct(string $outcome)
    {
        parent::__construct("Résultat inattendu de la porte SQL : {$outcome}.");
    }
}

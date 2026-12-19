<?php

namespace App\Exceptions;

use App\Enums\ApiError;
use Exception;
use Illuminate\Contracts\Debug\ShouldntReport;
use Illuminate\Http\JsonResponse;

class RefusedException extends Exception implements ShouldntReport
{
    /**
     * @param  array<string, string>  $headers
     */
    public function __construct(public readonly ApiError $error, private readonly array $headers = [])
    {
        parent::__construct($error->message());
    }

    public static function fromOutcome(string $outcome): self
    {
        return new self(match ($outcome) {
            'unknown_session' => ApiError::InvalidSession,
            'wrong_kind' => ApiError::WrongSessionKind,
            'cart_empty' => ApiError::CartEmpty,
            'product_unavailable' => ApiError::ProductUnavailable,
            'already_booked', 'refused' => ApiError::VoucherAlreadyBooked,
            'no_code' => ApiError::NoCodeAvailable,
            default => throw new UnexpectedOutcomeException($outcome),
        });
    }

    public function render(): JsonResponse
    {
        return $this->error->response($this->headers);
    }
}

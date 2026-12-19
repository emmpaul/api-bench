<?php

namespace App\Enums;

use Illuminate\Http\JsonResponse;

enum ApiError: string
{
    case InvalidRequest = 'invalid_request';
    case InvalidSession = 'invalid_session';
    case PaymentDeclined = 'payment_declined';
    case CodeRefused = 'code_refused';
    case NotFound = 'not_found';
    case ProductNotFound = 'product_not_found';
    case OrderNotFound = 'order_not_found';
    case MethodNotAllowed = 'method_not_allowed';
    case WrongSessionKind = 'wrong_session_kind';
    case CartEmpty = 'cart_empty';
    case VoucherAlreadyBooked = 'voucher_already_booked';
    case NoCodeAvailable = 'no_code_available';
    case ProductUnavailable = 'product_unavailable';
    case TooManyAttempts = 'too_many_attempts';
    case InternalError = 'internal_error';

    public static function fromStatus(int $status): self
    {
        return match (true) {
            $status === 404 => self::NotFound,
            $status === 405 => self::MethodNotAllowed,
            $status >= 500 => self::InternalError,
            default => self::InvalidRequest,
        };
    }

    public function status(): int
    {
        return match ($this) {
            self::InvalidRequest => 400,
            self::InvalidSession => 401,
            self::PaymentDeclined => 402,
            self::CodeRefused => 403,
            self::NotFound, self::ProductNotFound, self::OrderNotFound => 404,
            self::MethodNotAllowed => 405,
            self::WrongSessionKind, self::CartEmpty, self::VoucherAlreadyBooked, self::NoCodeAvailable => 409,
            self::ProductUnavailable => 422,
            self::TooManyAttempts => 429,
            self::InternalError => 500,
        };
    }

    public function message(): string
    {
        return match ($this) {
            self::InvalidRequest => 'Requête invalide.',
            self::InvalidSession => 'Session absente, inconnue ou expirée.',
            self::PaymentDeclined => 'Paiement refusé.',
            self::CodeRefused => 'Code refusé.',
            self::NotFound => 'Route inconnue.',
            self::ProductNotFound => 'Produit inconnu.',
            self::OrderNotFound => 'Commande inconnue.',
            self::MethodNotAllowed => 'Méthode non permise sur cette route.',
            self::WrongSessionKind => 'Cette session ne permet pas cette opération.',
            self::CartEmpty => 'Le panier est vide.',
            self::VoucherAlreadyBooked => 'Ce bon ne peut plus être réservé.',
            self::NoCodeAvailable => 'Plus aucun code chez le fournisseur.',
            self::ProductUnavailable => "Un produit n'est pas disponible.",
            self::TooManyAttempts => "Trop d'essais ; réessayer plus tard.",
            self::InternalError => 'Erreur interne.',
        };
    }

    /**
     * @param  array<string, string>  $headers
     */
    public function response(array $headers = [], ?string $message = null): JsonResponse
    {
        return new JsonResponse(
            ['error' => $this->value, 'message' => $message ?? $this->message()],
            $this->status(),
            $headers,
        );
    }
}

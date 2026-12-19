<?php

namespace App\Payments;

use App\Enums\ChargeState;
use Illuminate\Container\Attributes\Config;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Factory;
use Illuminate\Http\Client\PendingRequest;

class PaymentGateway
{
    private const int TIMEOUT_SECONDS = 3;

    public function __construct(
        private readonly Factory $http,
        #[Config('services.payment.url')] private readonly string $url,
    ) {}

    public function charge(string $orderNumber, string $amount, string $paymentToken): Charge
    {
        if ($this->isNothing($amount)) {
            return new Charge(ChargeState::Approved);
        }

        try {
            $response = $this->client()->post('/charges', [
                'orderNumber' => $orderNumber,
                'amount' => $amount,
                'paymentToken' => $paymentToken,
            ]);
            $charge = Charge::fromResponse($response);
        } catch (ConnectionException) {
            $charge = new Charge(ChargeState::Unreachable);
        }

        return $charge->state === ChargeState::Unreachable
            ? $this->find($orderNumber, $amount)
            : $charge;
    }

    public function find(string $orderNumber, string $amount): Charge
    {
        if ($this->isNothing($amount)) {
            return new Charge(ChargeState::Approved);
        }

        try {
            $response = $this->client()->get('/charges/'.rawurlencode($orderNumber));
        } catch (ConnectionException) {
            return new Charge(ChargeState::Unreachable);
        }

        return $response->notFound()
            ? new Charge(ChargeState::NotFound)
            : Charge::fromResponse($response);
    }

    private function isNothing(string $amount): bool
    {
        return bccomp($amount, '0', 2) === 0;
    }

    private function client(): PendingRequest
    {
        return $this->http
            ->baseUrl($this->url)
            ->connectTimeout(self::TIMEOUT_SECONDS)
            ->timeout(self::TIMEOUT_SECONDS);
    }
}

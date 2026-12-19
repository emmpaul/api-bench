<?php

namespace Tests\Feature;

use App\Enums\ChargeState;
use App\Payments\PaymentGateway;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class PaymentGatewayTest extends TestCase
{
    public function test_a_charge_carries_the_order_number_and_waits_three_seconds_at_most(): void
    {
        $timeouts = [];
        Http::fake(function (Request $request, array $options) use (&$timeouts) {
            $timeouts = [$options['connect_timeout'], $options['timeout']];

            return Http::response(['status' => 'approved', 'chargeId' => 'ch_1', 'amount' => '3.29']);
        });

        $charge = $this->gateway()->charge('W0000000001', '3.29', 'tok_ok');

        $this->assertSame([ChargeState::Approved, 'ch_1', '3.29'], [$charge->state, $charge->id, $charge->amount]);
        $this->assertSame([3, 3], $timeouts);
        $this->assertSame([
            ['POST', 'http://payment.test/charges', ['orderNumber' => 'W0000000001', 'amount' => '3.29', 'paymentToken' => 'tok_ok']],
        ], $this->sentRequests());
    }

    public function test_a_charge_without_an_answer_is_looked_up_and_never_sent_again(): void
    {
        Http::fake([
            'payment.test/charges' => Http::failedConnection(),
            'payment.test/charges/W0000000001' => Http::response(['status' => 'approved', 'chargeId' => 'ch_2', 'amount' => '3.29']),
        ]);

        $charge = $this->gateway()->charge('W0000000001', '3.29', 'tok_ok');

        $this->assertSame([ChargeState::Approved, 'ch_2'], [$charge->state, $charge->id]);
        $this->assertSame(['POST', 'GET'], array_column($this->sentRequests(), 0));
    }

    public function test_an_unreachable_service_is_not_a_refusal(): void
    {
        Http::fake(['*' => Http::failedConnection()]);

        $this->assertSame(ChargeState::Unreachable, $this->gateway()->charge('W0000000001', '3.29', 'tok_ok')->state);
    }

    public function test_an_unknown_order_is_not_found(): void
    {
        Http::fake(['*' => Http::response(['error' => 'not_found'], 404)]);

        $this->assertSame(ChargeState::NotFound, $this->gateway()->find('W0000000001', '3.29')->state);
    }

    public function test_nothing_is_charged_when_the_card_pays_everything(): void
    {
        Http::fake();

        $charge = $this->gateway()->charge('W0000000001', '0.00', 'tok_ok');

        $this->assertSame([ChargeState::Approved, null, '0.00'], [$charge->state, $charge->id, $charge->amount]);
        Http::assertNothingSent();
    }

    private function gateway(): PaymentGateway
    {
        return $this->app->make(PaymentGateway::class);
    }

    /**
     * @return list<array{string, string, array<string, string>}>
     */
    private function sentRequests(): array
    {
        return Http::recorded()
            ->map(fn (array $exchange): array => [$exchange[0]->method(), $exchange[0]->url(), $exchange[0]->data()])
            ->all();
    }
}

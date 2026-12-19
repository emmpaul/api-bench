<?php

namespace Tests\Unit;

use App\Actions\Cart\PriceCart;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class PriceCartTest extends TestCase
{
    private const array RATES = [['code' => 'T1', 'rate' => '0.06000'], ['code' => 'T2', 'rate' => '0.08875']];

    /**
     * @return array<string, array{array<string, mixed>}>
     */
    public static function contractCases(): array
    {
        $contract = json_decode(
            file_get_contents(__DIR__.'/../../../../contract/pricing-cases.json'),
            associative: true,
            flags: JSON_THROW_ON_ERROR,
        );

        return array_map(
            fn (array $case): array => [$case],
            array_column($contract['cases'], null, 'name'),
        );
    }

    /**
     * @param  array<string, mixed>  $case
     */
    #[DataProvider('contractCases')]
    public function test_it_prices_the_contract_cases_to_the_cent(array $case): void
    {
        $lines = array_map(fn (array $line): array => [
            'productId' => $line['productId'],
            'name' => 'Produit',
            'quantity' => $line['quantity'],
            'unitPrice' => $line['unitPrice'],
        ], $case['lines']);

        $cart = (new PriceCart)->handle($lines, self::RATES, '0.00');

        $this->assertSame(array_column($case['lines'], 'lineTotal'), array_column($cart->lines, 'lineTotal'));
        $this->assertSame($case['subtotal'], $cart->subtotal);
        $this->assertSame([$case['tax1'], $case['tax2']], array_column($cart->taxes, 'amount'));
        $this->assertSame($case['total'], $cart->total);
    }

    /**
     * @return array<string, array{string, string, string}>
     */
    public static function balances(): array
    {
        return [
            'solde insuffisant' => ['10.50', '10.50', '3.29'],
            'solde exact' => ['13.79', '13.79', '0.00'],
            'solde plus grand que le total' => ['50.00', '13.79', '0.00'],
            'solde nul' => ['0.00', '0.00', '13.79'],
        ];
    }

    #[DataProvider('balances')]
    public function test_the_gift_card_pays_first_and_credit_pays_the_rest(string $balance, string $gift, string $credit): void
    {
        $line = ['productId' => 1, 'name' => 'Produit', 'quantity' => 1, 'unitPrice' => '12.00'];

        $cart = (new PriceCart)->handle([$line], self::RATES, $balance);

        $this->assertSame([$gift, $credit], [$cart->giftAmount, $cart->creditAmount]);
    }
}

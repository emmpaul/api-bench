<?php

namespace App\Actions\Cart;

use App\Auth\PortalSession;
use App\Database\CoreProcedures;
use App\Enums\ApiError;
use App\Exceptions\RefusedException;
use App\Models\Product;
use App\Models\TaxRate;

class ReplaceCart
{
    public function __construct(
        private readonly CoreProcedures $procedures,
        private readonly PriceCart $priceCart,
    ) {}

    /**
     * @param  list<array{productId: int, quantity: int}>  $lines
     */
    public function handle(PortalSession $session, array $lines): PricedCart
    {
        [$saved] = $this->procedures->write('SaveCart', [
            'token' => $session->token,
            'lines' => json_encode($lines, JSON_THROW_ON_ERROR),
        ]);

        if ($saved->outcome !== 'ok') {
            throw RefusedException::fromOutcome($saved->outcome);
        }

        return $this->priceCart->handle(
            $lines === [] ? [] : $this->describe($session->catalogId, $lines),
            $this->rates(),
            $session->balance,
        );
    }

    /**
     * @param  non-empty-list<array{productId: int, quantity: int}>  $lines
     * @return list<array{productId: int, name: string, quantity: int, unitPrice: string}>
     */
    private function describe(int $catalogId, array $lines): array
    {
        $quantities = array_column($lines, 'quantity', 'productId');

        $products = Product::query()
            ->visibleIn($catalogId, 'fr')
            ->whereIn('product_id', array_keys($quantities))
            ->orderBy('product_id')
            ->get(['product_id', 'name', 'price']);

        if ($products->count() !== count($lines)) {
            throw new RefusedException(ApiError::ProductUnavailable);
        }

        return $products->map(fn (Product $product): array => [
            'productId' => $product->product_id,
            'name' => $product->name,
            'quantity' => $quantities[$product->product_id],
            'unitPrice' => $product->price,
        ])->all();
    }

    /**
     * @return list<array{code: string, rate: string}>
     */
    private function rates(): array
    {
        return TaxRate::query()
            ->orderBy('position')
            ->get(['tax_code', 'rate'])
            ->map(fn (TaxRate $tax): array => ['code' => $tax->tax_code, 'rate' => $tax->rate])
            ->all();
    }
}

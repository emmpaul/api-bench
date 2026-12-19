<?php

namespace App\Actions\Catalog;

use App\Enums\ApiError;
use App\Exceptions\RefusedException;
use App\Models\Product;

class FindProduct
{
    public function __construct(private readonly CatalogCache $cache) {}

    public function handle(int $catalogId, int $productId, string $lang): Product
    {
        return $this->cache->remember(
            ['product', $catalogId, $productId, $lang],
            fn () => Product::query()
                ->visibleIn($catalogId, $lang)
                ->where('product_id', $productId)
                ->first(['product_id', 'name', 'description', 'category_id', 'region_id', 'supplier', 'price']),
        ) ?? throw new RefusedException(ApiError::ProductNotFound);
    }
}

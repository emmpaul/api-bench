<?php

namespace App\Actions\Catalog;

class ProductFilters
{
    public function __construct(
        public readonly string $lang,
        public readonly ?int $category,
        public readonly ?int $region,
        public readonly ?string $minPrice,
        public readonly ?string $maxPrice,
        public readonly ?string $text,
        public readonly string $sort,
        public readonly int $page,
        public readonly int $pageSize,
    ) {}
}

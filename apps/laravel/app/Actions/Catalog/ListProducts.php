<?php

namespace App\Actions\Catalog;

use App\Models\Product;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;

class ListProducts
{
    public function __construct(private readonly CatalogCache $cache) {}

    /**
     * @return LengthAwarePaginator<int, Product>
     */
    public function handle(int $catalogId, ProductFilters $filters): LengthAwarePaginator
    {
        return $this->cache->remember(
            ['products', $catalogId, $filters],
            fn () => $this->query($catalogId, $filters)->paginate(
                perPage: $filters->pageSize,
                columns: ['product_id', 'name', 'category_id', 'region_id', 'supplier', 'price'],
                page: $filters->page,
            ),
        );
    }

    /**
     * @return Builder<Product>
     */
    private function query(int $catalogId, ProductFilters $filters): Builder
    {
        return Product::query()
            ->visibleIn($catalogId, $filters->lang)
            ->when($filters->category, fn (Builder $query, int $id) => $query->where('category_id', $id))
            ->when($filters->region, fn (Builder $query, int $id) => $query->where('region_id', $id))
            ->when($filters->minPrice !== null, fn (Builder $query) => $query->where('price', '>=', $filters->minPrice))
            ->when($filters->maxPrice !== null, fn (Builder $query) => $query->where('price', '<=', $filters->maxPrice))
            ->when($filters->text !== null, fn (Builder $query) => $query->nameContains($filters->text))
            ->orderBy(...match ($filters->sort) {
                'price' => ['price', 'asc'],
                '-price' => ['price', 'desc'],
                default => ['name', 'asc'],
            })
            ->orderBy('product_id');
    }
}

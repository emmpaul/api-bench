<?php

namespace App\Actions\Catalog;

use App\Models\Category;
use Illuminate\Database\Eloquent\Collection;

class ListCategories
{
    public function __construct(private readonly CatalogCache $cache) {}

    /**
     * @return Collection<int, Category>
     */
    public function handle(string $lang): Collection
    {
        return $this->cache->remember(
            ['categories', $lang],
            fn () => Category::query()
                ->where('lang', $lang)
                ->orderBy('category_id')
                ->get(['category_id', 'name']),
        );
    }
}

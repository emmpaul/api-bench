<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Attributes\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

#[Table('app.product', key: 'product_id', incrementing: false, timestamps: false)]
class Product extends Model
{
    /**
     * @param  Builder<self>  $query
     */
    #[Scope]
    protected function visibleIn(Builder $query, int $catalogId, string $lang): void
    {
        $query->where('catalog_id', $catalogId)->where('lang', $lang);
    }

    /**
     * @param  Builder<self>  $query
     */
    #[Scope]
    protected function nameContains(Builder $query, string $text): void
    {
        $literal = preg_replace('/[\[%_]/', '[$0]', $text);

        $query->where('name', 'like', "%{$literal}%");
    }
}

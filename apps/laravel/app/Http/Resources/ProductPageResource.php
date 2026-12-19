<?php

namespace App\Http\Resources;

use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * @mixin LengthAwarePaginator<int, Product>
 */
class ProductPageResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'items' => ProductResource::collection($this->items()),
            'page' => $this->currentPage(),
            'pageSize' => $this->perPage(),
            'total' => $this->total(),
        ];
    }
}

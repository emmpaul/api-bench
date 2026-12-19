<?php

namespace App\Http\Resources;

use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Product
 */
class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->product_id,
            'name' => $this->name,
            'description' => $this->whenHas('description'),
            'categoryId' => $this->category_id,
            'regionId' => $this->region_id,
            'supplier' => $this->supplier,
            'price' => $this->price,
        ];
    }
}

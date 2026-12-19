<?php

namespace App\Http\Resources;

use App\Models\Category;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property-read Collection<int, Category> $resource
 */
class CategoryListResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return ['items' => CategoryResource::collection($this->resource)];
    }
}

<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use stdClass;

/**
 * @mixin stdClass
 */
class BookingResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'number' => $this->booking_number,
            'supplierCode' => $this->supplier_code,
            'date' => $this->on_date,
        ];
    }
}

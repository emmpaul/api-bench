<?php

namespace App\Http\Requests;

class BookVoucherRequest extends JsonRequest
{
    public function rules(): array
    {
        return ['date' => self::CALENDAR_DATE];
    }
}

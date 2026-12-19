<?php

namespace App\Http\Requests;

class CheckoutRequest extends JsonRequest
{
    public function rules(): array
    {
        return [
            'attemptKey' => ['bail', 'present', 'string', 'regex:/^[A-Za-z0-9_-]{8,64}\z/'],
            'paymentToken' => ['present', 'string', 'min:1', 'max:64'],
        ];
    }
}

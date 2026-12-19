<?php

namespace App\Http\Requests;

class ReplaceCartRequest extends JsonRequest
{
    public function rules(): array
    {
        return [
            'lines' => ['bail', 'present', 'list', 'max:50'],
            'lines.*' => ['array'],
            'lines.*.productId' => ['bail', 'present', 'integer:strict', 'between:1,'.self::MAX_INTEGER, 'distinct:strict'],
            'lines.*.quantity' => ['bail', 'present', 'integer:strict', 'between:1,99'],
        ];
    }

    /**
     * @return list<array{productId: int, quantity: int}>
     */
    public function lines(): array
    {
        return array_map(
            fn (array $line): array => ['productId' => $line['productId'], 'quantity' => $line['quantity']],
            $this->validated('lines'),
        );
    }
}

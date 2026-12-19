<?php

namespace App\Http\Requests;

class ShowProductRequest extends QueryRequest
{
    public function validationData(): array
    {
        return [...parent::validationData(), 'id' => $this->route('id')];
    }

    public function rules(): array
    {
        return [
            'id' => $this->positiveInteger(),
            'lang' => self::LANG,
        ];
    }

    public function productId(): int
    {
        return $this->safe()->integer('id');
    }
}

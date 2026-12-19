<?php

namespace App\Http\Requests;

abstract class QueryRequest extends ApiRequest
{
    protected const array LANG = ['string', 'in:fr,en'];

    protected const string DEFAULT_LANG = 'fr';

    public function validationData(): array
    {
        return $this->query->all();
    }

    /**
     * @return list<string>
     */
    protected function positiveInteger(int $max = self::MAX_INTEGER): array
    {
        return ['bail', 'string', 'regex:/^[0-9]+\z/', 'integer', "between:1,{$max}"];
    }

    public function lang(): string
    {
        return $this->safe()->input('lang', self::DEFAULT_LANG);
    }
}

<?php

namespace App\Http\Requests;

class ListCategoriesRequest extends QueryRequest
{
    public function rules(): array
    {
        return ['lang' => self::LANG];
    }
}

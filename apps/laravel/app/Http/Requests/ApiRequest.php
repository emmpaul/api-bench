<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\ValidationException;

abstract class ApiRequest extends FormRequest
{
    protected const int MAX_INTEGER = 2147483647;

    /**
     * @return array<string, list<mixed>>
     */
    abstract public function rules(): array;

    protected function failedValidation(Validator $validator): never
    {
        throw new ValidationException($validator);
    }
}

<?php

namespace App\Http\Requests;

use App\Enums\ApiError;
use Illuminate\Http\Exceptions\HttpResponseException;
use JsonException;
use stdClass;

abstract class JsonRequest extends ApiRequest
{
    protected const array CALENDAR_DATE = [
        'bail', 'nullable', 'string', 'regex:/^\d{4}-\d{2}-\d{2}\z/', 'date_format:Y-m-d', 'after_or_equal:0001-01-01',
    ];

    public function validationData(): array
    {
        return array_map(
            fn (mixed $value): mixed => is_array($value) ? array_map($this->objectToArray(...), $value) : $value,
            get_object_vars($this->decodeObject()),
        );
    }

    private function decodeObject(): stdClass
    {
        try {
            $body = json_decode($this->getContent(), flags: JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            $body = null;
        }

        return $body instanceof stdClass
            ? $body
            : throw new HttpResponseException(ApiError::InvalidRequest->response(message: 'Objet JSON attendu.'));
    }

    private function objectToArray(mixed $value): mixed
    {
        return $value instanceof stdClass ? get_object_vars($value) : $value;
    }
}

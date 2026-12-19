<?php

namespace App\Http\Requests;

class OpenSessionRequest extends JsonRequest
{
    public function validationData(): array
    {
        return [...parent::validationData(), 'clientKey' => $this->header('X-Client-Key')];
    }

    public function rules(): array
    {
        return [
            'clientKey' => ['present', 'string', 'regex:/^.{1,64}\z/su'],
            'code' => ['present', 'string', 'min:1', 'max:40'],
            'date' => self::CALENDAR_DATE,
        ];
    }
}

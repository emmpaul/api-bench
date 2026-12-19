<?php

namespace App\Validation;

use Illuminate\Validation\Validator;

class StrictValidator extends Validator
{
    protected function presentOrRuleIsImplicit($rule, $attribute, $value): bool
    {
        return $this->validatePresent($attribute, $value) || $this->isImplicit($rule);
    }
}

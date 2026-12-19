<?php

namespace App\Enums;

enum ChargeState: string
{
    case Approved = 'approved';
    case Declined = 'declined';
    case NotFound = 'not_found';
    case Unreachable = 'unreachable';
}

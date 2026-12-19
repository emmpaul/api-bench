<?php

namespace App\Enums;

enum CheckoutMode: string
{
    case Hold = 'hold';
    case Lock = 'lock';
}

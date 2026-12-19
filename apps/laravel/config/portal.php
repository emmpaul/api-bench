<?php

use App\Enums\CheckoutMode;

return [

    'checkout_mode' => CheckoutMode::from(env('CHECKOUT_MODE', CheckoutMode::Hold->value)),

    'catalog_cache_seconds' => (int) env('CATALOG_CACHE_SECONDS', 0),

];

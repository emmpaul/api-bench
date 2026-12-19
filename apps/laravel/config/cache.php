<?php

return [

    'default' => env('CACHE_STORE', 'apc'),

    'stores' => [

        'apc' => [
            'driver' => 'apc',
        ],

        'array' => [
            'driver' => 'array',
            'serialize' => true,
        ],

    ],

    'prefix' => 'catalog:',

];

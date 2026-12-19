<?php

return [

    'defaults' => [
        'guard' => 'portal',
    ],

    'guards' => [
        'portal' => [
            'driver' => 'portal-session',
        ],
    ],

];

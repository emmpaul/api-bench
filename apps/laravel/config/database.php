<?php

return [

    'default' => 'core',

    'connections' => [

        'core' => [
            'driver' => 'sqlsrv',
            'host' => env('CORE_DB_HOST', '127.0.0.1'),
            'port' => env('CORE_DB_PORT', '1433'),
            'database' => env('CORE_DB_DATABASE', 'bench_core'),
            'username' => env('CORE_DB_USER', 'bench_api'),
            'password' => env('CORE_DB_PASSWORD', ''),
            'prefix' => '',
            'encrypt' => 'yes',
            'trust_server_certificate' => 'true',
            'multiple_active_result_sets' => false,
            'mask_bindings_in_exception_messages' => true,
            'options' => extension_loaded('pdo_sqlsrv') ? [
                PDO::SQLSRV_ATTR_DIRECT_QUERY => true,
                PDO::SQLSRV_ATTR_FETCHES_NUMERIC_TYPE => true,
                PDO::SQLSRV_ATTR_FORMAT_DECIMALS => true,
            ] : [],
        ],

    ],

];

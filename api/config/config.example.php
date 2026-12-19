<?php
declare(strict_types=1);

// Copy to config.local.php and edit only the private copy.
return [
    'environment' => 'production', // 'test' selects test_dsn and easypost_test.
    'test_dsn' => 'mysql:host=localhost;dbname=YOUR_DATABASE_test;charset=utf8mb4',
    'dsn' => 'mysql:host=localhost;dbname=YOUR_DATABASE;charset=utf8mb4',
    'username' => 'YOUR_DATABASE_USERNAME',
    'password' => 'YOUR_DATABASE_PASSWORD',
    'secure_cookies' => true, // Use false only for local HTTP development.
    'currency' => 'USD',
    // Independent profiles. Import tracking.sql in each database before enabling.
    'easypost_test' => [
        'enabled' => false,
        'api_key' => '',
        'webhook_secret' => '',
        'rate_cents' => 3, // Simulated.
        'limit_cents' => 300,
    ],
    // Live credentials only. Keep disabled until you confirm the rate.
    'easypost' => [
        'enabled' => false,
        'api_key' => '',
        'webhook_secret' => '',
        'rate_cents' => 0, // Set to your confirmed maximum USD cents per shipment.
        'limit_cents' => 300,
    ],
];

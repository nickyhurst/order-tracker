<?php
return [
    'dsn' => 'mysql:host=localhost;port=3306;dbname=[DB_NAME];charset=utf8mb4',
    'username' => '[DB_USER]',
    'password' => '[DB_PASSWORD]',
    // false ONLY for local HTTP development. Use true over production HTTPS.
    'secure_cookies' => true,
    'currency' => 'USD',
];

<?php
declare(strict_types=1);
function config(): array {
    static $config;
    return $config ??= require __DIR__ . '/config.local.php';
}
function db(): PDO {
    static $pdo;
    $c = config();
    return $pdo ??= new PDO($c['dsn'], $c['username'], $c['password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_STRINGIFY_FETCHES => false,
    ]);
}

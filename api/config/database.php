<?php
declare(strict_types=1);

function config(): array
{
    static $config;
    if (isset($config)) {
        return $config;
    }

    $path = __DIR__ . '/config.local.php';
    if (!is_file($path) || !is_readable($path)) {
        throw new RuntimeException('Missing or unreadable config.local.php.');
    }
    $settings = require $path;
    if (!is_array($settings)) {
        throw new RuntimeException('config.local.php must return an array.');
    }
    return $config = resolveSettings($settings);
}

function resolveSettings(array $settings): array
{
    $mode = array_key_exists('environment', $settings) ? $settings['environment'] : 'production';
    if (!in_array($mode, ['production', 'test'], true)) {
        throw new RuntimeException('Invalid environment. Choose test or production.');
    }
    $settings['environment'] = $mode;
    // Select the database and EasyPost profile together, without production fallbacks.
    if ($mode === 'test') {
        $settings['dsn'] = $settings['test_dsn'] ?? null;
        $settings['easypost'] = $settings['easypost_test'] ?? [];
    }
    unset($settings['test_dsn'], $settings['easypost_test']);
    foreach (['dsn', 'username', 'password'] as $key) {
        if (!is_string($settings[$key] ?? null) || trim($settings[$key]) === '') {
            throw new RuntimeException("Missing or empty $key in config.local.php.");
        }
    }
    if (!str_starts_with($settings['dsn'], 'mysql:') ||
        preg_match_all('/(?:^mysql:|;)\s*dbname\s*=\s*([^;]+)/i', $settings['dsn'], $names) !== 1 ||
        str_starts_with(trim($names[1][0]), 'YOUR_DATABASE') ||
        $settings['username'] === 'YOUR_DATABASE_USERNAME' ||
        $settings['password'] === 'YOUR_DATABASE_PASSWORD') {
        throw new RuntimeException('Set the MySQL database name and credentials in config.local.php.');
    }
    if (!is_bool($settings['secure_cookies'] ?? null)) {
        throw new RuntimeException('secure_cookies must be true or false in config.local.php.');
    }
    if (!is_string($settings['currency'] ?? null) || !preg_match('/^[A-Z]{3}$/D', $settings['currency'])) {
        throw new RuntimeException('Use a three-letter uppercase currency code in config.local.php.');
    }
    $name = strtolower(trim($names[1][0]));
    if ($name === '' || str_ends_with($name, '_test') !== ($mode === 'test')) {
        throw new RuntimeException('Only the test database name must end in _test.');
    }
    return $settings;
}

function db(): PDO
{
    static $pdo;
    $c = config();
    return $pdo ??= new PDO($c['dsn'], $c['username'], $c['password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_STRINGIFY_FETCHES => false,
    ]);
}

<?php
declare(strict_types=1);

function strField(array $data, string $key, int $max, bool $required = false): string
{
    $value = $data[$key] ?? '';
    if (!is_string($value)) {
        fail(422, "$key must be text.");
    }
    $value = trim($value);
    if (mb_strlen($value) > $max || ($required && $value === '')) {
        fail(422, "Invalid $key.");
    }
    return $value;
}

function dateField(array $data, string $key, bool $required = false): ?string
{
    $value = strField($data, $key, 10, $required);
    if ($value === '') {
        return null;
    }
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
    if (!$date || $date->format('Y-m-d') !== $value || (int) substr($value, 0, 4) < 1000) {
        fail(422, "Invalid $key date.");
    }
    return $value;
}

function urlField(array $data, string $key): string
{
    $value = strField($data, $key, 2048);
    if ($value === '') {
        return '';
    }
    if (!filter_var($value, FILTER_VALIDATE_URL) ||
        !in_array(strtolower(parse_url($value, PHP_URL_SCHEME) ?? ''), ['http', 'https'], true)) {
        fail(422, "Invalid $key URL; use HTTP or HTTPS.");
    }
    return $value;
}

function moneyField(array $data, string $key): ?string
{
    $value = $data[$key] ?? '';
    if ($value === '') {
        return null;
    }
    if (!is_numeric($value) || !preg_match('/^\d{1,10}(\.\d{1,2})?$/D', (string) $value)) {
        fail(422, "Invalid $key amount.");
    }
    return (string) $value;
}

function intField(mixed $v, string $key, int $max = 2147483647): int
{
    $number = filter_var($v, FILTER_VALIDATE_INT, [
        'options' => ['min_range' => 1, 'max_range' => $max],
    ]);
    if ($number === false || is_bool($v)) {
        fail(422, "Invalid $key.");
    }
    return $number;
}

function boolField(array $d, string $key, bool $default = false): bool
{
    $value = $d[$key] ?? $default;
    if (!is_bool($value)) {
        fail(422, "Invalid $key.");
    }
    return $value;
}

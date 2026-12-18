<?php
declare(strict_types=1);
class ApiError extends RuntimeException {
    public function __construct(public int $status, string $message) { parent::__construct($message); }
}
function fail(int $status, string $message): never { throw new ApiError($status, $message); }
function respond(mixed $data, int $status = 200): never {
    http_response_code($status);
    echo json_encode($data, JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
function body(): array {
    if (!str_starts_with(strtolower($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json')) fail(415, 'Expected JSON.');
    $raw = file_get_contents('php://input', false, null, 0, 1000001);
    if (strlen($raw) > 1000000) fail(413, 'Request too large.');
    try { $data = json_decode($raw, true, 64, JSON_THROW_ON_ERROR); } catch (JsonException) { fail(400, 'Invalid JSON.'); }
    if (!is_array($data) || array_is_list($data)) fail(400, 'Expected a JSON object.');
    return $data;
}
function strField(array $data, string $key, int $max, bool $required = false): string {
    $value = $data[$key] ?? '';
    if (!is_string($value)) fail(422, "$key must be text.");
    $value = trim($value);
    if (mb_strlen($value) > $max || ($required && $value === '')) fail(422, "Invalid $key.");
    return $value;
}
function dateField(array $data, string $key, bool $required = false): ?string {
    $v = strField($data, $key, 10, $required);
    if ($v === '') return null;
    $d = DateTimeImmutable::createFromFormat('!Y-m-d', $v);
    if (!$d || $d->format('Y-m-d') !== $v || (int)substr($v,0,4) < 1000) fail(422, "Invalid $key date.");
    return $v;
}
function urlField(array $data, string $key): string {
    $v = strField($data, $key, 2048);
    if ($v !== '' && (!filter_var($v, FILTER_VALIDATE_URL) || !in_array(strtolower(parse_url($v, PHP_URL_SCHEME) ?? ''), ['http','https'], true))) fail(422, "Invalid $key URL; use HTTP or HTTPS.");
    return $v;
}
function moneyField(array $data, string $key): ?string {
    $v = $data[$key] ?? '';
    if ($v === '' || $v === null) return null;
    if (!is_numeric($v) || !preg_match('/^\d{1,10}(\.\d{1,2})?$/D', (string)$v)) fail(422, "Invalid $key amount.");
    return (string)$v;
}
function intField(mixed $v, string $key, int $max = 2147483647): int {
    $n = filter_var($v, FILTER_VALIDATE_INT, ['options'=>['min_range'=>1,'max_range'=>$max]]);
    if ($n === false || is_bool($v)) fail(422, "Invalid $key.");
    return $n;
}
function boolField(array $d, string $key, bool $default = false): bool {
    $v = $d[$key] ?? $default;
    if (!is_bool($v)) fail(422, "Invalid $key.");
    return $v;
}

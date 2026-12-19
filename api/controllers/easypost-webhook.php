<?php
declare(strict_types=1);

// Verify the original request bytes before decoding the event.
function validTrackingSignature(string $raw, array $headers, string $secret, int $now): bool
{
    $stamp = $headers['HTTP_X_TIMESTAMP'] ?? '';
    $path = $headers['HTTP_X_PATH'] ?? '';
    $signature = strtolower($headers['HTTP_X_HMAC_SIGNATURE_V2'] ?? '');
    $time = DateTimeImmutable::createFromFormat(DATE_RFC2822, $stamp);
    if (!$time || !$path || $secret === '' || $time->getTimestamp() < $now - 60 || $time->getTimestamp() > $now + 30) {
        return false;
    }
    $expected = 'hmac-sha256-hex=' . hash_hmac('sha256', $stamp . 'POST' . $path . $raw, $secret);
    return hash_equals($expected, $signature);
}

function receiveTracker(): array
{
    $c = trackingSettings();
    $raw = file_get_contents('php://input', false, null, 0, 1000001);
    if (strlen($raw) > 1000000) {
        fail(413, 'Event too large.');
    }
    if (!validTrackingSignature($raw, $_SERVER, $c['webhook_secret'], time())) {
        fail(401, 'Invalid webhook.');
    }
    $event = json_decode($raw, true);
    if (!is_array($event)) {
        fail(400, 'Invalid event.');
    }
    $tracker = $event['result'] ?? null;
    if (($event['description'] ?? '') === 'tracker.updated' && is_array($tracker) && validTracker($tracker)) {
        storeScan($tracker);
    }
    return ['ok' => true];
}

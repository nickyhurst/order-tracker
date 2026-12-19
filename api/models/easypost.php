<?php
declare(strict_types=1);

// Only locally composed diagnostics may reach the browser or PHP error log.
class TrackingFailure extends RuntimeException
{
}

function providerFailure(int $http, mixed $error): TrackingFailure
{
    $code = $error['code'] ?? '';
    $message = $error['message'] ?? '';
    $label = is_string($code) && preg_match('/^(TRACKER|TRACKING|API|PAYMENT|AUTHENTICATION|BILLING|CARRIER|USER|MODE|WALLET|REQUEST)[._][A-Z_.]{1,64}$/D', $code)
        ? " ($code)" : '';
    $reason = is_string($message) ? strtolower($message . $label) : '';
    $detail = match (true) {
        $http === 401 => 'Authentication failed. Check the active API key.',
        $http === 402, (bool) preg_match('/insufficient|balance|funds|payment|billing|wallet/', $reason)
            => 'Check account billing, wallet balance and payment method.',
        $http === 403 => 'Access denied. Verify account and carrier permissions.',
        $http === 429 => 'Rate limit reached. Wait before retrying.',
        $http >= 500 => 'Provider temporarily unavailable.',
        str_contains($reason, 'carrier') => 'Check the carrier and its tracking permissions.',
        str_contains($reason, 'tracking'), $http === 422 => 'Check the tracking number and carrier.',
        default => 'Request rejected. Review the account with EasyPost support.',
    };
    return new TrackingFailure("HTTP $http$label. $detail");
}

function easyPostRequest(string $action, string $carrier, string $code): array
{
    $url = 'https://api.easypost.com/v2/trackers';
    $options = [
        CURLOPT_USERPWD => trackingSettings()['api_key'] . ':', CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 12,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
    ];
    if ($action === 'retrieve') {
        $url .= '/' . rawurlencode($code);
    } elseif ($action === 'lookup') {
        $url .= '?' . http_build_query(['tracking_codes[]' => $code, 'carrier' => $carrier,
            'start_datetime' => gmdate('Y-m-d\TH:i:s\Z', strtotime('-95 days')),
            'end_datetime' => gmdate('Y-m-d\TH:i:s\Z', strtotime('tomorrow'))]);
    } elseif ($action === 'registration') {
        $options[CURLOPT_POSTFIELDS] = json_encode(['tracker' => ['carrier' => $carrier, 'tracking_code' => $code]], JSON_THROW_ON_ERROR);
    } else {
        throw new TrackingFailure('Unknown tracking operation.');
    }
    $ch = curl_init($url);
    curl_setopt_array($ch, $options);
    $raw = curl_exec($ch);
    $http = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    if ($raw === false) {
        $errno = curl_errno($ch);
        throw new TrackingFailure("Connection error $errno: " . curl_strerror($errno));
    }
    $body = json_decode($raw, true);
    if ($http < 200 || $http >= 300) {
        throw providerFailure($http, $body['error'] ?? null);
    }
    if (!is_array($body)) {
        throw new TrackingFailure("HTTP $http. Invalid response format.");
    }
    if ($action === 'lookup' && (!is_array(json_decode($raw)->trackers ?? null) || isset($body['error']))) {
        throw new TrackingFailure('Invalid lookup response. No new registration sent.');
    }
    return $body;
}

function validTracker(array $t): bool
{
    return ($t['mode'] ?? null) === config()['environment']
        && is_string($t['id'] ?? null) && str_starts_with($t['id'], 'trk_')
        && is_string($t['status'] ?? null) && is_string($t['updated_at'] ?? null);
}

<?php
declare(strict_types=1);

// Amounts are in cents. A retry reuses its reservation, including at the monthly limit.
function trackingUsage(): array
{
    if (!trackingEnabled()) {
        return ['enabled' => false];
    }
    $c = trackingSettings();
    $row = db()->query("SELECT COUNT(*) AS registrations, COALESCE(SUM(cents),0) AS spent
        FROM package_trackers WHERE reserved_at >= DATE_FORMAT(UTC_DATE(), '%Y-%m-01')")->fetch();
    return [
        'enabled' => true,
        'mode' => config()['environment'],
        'registrations' => (int) $row['registrations'],
        'spent' => (int) $row['spent'],
        'limit' => $c['limit_cents'],
        'rate' => $c['rate_cents']
    ];
}

function reservePackage(PDO $pdo, array $shipment, array $data, string $key, bool $enabled): bool
{
    // Serialize monthly reservations across tabs. Commit before doing any network I/O.
    $pdo->query('SELECT id FROM users WHERE id=1 FOR UPDATE')->fetch();
    $s = $pdo->prepare('SELECT order_id, provider_id, status, reserved_at, cents FROM package_trackers WHERE package_key=? FOR UPDATE');
    $s->execute([$key]);
    $existing = $s->fetch();
    if (empty($existing['provider_id']) && manualCarrier($shipment['carrier'])) {
        fail(422, 'Automatic tracking requires a connected carrier account. Use manual tracking.');
    }
    $retry = ($data['retry'] ?? false) === true;
    if ($retry && (!$existing || !$enabled || $existing['status'] !== 'unconfirmed' || $existing['provider_id'] !== null)) {
        fail(409, 'Registration changed or is in progress. Reload this page.');
    }
    if ($existing) {
        if ((int) $existing['order_id'] !== (int) $shipment['order_id']) {
            fail(409, 'Tracking number already registered.');
        }
    }
    // Pause and resume only change the local flag. Never reserve another fee here.
    if ($existing && !$retry) {
        if (!$existing['provider_id']) {
            fail(409, 'Registration is unresolved. Reload this page.');
        }
        $pdo->prepare('UPDATE package_trackers SET enabled=? WHERE package_key=?')->execute([(int) $enabled, $key]);
        return false;
    }
    if (!$enabled) {
        fail(409, 'Refresh the order before changing tracking.');
    }
    if ($shipment['archived'] || $shipment['delivery_date'] || in_array($shipment['status'], ['Delivered', 'Cancelled', 'Returned'], true)) {
        fail(422, 'Only open shipments can be registered.');
    }
    if (!extension_loaded('curl')) {
        fail(503, 'PHP cURL is required.');
    }
    $usage = trackingUsage();
    if (($data['rate'] ?? null) !== $usage['rate']) {
        fail(409, 'Rate changed. Refresh before registering.');
    }
    if ($retry) {
        if (substr($existing['reserved_at'], 0, 7) !== gmdate('Y-m') || (int) $existing['cents'] < $usage['rate']) {
            fail(409, 'Reservation month or rate changed. Reconcile this tracker with EasyPost before registering.');
        }
        $pdo->prepare("UPDATE package_trackers SET status='pending' WHERE package_key=?")->execute([$key]);
        return true;
    }
    if ($usage['spent'] + $usage['rate'] > $usage['limit']) {
        fail(409, 'Monthly tracking budget reached.');
    }
    $pdo->prepare('INSERT INTO package_trackers(package_key,order_id,reserved_at,cents) VALUES(?,?,UTC_TIMESTAMP(),?)')
        ->execute([$key, $shipment['order_id'], $usage['rate']]);
    return true;
}

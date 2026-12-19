<?php
declare(strict_types=1);

function trackingEnabled(): bool
{
    return (config()['easypost']['enabled'] ?? false) === true;
}

function trackingSettings(): array
{
    if (!trackingEnabled()) {
        fail(503, 'EasyPost is disabled.');
    }
    $c = config()['easypost'];
    foreach (['api_key', 'webhook_secret'] as $field) {
        if (!is_string($c[$field] ?? null) || trim($c[$field]) === '') {
            fail(503, 'Configure EasyPost credentials first.');
        }
    }
    $prefix = config()['environment'] === 'test' ? 'EZTK' : 'EZAK';
    if (!str_starts_with($c['api_key'], $prefix)) {
        fail(503, 'EasyPost key does not match this environment.');
    }
    foreach (['rate_cents', 'limit_cents'] as $field) {
        if (!is_int($c[$field] ?? null) || $c[$field] < 1 || $c[$field] > 300) {
            fail(503, 'Configure the EasyPost rate and limit in cents (1–300).');
        }
    }
    if ($c['rate_cents'] < 3) {
        fail(503, 'Reserve at least three cents per shipment.');
    }
    return $c;
}

// EasyPost standalone tracking requires separate credentials for these carriers.
// https://support.easypost.com/hc/en-us/articles/360044353091-Understanding-Trackers
function manualCarrier(string $carrier): bool
{
    $name = strtolower(preg_replace('/[^a-zA-Z0-9]/', '', $carrier));
    $group = match (true) {
        str_starts_with($name, 'fedex'), $name === 'federalexpress' => 'fedex',
        str_starts_with($name, 'dhlecommerce'), $name === 'dhlglobalmail' => 'dhlecommerce',
        in_array($name, ['hermes', 'hermesuk', 'evri', 'hermesevri'], true) => 'evri',
        in_array($name, ['osm', 'osmworldwide'], true) => 'osmworldwide',
        in_array($name, ['australiapost', 'auspost'], true) => 'australiapost',
        in_array($name, ['ontrac', 'ontracv3'], true) => 'ontrac',
        in_array($name, ['amazonshipping', 'amazonlogistics'], true) => 'amazonshipping',
        in_array($name, ['lasership', 'veho', 'gofo', 'speedx'], true) => $name,
        default => null,
    };
    return $group !== null && !in_array($group, config()['easypost']['connected_carriers'] ?? [], true);
}

// Shipment IDs change when the editor saves an order.
function packageKey(string $carrier, string $code): string
{
    return hash('sha256', strtoupper(trim($carrier)) . ':' . strtoupper(preg_replace('/\s+/', '', $code)));
}

function attachTracking(array &$orders, ?int $id): void
{
    $sql = 'SELECT package_key, order_id, provider_id, enabled, status, updated_utc, eta, delivered_on, latest_activity
            FROM package_trackers WHERE order_id ' . ($id ? '= ?' : 'IS NOT NULL');
    $s = db()->prepare($sql);
    $s->execute($id ? [$id] : []);
    $rows = [];
    $linked = [];
    foreach ($s as $r) {
        if ($r['provider_id']) {
            $linked[$r['order_id']][$r['package_key']] = true;
        }
        $rows[$r['order_id']][$r['package_key']] = [
            'activity' => $r['latest_activity'] === null ? null : json_decode($r['latest_activity'], true),
            'enabled' => (bool) $r['enabled'], 'status' => $r['status'], 'eta' => $r['eta'],
            'delivered_on' => $r['delivered_on'], 'updated_utc' => $r['updated_utc']
        ];
    }
    foreach ($orders as &$order) {
        foreach ($order['shipments'] as &$shipment) {
            $key = packageKey($shipment['carrier'], $shipment['tracking_number']);
            $manual = !isset($linked[$order['id']][$key]) && manualCarrier($shipment['carrier']);
            $shipment['manual_only'] = $manual;
            $shipment['tracking'] = $manual ? null : ($rows[$order['id']][$key] ?? null);
        }
        unset($shipment);
    }
}

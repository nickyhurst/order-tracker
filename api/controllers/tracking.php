<?php
declare(strict_types=1);

// Commit the local change before contacting EasyPost. Pause and resume stay local.
function changeTracking(array $data): array
{
    trackingSettings();
    $id = intField($data['shipment_id'] ?? null, 'shipment ID');
    if (!is_bool($data['enabled'] ?? null)) {
        fail(422, 'Tracking selection required.');
    }
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $s = $pdo->prepare('SELECT s.*, o.archived, o.status FROM shipments s JOIN orders o ON o.id=s.order_id WHERE s.id=? FOR UPDATE');
        $s->execute([$id]);
        $shipment = $s->fetch();
        if (!$shipment) {
            fail(409, 'Shipment changed. Reload the order.');
        }
        $carrier = trim($shipment['carrier']);
        $code = preg_replace('/\s+/', '', $shipment['tracking_number']);
        if ($carrier === '' || strcasecmp($carrier, 'Other') === 0) {
            fail(422, 'Save a supported carrier first.');
        }
        $key = packageKey($carrier, $code);
        $register = reservePackage($pdo, $shipment, $data, $key, $data['enabled']);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
    $notice = $register ? registerTracker($carrier, $code, ($data['retry'] ?? false) === true, 'easyPostRequest') : null;
    return ['order' => fetchOrders((int) $shipment['order_id'])[0], 'usage' => trackingUsage(), 'notice' => $notice];
}

// Explicitly fetch one already-registered tracker. Never create a reservation here.
function loadActivity(array $data): array
{
    trackingSettings();
    $id = intField($data['shipment_id'] ?? null, 'shipment ID');
    $s = db()->prepare('SELECT order_id, carrier, tracking_number FROM shipments WHERE id=?');
    $s->execute([$id]);
    $shipment = $s->fetch();
    if (!$shipment) {
        fail(409, 'Shipment changed. Reload the page.');
    }
    $key = packageKey($shipment['carrier'], $shipment['tracking_number']);
    $s = db()->prepare('SELECT provider_id FROM package_trackers WHERE package_key=? AND order_id=? AND enabled=1');
    $s->execute([$key, $shipment['order_id']]);
    $provider = $s->fetchColumn();
    if (!$provider) {
        fail(409, 'No active tracker for this shipment.');
    }
    try {
        $tracker = easyPostRequest('retrieve', '', $provider);
    } catch (TrackingFailure $e) {
        fail(502, 'EasyPost lookup failed. ' . $e->getMessage());
    }
    if (!validTracker($tracker) || $tracker['id'] !== $provider ||
        packageKey($tracker['carrier'] ?? '', $tracker['tracking_code'] ?? '') !== $key) {
        fail(502, 'EasyPost returned a different tracker.');
    }
    storeScan($tracker);
    return fetchOrders((int) $shipment['order_id'])[0];
}

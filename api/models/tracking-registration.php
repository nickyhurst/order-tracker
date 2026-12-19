<?php
declare(strict_types=1);

// Called after the reservation commits. Resolve an uncertain registration before creating another.
function registerTracker(string $carrier, string $code, bool $retry, callable $request): ?string
{
    $pdo = db();
    $key = packageKey($carrier, $code);
    $action = $retry ? 'lookup' : 'registration';
    try {
        $tracker = null;
        // Only a complete, empty lookup permits another registration attempt.
        if ($retry) {
            $list = $request('lookup', $carrier, $code);
            $matches = $list['trackers'] ?? null;
            if (!is_array($matches) || !array_is_list($matches) || ($list['has_more'] ?? null) !== false ||
                count($matches) > 1 || ($matches && !is_array($matches[0]))) {
                throw new TrackingFailure('Inconclusive lookup. No new registration sent.');
            }
            $tracker = $matches[0] ?? null;
        }
        if ($tracker === null) {
            $action = 'registration';
            $tracker = $request($action, $carrier, $code);
        }
        if (!validTracker($tracker) || !is_string($tracker['carrier'] ?? null) ||
            !is_string($tracker['tracking_code'] ?? null) ||
            packageKey($tracker['carrier'], $tracker['tracking_code']) !== $key ||
            !empty($tracker['options']['is_return'])) {
            throw new TrackingFailure('Could not verify the carrier, tracking number or environment.');
        }
        $pdo->beginTransaction();
        $link = $pdo->prepare("UPDATE package_trackers SET provider_id=?,enabled=1
            WHERE package_key=? AND status='pending' AND provider_id IS NULL");
        $link->execute([$tracker['id'], $key]);
        if ($link->rowCount() !== 1) {
            throw new TrackingFailure('Reservation changed. Reload this page.');
        }
        storeScan($tracker);
        $pdo->commit();
        return null;
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        $detail = $e instanceof TrackingFailure ? $e->getMessage() : 'Unable to process the tracker. Check server configuration.';
        $notice = "EasyPost $action failed. $detail";
        error_log('Order Tracker ' . config()['environment'] . ' ' . substr($key, 0, 12) . ' ' . $notice);
        $pdo->prepare("UPDATE package_trackers SET status='unconfirmed' WHERE package_key=? AND provider_id IS NULL")
            ->execute([$key]);
        return $notice;
    }
}

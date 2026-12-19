<?php
declare(strict_types=1);

// Registration, manual refresh and webhooks all use the same scan ordering rules.
function latestActivity(array $details): ?array
{
    $latest = null;
    $activity = null;
    foreach ($details as $scan) {
        if (empty($scan['datetime']) || !is_string($scan['datetime'])) continue;
        try {
            $at = new DateTimeImmutable($scan['datetime']);
        } catch (Exception) {
            continue;
        }
        if ($latest && $at < $latest) continue;
        $location = $scan['tracking_location'] ?? [];
        $parts = array_filter([$location['city'] ?? null, $location['state'] ?? null, $location['country'] ?? null], 'is_string');
        $latest = $at;
        $activity = [
            'message' => trim($scan['message'] ?? '') ?: str_replace('_', ' ', $scan['status'] ?? 'Carrier scan'),
            'location' => implode(', ', array_filter($parts)),
            'at' => $at->format(DATE_ATOM),
        ];
    }
    return $activity;
}

function storeScan(array $t): void
{
    $time = new DateTimeImmutable($t['updated_at']);
    $utc = $time->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s.u');
    $eta = empty($t['est_delivery_date']) ? null : substr($t['est_delivery_date'], 0, 10);
    $delivered = null;
    foreach ($t['tracking_details'] ?? [] as $scan) {
        if (($scan['status'] ?? '') === 'delivered' && !empty($scan['datetime'])) {
            $delivered = substr($scan['datetime'], 0, 10);
        }
    }
    $activity = latestActivity($t['tracking_details'] ?? []);
    $json = $activity ? json_encode($activity, JSON_THROW_ON_ERROR) : null;
    // Webhooks can arrive out of order. Keep newer scans and final deliveries.
    $s = db()->prepare("UPDATE package_trackers SET status=?, updated_utc=?, eta=?, delivered_on=?,
        latest_activity=COALESCE(?,latest_activity)
        WHERE provider_id=? AND status <> 'delivered' AND (updated_utc IS NULL OR updated_utc < ?)");
    $s->execute([$t['status'], $utc, $eta, $delivered, $json, $t['id'], $utc]);
    // An existing tracker may already have this exact update from before migration.
    if ($json !== null && !$s->rowCount()) {
        $s = db()->prepare('UPDATE package_trackers SET latest_activity=? WHERE provider_id=? AND status=?
            AND latest_activity IS NULL AND updated_utc <= ?');
        $s->execute([$json, $t['id'], $t['status'], $utc]);
    }
}

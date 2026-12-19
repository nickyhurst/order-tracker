<?php
declare(strict_types=1);

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

require __DIR__ . '/../config/database.php';
require __DIR__ . '/../middleware/http.php';
require __DIR__ . '/../middleware/validation.php';
require __DIR__ . '/../middleware/auth.php';
require __DIR__ . '/../models/orders.php';
require __DIR__ . '/../models/categories.php';
require __DIR__ . '/../models/tracking.php';
require __DIR__ . '/../models/tracking-budget.php';
require __DIR__ . '/../models/easypost.php';
require __DIR__ . '/../models/tracking-registration.php';
require __DIR__ . '/../models/tracking-scans.php';
require __DIR__ . '/../controllers/tracking.php';
require __DIR__ . '/../controllers/easypost-webhook.php';
require __DIR__ . '/../controllers/orders.php';
require __DIR__ . '/../controllers/categories.php';
require __DIR__ . '/../middleware/routes.php';

try {
    $route = trim((string) ($_GET['route'] ?? ''), '/');
    dispatchRequest($_SERVER['REQUEST_METHOD'], $route);
} catch (ApiError $error) {
    respond(['error' => $error->getMessage()], $error->status);
} catch (Throwable $error) {
    error_log('Order Tracker: ' . $error->getMessage());
    respond(['error' => 'Server error. Check the server configuration and logs.'], 500);
}

<?php
declare(strict_types=1);

function dispatchRequest(string $method, string $route): never
{
    // EasyPost authenticates with a webhook signature instead of a browser session.
    if ($method === 'POST' && $route === 'easypost') {
        respond(receiveTracker());
    }

    startSession();
    if ($method === 'GET' && $route === 'session') {
        respond(sessionInfo(user()));
    }

    $environment = $_SERVER['HTTP_X_ORDER_ENVIRONMENT'] ?? null;
    if ($environment !== null && $environment !== config()['environment']) {
        fail(409, 'Environment changed. Reload this page.');
    }
    if ($method !== 'GET') {
        csrf();
    }
    if ($method === 'POST' && $route === 'login') {
        respond(login(body()));
    }
    if (!user()) {
        fail(401, 'Please sign in.');
    }

    if ($method === 'POST' && $route === 'logout') {
        respond(logout());
    }
    if ($route === 'tracking' && $method === 'GET') {
        respond(trackingUsage());
    }
    if ($route === 'tracking' && $method === 'POST') {
        respond(changeTracking(body()));
    }
    if ($route === 'tracking/activity' && $method === 'POST') {
        respond(loadActivity(body()));
    }

    if ($route === 'orders') {
        match ($method) {
            'GET' => respond(fetchOrders()),
            'POST' => respond(saveOrder(body(), null), 201),
            default => fail(404, 'Endpoint not found.'),
        };
    }
    if (preg_match('#^orders/([1-9][0-9]*)$#D', $route, $matches)) {
        $id = intField($matches[1], 'order ID');
        match ($method) {
            'GET' => respond(fetchOrders($id)[0]),
            'PUT' => respond(saveOrder(body(), $id)),
            'PATCH' => respond(changeArchive($id, boolField(body(), 'archived'))),
            'DELETE' => respond(deleteOrder($id)),
            default => fail(404, 'Endpoint not found.'),
        };
    }

    if ($route === 'categories') {
        match ($method) {
            'GET' => respond(categories()),
            'POST' => respond(saveCategory(body(), null), 201),
            default => fail(404, 'Endpoint not found.'),
        };
    }
    if ($method === 'PUT' && preg_match('#^categories/([1-9][0-9]*)$#D', $route, $matches)) {
        respond(saveCategory(body(), intField($matches[1], 'category ID')));
    }

    fail(404, 'Endpoint not found.');
}

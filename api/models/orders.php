<?php
declare(strict_types=1);

function fetchOrders(?int $id = null): array
{
    $pdo = db();
    $params = $id === null ? [] : [$id];
    $query = $pdo->prepare(
        'SELECT o.*, p.name AS category FROM orders o JOIN purchase_types p ON p.id = o.purchase_type_id'
        . ($id === null ? '' : ' WHERE o.id = ?')
        . ' ORDER BY o.order_date DESC, o.id DESC'
    );
    $query->execute($params);
    $orders = $query->fetchAll();
    if (!$orders) {
        if ($id !== null) {
            fail(404, 'Order not found.');
        }
        return [];
    }

    // Index the orders once so each child table needs only one query.
    $positions = [];
    foreach ($orders as $index => &$order) {
        $order['id'] = (int) $order['id'];
        $order['purchase_type_id'] = (int) $order['purchase_type_id'];
        $order['archived'] = (bool) $order['archived'];
        $order['items'] = [];
        $order['shipments'] = [];
        $positions[$order['id']] = $index;
    }
    unset($order);

    foreach (['order_items' => 'items', 'shipments' => 'shipments'] as $table => $key) {
        $rows = $pdo->prepare(
            "SELECT * FROM $table" . ($id === null ? '' : ' WHERE order_id = ?') . ' ORDER BY id ASC'
        );
        $rows->execute($params);
        foreach ($rows as $row) {
            if (!isset($positions[$row['order_id']])) {
                continue;
            }
            $index = $positions[$row['order_id']];
            unset($row['order_id']);
            $row['id'] = (int) $row['id'];
            if (isset($row['quantity'])) {
                $row['quantity'] = (int) $row['quantity'];
            }
            $orders[$index][$key][] = $row;
        }
    }
    if (trackingEnabled()) {
        attachTracking($orders, $id);
    }
    return $orders;
}

function persistOrder(array $order, ?int $id): int
{
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $fields = $order['fields'];
        checkOrderCategory($pdo, $id, $fields['purchase_type_id']);
        if ($id === null) {
            $id = insertOrder($pdo, $fields);
        } else {
            updateOrder($pdo, $id, $fields);
        }
        insertOrderDetails($pdo, $id, $order['items'], $order['shipments']);
        $pdo->commit();
        return $id;
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $error;
    }
}

function checkOrderCategory(PDO $pdo, ?int $id, int $categoryId): void
{
    $previousCategory = null;
    if ($id !== null) {
        $query = $pdo->prepare('SELECT purchase_type_id FROM orders WHERE id = ? FOR UPDATE');
        $query->execute([$id]);
        $existing = $query->fetch();
        if (!$existing) {
            fail(404, 'Order not found.');
        }
        $previousCategory = (int) $existing['purchase_type_id'];
    }

    // An existing order may retain its inactive category, but cannot switch to one.
    $query = $pdo->prepare('SELECT is_active FROM purchase_types WHERE id = ? FOR UPDATE');
    $query->execute([$categoryId]);
    $category = $query->fetch();
    if (!$category || (!$category['is_active'] && $previousCategory !== $categoryId)) {
        fail(422, 'Select an active purchase category.');
    }
}

function insertOrder(PDO $pdo, array $fields): int
{
    $statement = $pdo->prepare(
        'INSERT INTO orders (
            purchase_type_id, retailer, order_number, order_url, order_date,
            status, estimated_delivery, actual_delivery, total, notes
        ) VALUES (
            :purchase_type_id, :retailer, :order_number, :order_url, :order_date,
            :status, :estimated_delivery, :actual_delivery, :total, :notes
        )'
    );
    $statement->execute($fields);
    return (int) $pdo->lastInsertId();
}

function updateOrder(PDO $pdo, int $id, array $fields): void
{
    $statement = $pdo->prepare(
        'UPDATE orders SET purchase_type_id = :purchase_type_id, retailer = :retailer,
            order_number = :order_number, order_url = :order_url, order_date = :order_date,
            status = :status, estimated_delivery = :estimated_delivery,
            actual_delivery = :actual_delivery, total = :total, notes = :notes
         WHERE id = :id'
    );
    $statement->execute(['id' => $id] + $fields);

    // The editor submits the complete item and shipment lists on every save.
    foreach (['order_items', 'shipments'] as $table) {
        $pdo->prepare("DELETE FROM $table WHERE order_id = ?")->execute([$id]);
    }
}

function insertOrderDetails(PDO $pdo, int $id, array $items, array $shipments): void
{
    $statement = $pdo->prepare(
        'INSERT INTO order_items (order_id, name, quantity, unit_price)
         VALUES (:order_id, :name, :quantity, :unit_price)'
    );
    foreach ($items as $item) {
        $statement->execute(['order_id' => $id] + $item);
    }

    $statement = $pdo->prepare(
        'INSERT INTO shipments (order_id, carrier, tracking_number, tracking_url, delivery_date)
         VALUES (:order_id, :carrier, :tracking_number, :tracking_url, :delivery_date)'
    );
    foreach ($shipments as $shipment) {
        $statement->execute(['order_id' => $id] + $shipment);
    }
}

function setOrderArchived(int $id, bool $archived): void
{
    $statement = db()->prepare('UPDATE orders SET archived = ? WHERE id = ?');
    $statement->execute([(int) $archived, $id]);
}

function removeOrder(int $id): bool
{
    $statement = db()->prepare('DELETE FROM orders WHERE id = ?');
    $statement->execute([$id]);
    return $statement->rowCount() > 0;
}

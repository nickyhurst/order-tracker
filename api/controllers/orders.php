<?php
declare(strict_types=1);

const STATUSES = [
    'Ordered', 'Processing', 'Partially Shipped', 'Shipped',
    'Out for Delivery', 'Delivered', 'Cancelled', 'Returned',
];

function validateOrder(array $data): array
{
    $category = intField($data['purchase_type_id'] ?? null, 'purchase type');
    $status = strField($data, 'status', 40, true);
    if (!in_array($status, STATUSES, true)) {
        fail(422, 'Invalid status.');
    }

    $fields = [
        'purchase_type_id' => $category,
        'retailer' => strField($data, 'retailer', 160, true),
        'order_number' => strField($data, 'order_number', 160),
        'order_url' => urlField($data, 'order_url'),
        'order_date' => dateField($data, 'order_date', true),
        'status' => $status,
        'estimated_delivery' => dateField($data, 'estimated_delivery'),
        'actual_delivery' => dateField($data, 'actual_delivery'),
        'total' => moneyField($data, 'total'),
        'notes' => strField($data, 'notes', 12000),
    ];

    $items = $data['items'] ?? null;
    $shipments = $data['shipments'] ?? [];
    if (!is_array($items) || !array_is_list($items) || count($items) < 1 || count($items) > 200) {
        fail(422, 'Provide 1–200 items.');
    }
    if (!is_array($shipments) || !array_is_list($shipments) || count($shipments) > 100) {
        fail(422, 'Maximum 100 shipments.');
    }

    return [
        'fields' => $fields,
        'items' => array_map('validateOrderItem', $items),
        'shipments' => array_map('validateShipment', $shipments),
    ];
}

function validateOrderItem(mixed $item): array
{
    if (!is_array($item)) {
        fail(422, 'Invalid item.');
    }
    return [
        'name' => strField($item, 'name', 255, true),
        'quantity' => intField($item['quantity'] ?? null, 'quantity', 100000),
        'unit_price' => moneyField($item, 'unit_price'),
    ];
}

function validateShipment(mixed $shipment): array
{
    if (!is_array($shipment)) {
        fail(422, 'Invalid shipment.');
    }
    return [
        'carrier' => strField($shipment, 'carrier', 100),
        'tracking_number' => strField($shipment, 'tracking_number', 255, true),
        'tracking_url' => urlField($shipment, 'tracking_url'),
        'delivery_date' => dateField($shipment, 'delivery_date'),
    ];
}

function saveOrder(array $data, ?int $id): array
{
    $order = validateOrder($data);
    $savedId = persistOrder($order, $id);
    return fetchOrders($savedId)[0];
}

function changeArchive(int $id, bool $archived): array
{
    setOrderArchived($id, $archived);
    return fetchOrders($id)[0];
}

function deleteOrder(int $id): array
{
    if (!removeOrder($id)) {
        fail(404, 'Order not found.');
    }
    return ['ok' => true];
}

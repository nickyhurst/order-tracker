<?php
declare(strict_types=1);
const STATUSES = ['Ordered','Processing','Partially Shipped','Shipped','Out for Delivery','Delivered','Cancelled','Returned'];
function fetchOrders(?int $id = null): array {
    $pdo = db();
    $s = $pdo->prepare('SELECT o.*, p.name AS category FROM orders o JOIN purchase_types p ON p.id=o.purchase_type_id' . ($id ? ' WHERE o.id=?' : '') . ' ORDER BY o.order_date DESC, o.id DESC');
    $s->execute($id ? [$id] : []);
    $orders = $s->fetchAll();
    if ($id && !$orders) fail(404,'Order not found.');
    if (!$orders) return [];
    $map = [];
    foreach ($orders as $i => &$o) {
        $o['id'] = (int)$o['id']; $o['purchase_type_id'] = (int)$o['purchase_type_id']; $o['archived'] = (bool)$o['archived'];
        $o['items'] = []; $o['shipments'] = []; $map[$o['id']] = $i;
    }
    unset($o);
    foreach (['order_items'=>'items','shipments'=>'shipments'] as $table=>$key) {
        $stmt = $pdo->prepare("SELECT * FROM $table" . ($id ? ' WHERE order_id=?' : '') . ' ORDER BY id ASC');
        $stmt->execute($id ? [$id] : []);
        foreach ($stmt as $row) {
            if (!isset($map[$row['order_id']])) continue;
            $row['id']=(int)$row['id'];
            if (isset($row['quantity'])) $row['quantity']=(int)$row['quantity'];
            $index = $map[$row['order_id']];
            unset($row['order_id']);
            $orders[$index][$key][] = $row;
        }
    }
    return $orders;
}
function saveOrder(array $d, ?int $id): array {
    $type = intField($d['purchase_type_id'] ?? null,'purchase type');
    $status = strField($d,'status',40,true);
    if (!in_array($status,STATUSES,true)) fail(422,'Invalid status.');
    $values = [$type,strField($d,'retailer',160,true),strField($d,'order_number',160),urlField($d,'order_url'),dateField($d,'order_date',true),$status,dateField($d,'estimated_delivery'),dateField($d,'actual_delivery'),moneyField($d,'total'),strField($d,'notes',12000)];
    $items = $d['items'] ?? null; $shipments = $d['shipments'] ?? [];
    if (!is_array($items) || !array_is_list($items) || count($items)<1 || count($items)>200) fail(422,'Provide 1–200 items.');
    if (!is_array($shipments) || !array_is_list($shipments) || count($shipments)>100) fail(422,'Maximum 100 shipments.');
    $itemRows = []; $shipmentRows = [];
    foreach ($items as $i) {
        if (!is_array($i)) fail(422,'Invalid item.');
        $itemRows[] = [strField($i,'name',255,true),intField($i['quantity'] ?? null,'quantity',100000),moneyField($i,'unit_price')];
    }
    foreach ($shipments as $s) {
        if (!is_array($s)) fail(422,'Invalid shipment.');
        $shipmentRows[] = [strField($s,'carrier',100),strField($s,'tracking_number',255,true),urlField($s,'tracking_url'),dateField($s,'delivery_date')];
    }
    $pdo = db(); $pdo->beginTransaction();
    try {
        $existing = null;
        if ($id) {
            $s = $pdo->prepare('SELECT purchase_type_id FROM orders WHERE id=? FOR UPDATE'); $s->execute([$id]); $existing=$s->fetch();
            if (!$existing) fail(404,'Order not found.');
        }
        $s=$pdo->prepare('SELECT is_active FROM purchase_types WHERE id=? FOR UPDATE'); $s->execute([$type]); $cat=$s->fetch();
        if (!$cat || (!$cat['is_active'] && (int)($existing['purchase_type_id'] ?? 0) !== $type)) fail(422,'Select an active purchase category.');
        if ($id) {
            $s=$pdo->prepare('UPDATE orders SET purchase_type_id=?,retailer=?,order_number=?,order_url=?,order_date=?,status=?,estimated_delivery=?,actual_delivery=?,total=?,notes=? WHERE id=?');
            $s->execute([...$values,$id]);
            foreach (['order_items','shipments'] as $t) { $s=$pdo->prepare("DELETE FROM $t WHERE order_id=?"); $s->execute([$id]); }
        } else {
            $s=$pdo->prepare('INSERT INTO orders(purchase_type_id,retailer,order_number,order_url,order_date,status,estimated_delivery,actual_delivery,total,notes) VALUES(?,?,?,?,?,?,?,?,?,?)');
            $s->execute($values); $id=(int)$pdo->lastInsertId();
        }
        $s=$pdo->prepare('INSERT INTO order_items(order_id,name,quantity,unit_price) VALUES(?,?,?,?)');
        foreach ($itemRows as $row) $s->execute([$id,...$row]);
        $s=$pdo->prepare('INSERT INTO shipments(order_id,carrier,tracking_number,tracking_url,delivery_date) VALUES(?,?,?,?,?)');
        foreach ($shipmentRows as $row) $s->execute([$id,...$row]);
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $e; }
    return fetchOrders($id)[0];
}

<?php
declare(strict_types=1);
function changeArchive(int $id, bool $archived): array {
    $s=db()->prepare('UPDATE orders SET archived=? WHERE id=?'); $s->execute([(int)$archived,$id]);
    return fetchOrders($id)[0];
}
function deleteOrder(int $id): array {
    $s=db()->prepare('DELETE FROM orders WHERE id=?'); $s->execute([$id]);
    if (!$s->rowCount()) fail(404,'Order not found.');
    return ['ok'=>true];
}

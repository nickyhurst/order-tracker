<?php
declare(strict_types=1);

function categories(): array
{
    $rows = db()->query('SELECT id, name, is_active FROM purchase_types ORDER BY name');
    return array_map(static fn(array $row): array => [
        'id' => (int) $row['id'],
        'name' => $row['name'],
        'is_active' => (bool) $row['is_active'],
    ], $rows->fetchAll());
}

function persistCategory(string $name, bool $active, ?int $id): void
{
    $pdo = db();
    if ($id === null) {
        $statement = $pdo->prepare('INSERT INTO purchase_types (name, is_active) VALUES (?, ?)');
        $statement->execute([$name, (int) $active]);
        return;
    }

    $statement = $pdo->prepare('UPDATE purchase_types SET name = ?, is_active = ? WHERE id = ?');
    $statement->execute([$name, (int) $active, $id]);

    // An unchanged MySQL row can report zero affected rows even when it exists.
    $check = $pdo->prepare('SELECT id FROM purchase_types WHERE id = ?');
    $check->execute([$id]);
    if (!$check->fetch()) {
        fail(404, 'Category not found.');
    }
}

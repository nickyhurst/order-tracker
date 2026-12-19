<?php
declare(strict_types=1);

function saveCategory(array $data, ?int $id): array
{
    $name = strField($data, 'name', 100, true);
    $active = boolField($data, 'is_active', true);

    try {
        persistCategory($name, $active, $id);
    } catch (PDOException $error) {
        // MySQL duplicate key.
        if (($error->errorInfo[1] ?? 0) === 1062) {
            fail(409, 'A category with that name already exists.');
        }
        throw $error;
    }
    return categories();
}

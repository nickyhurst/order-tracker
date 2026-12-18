<?php
declare(strict_types=1);
function categories(): array {
    return array_map(fn($r)=>['id'=>(int)$r['id'],'name'=>$r['name'],'is_active'=>(bool)$r['is_active']],db()->query('SELECT * FROM purchase_types ORDER BY name')->fetchAll());
}
function saveCategory(array $d, ?int $id): array {
    $name = strField($d,'name',100,true); $active=boolField($d,'is_active',true);
    try {
        if ($id) {
            $s=db()->prepare('UPDATE purchase_types SET name=?,is_active=? WHERE id=?'); $s->execute([$name,(int)$active,$id]);
            $s=db()->prepare('SELECT id FROM purchase_types WHERE id=?'); $s->execute([$id]); if (!$s->fetch()) fail(404,'Category not found.');
        } else {
            $s=db()->prepare('INSERT INTO purchase_types(name,is_active) VALUES(?,?)'); $s->execute([$name,(int)$active]);
        }
    } catch (PDOException $e) { if (($e->errorInfo[1] ?? 0) === 1062) fail(409,'A category with that name already exists.'); throw $e; }
    return categories();
}

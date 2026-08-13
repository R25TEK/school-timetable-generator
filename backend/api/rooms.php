<?php
session_start();
require_once __DIR__ . '/../includes/db.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/helpers.php';
require_login();

$method = $_SERVER['REQUEST_METHOD'];
$id = $_GET['id'] ?? null;

switch ($method) {
    case 'GET':
        $rows = db()->query('SELECT * FROM rooms ORDER BY name')->fetchAll(PDO::FETCH_ASSOC);
        respond($rows);
        break;

    case 'POST':
        $in = read_input();
        if (empty($in['name'])) error_out('Name is required', 422);
        $stmt = db()->prepare('INSERT INTO rooms (name, capacity) VALUES (?, ?)');
        $stmt->execute([$in['name'], $in['capacity'] ?? 30]);
        respond(['ok' => true, 'id' => (int)db()->lastInsertId()], 201);
        break;

    case 'PUT':
        $in = read_input();
        if (!$id) error_out('Missing id', 422);
        $stmt = db()->prepare('UPDATE rooms SET name = ?, capacity = ? WHERE id = ?');
        $stmt->execute([$in['name'], $in['capacity'] ?? 30, $id]);
        respond(['ok' => true]);
        break;

    case 'DELETE':
        if (!$id) error_out('Missing id', 422);
        db()->prepare('DELETE FROM rooms WHERE id = ?')->execute([$id]);
        respond(['ok' => true]);
        break;
}
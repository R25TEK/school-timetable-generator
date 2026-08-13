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
        // WHY: JOIN rooms to get room_name for display; LEFT JOIN so classes without room still appear
        $rows = db()->query("
            SELECT cl.*, r.name AS room_name
            FROM classes cl
            LEFT JOIN rooms r ON r.id = cl.room_id
            ORDER BY cl.name
        ")->fetchAll(PDO::FETCH_ASSOC);
        respond($rows);
        break;

    case 'POST':
        $in = read_input();
        if (empty($in['name']) || empty($in['room_id'])) error_out('Name and room_id are required', 422);
        $stmt = db()->prepare('INSERT INTO classes (name, room_id) VALUES (?, ?)');
        $stmt->execute([$in['name'], $in['room_id']]);
        respond(['ok' => true, 'id' => (int)db()->lastInsertId()], 201);
        break;

    case 'PUT':
        $in = read_input();
        if (!$id) error_out('Missing id', 422);
        $stmt = db()->prepare('UPDATE classes SET name = ?, room_id = ? WHERE id = ?');
        $stmt->execute([$in['name'], $in['room_id'], $id]);
        respond(['ok' => true]);
        break;

    case 'DELETE':
        if (!$id) error_out('Missing id', 422);
        db()->prepare('DELETE FROM classes WHERE id = ?')->execute([$id]);
        respond(['ok' => true]);
        break;
}
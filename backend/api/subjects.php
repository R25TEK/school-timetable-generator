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
        // WHY: JOIN classes to get class_name for display; LEFT JOIN so subjects without class still appear
        $rows = db()->query("
            SELECT s.*, c.name AS class_name
            FROM subjects s
            LEFT JOIN classes c ON c.id = s.class_id
            ORDER BY s.name
        ")->fetchAll(PDO::FETCH_ASSOC);
        respond($rows);
        break;

    case 'POST':
        $in = read_input();
        if (empty($in['name']) || empty($in['code']) || empty($in['class_id'])) error_out('Name, code, and class_id are required', 422);
        $stmt = db()->prepare('INSERT INTO subjects (name, code, weekly_hours, class_id) VALUES (?, ?, ?, ?)');
        $stmt->execute([$in['name'], $in['code'], $in['weekly_hours'] ?? 3, $in['class_id']]);
        respond(['ok' => true, 'id' => (int)db()->lastInsertId()], 201);
        break;

    case 'PUT':
        $in = read_input();
        if (!$id) error_out('Missing id', 422);
        $stmt = db()->prepare('UPDATE subjects SET name = ?, code = ?, weekly_hours = ?, class_id = ? WHERE id = ?');
        $stmt->execute([$in['name'], $in['code'], $in['weekly_hours'] ?? 3, $in['class_id'], $id]);
        respond(['ok' => true]);
        break;

    case 'DELETE':
        if (!$id) error_out('Missing id', 422);
        db()->prepare('DELETE FROM subjects WHERE id = ?')->execute([$id]);
        respond(['ok' => true]);
        break;
}
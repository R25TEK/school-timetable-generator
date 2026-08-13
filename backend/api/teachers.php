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
        // WHY: LEFT JOIN so teachers with no subjects still appear.
        $rows = db()->query("
            SELECT t.*,
                   GROUP_CONCAT(DISTINCT s.id) AS subject_ids,
                   GROUP_CONCAT(DISTINCT s.name) AS subject_names
            FROM teachers t
            LEFT JOIN teacher_subject ts ON ts.teacher_id = t.id
            LEFT JOIN subjects s ON s.id = ts.subject_id
            GROUP BY t.id
            ORDER BY t.name
        ")->fetchAll(PDO::FETCH_ASSOC);
        // Convert "1,2,3" strings to arrays
        foreach ($rows as &$r) {
            $r['subject_ids'] = $r['subject_ids'] ? array_map('intval', explode(',', $r['subject_ids'])) : [];
            $r['subject_names'] = $r['subject_names'] ? explode(',', $r['subject_names']) : [];
        }
        respond($rows);
        break;

    case 'POST':
        $in = read_input();
        if (empty($in['name']) || empty($in['email'])) error_out('Name and email are required', 422);
        $stmt = db()->prepare('INSERT INTO teachers (name, email, max_hours_per_week) VALUES (?, ?, ?)');
        $stmt->execute([$in['name'], $in['email'], $in['max_hours_per_week'] ?? 40]);
        respond(['ok' => true, 'id' => (int)db()->lastInsertId()], 201);
        break;

    case 'PUT':
        $in = read_input(); // WHY: read_input() must be called in PUT case before using $in (fixes brief template bug)
        if (!$id) error_out('Missing id', 422);
        $stmt = db()->prepare('UPDATE teachers SET name = ?, email = ?, max_hours_per_week = ? WHERE id = ?');
        $stmt->execute([$in['name'], $in['email'], $in['max_hours_per_week'] ?? 40, $id]);
        respond(['ok' => true]);
        break;

    case 'DELETE':
        if (!$id) error_out('Missing id', 422);
        db()->prepare('DELETE FROM teachers WHERE id = ?')->execute([$id]);
        respond(['ok' => true]);
        break;
}
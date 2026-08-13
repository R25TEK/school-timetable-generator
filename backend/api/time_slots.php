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
        $rows = db()->query('SELECT id, day_of_week, period_number, start_time, end_time FROM time_slots ORDER BY day_of_week, period_number')->fetchAll(PDO::FETCH_ASSOC);
        respond($rows);
        break;

    case 'POST':
        $in = read_input();
        $day = $in['day_of_week'] ?? null;
        $period = $in['period_number'] ?? null;
        if ($day === null || $period === null || empty($in['start_time']) || empty($in['end_time'])) error_out('day_of_week, period_number, start_time, and end_time are required', 422);
        if ($day < 1 || $day > 5) error_out('day_of_week must be 1-5 (Mon-Fri)', 422);
        if ($period < 1 || $period > 8) error_out('period_number must be 1-8', 422);
        $stmt = db()->prepare('INSERT INTO time_slots (day_of_week, period_number, start_time, end_time) VALUES (?, ?, ?, ?)');
        $stmt->execute([$day, $period, $in['start_time'], $in['end_time']]);
        respond(['ok' => true, 'id' => (int)db()->lastInsertId()], 201);
        break;

    case 'PUT':
        $in = read_input();
        if (!$id) error_out('Missing id', 422);
        // WHY: day_of_week and period_number are immutable — they define the slot's identity. Only start_time/end_time can change.
        $stmt = db()->prepare('UPDATE time_slots SET start_time = ?, end_time = ? WHERE id = ?');
        $stmt->execute([$in['start_time'], $in['end_time'], $id]);
        respond(['ok' => true]);
        break;

    case 'DELETE':
        if (!$id) error_out('Missing id', 422);
        db()->prepare('DELETE FROM time_slots WHERE id = ?')->execute([$id]);
        respond(['ok' => true]);
        break;
}
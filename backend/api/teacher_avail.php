<?php
session_start();
require_once __DIR__ . '/../includes/db.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/helpers.php';
require_login();

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        // WHY: Returns blocked slot IDs for a teacher — needed by AvailabilityManager UI
        // to show which cells are already marked unavailable.
        $teacher_id = $_GET['teacher_id'] ?? null;
        if (!$teacher_id) error_out('teacher_id is required', 422);
        $rows = db()->prepare('SELECT time_slot_id FROM teacher_avail WHERE teacher_id = ?');
        $rows->execute([$teacher_id]);
        respond($rows->fetchAll(PDO::FETCH_COLUMN));
        break;

    case 'POST':
        $in = read_input();
        $teacher_id = $in['teacher_id'] ?? null;
        $time_slot_id = $in['time_slot_id'] ?? null;
        if (!$teacher_id || !$time_slot_id) error_out('teacher_id and time_slot_id are required', 422);
        // WHY: ON DUPLICATE KEY UPDATE makes this idempotent — safe to call multiple times.
        // WHY: FK violation (unknown teacher_id/time_slot_id) throws a PDOException. We catch it
        // so the client gets clean JSON, not a raw PHP fatal.
        try {
            $stmt = db()->prepare('INSERT INTO teacher_avail (teacher_id, time_slot_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE teacher_id = teacher_id');
            $stmt->execute([$teacher_id, $time_slot_id]);
        } catch (PDOException $e) {
            error_out('Invalid teacher_id or time_slot_id', 409);
        }
        respond(['ok' => true]);
        break;

    case 'DELETE':
        $teacher_id = $_GET['teacher_id'] ?? null;
        $time_slot_id = $_GET['time_slot_id'] ?? null;
        if (!$teacher_id || !$time_slot_id) error_out('teacher_id and time_slot_id are required', 422);
        db()->prepare('DELETE FROM teacher_avail WHERE teacher_id = ? AND time_slot_id = ?')->execute([$teacher_id, $time_slot_id]);
        respond(['ok' => true]);
        break;

    default:
        error_out('Method not allowed', 405);
        break;
}
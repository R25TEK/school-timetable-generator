<?php
session_start();
require_once __DIR__ . '/../includes/db.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/helpers.php';
require_login();

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'POST':
        $in = read_input();
        $teacher_id = $in['teacher_id'] ?? null;
        $subject_id = $in['subject_id'] ?? null;
        if (!$teacher_id || !$subject_id) error_out('teacher_id and subject_id are required', 422);
        // WHY: ON DUPLICATE KEY UPDATE makes this idempotent — safe to call multiple times.
        // WHY: FK violation (unknown teacher_id/subject_id) throws a PDOException. We catch it
        // so the client gets clean JSON, not a raw PHP fatal.
        try {
            $stmt = db()->prepare('INSERT INTO teacher_subject (teacher_id, subject_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE teacher_id = teacher_id');
            $stmt->execute([$teacher_id, $subject_id]);
        } catch (PDOException $e) {
            error_out('Invalid teacher_id or subject_id', 409);
        }
        respond(['ok' => true]);
        break;

    case 'DELETE':
        $teacher_id = $_GET['teacher_id'] ?? null;
        $subject_id = $_GET['subject_id'] ?? null;
        if (!$teacher_id || !$subject_id) error_out('teacher_id and subject_id are required', 422);
        db()->prepare('DELETE FROM teacher_subject WHERE teacher_id = ? AND subject_id = ?')->execute([$teacher_id, $subject_id]);
        respond(['ok' => true]);
        break;

    default:
        error_out('Method not allowed', 405);
        break;
}
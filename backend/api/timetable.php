<?php
session_start();
require_once __DIR__ . '/../includes/db.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/helpers.php';
require_login();

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        // WHY: Returns all timetable entries joined with human-readable names.
        // The frontend renders this data directly into the timetable grid.
        $rows = db()->query("
            SELECT te.*,
                   c.name AS class_name,
                   s.name AS subject_name,
                   s.code AS subject_code,
                   t.name AS teacher_name,
                   r.name AS room_name,
                   ts.day_of_week,
                   ts.period_number,
                   ts.start_time,
                   ts.end_time
            FROM timetable_entries te
            JOIN classes c ON c.id = te.class_id
            JOIN subjects s ON s.id = te.subject_id
            JOIN teachers t ON t.id = te.teacher_id
            JOIN rooms r ON r.id = te.room_id
            JOIN time_slots ts ON ts.id = te.time_slot_id
            ORDER BY ts.day_of_week, ts.period_number
        ")->fetchAll(PDO::FETCH_ASSOC);
        respond($rows);
        break;

    case 'POST':
        // WHY: Manual entry placement — checks for UNIQUE constraint violations
        // (teacher/class/room already booked in this slot) and returns clean 409 JSON.
        $in = read_input();
        $required = ['class_id', 'subject_id', 'teacher_id', 'room_id', 'time_slot_id'];
        foreach ($required as $f) {
            if (empty($in[$f])) error_out("Missing $f", 422);
        }
        try {
            $stmt = db()->prepare(
                'INSERT INTO timetable_entries (class_id, subject_id, teacher_id, room_id, time_slot_id)
                 VALUES (?, ?, ?, ?, ?)'
            );
            $stmt->execute([$in['class_id'], $in['subject_id'], $in['teacher_id'], $in['room_id'], $in['time_slot_id']]);
            respond(['ok' => true, 'id' => (int)db()->lastInsertId()], 201);
        } catch (PDOException $e) {
            // WHY: UNIQUE constraint violation = a conflict rule was broken.
            // Translate the raw DB error into a clean message for the UI.
            error_out('Conflict: teacher, class, or room already booked in this slot', 409);
        }
        break;

    case 'PUT':
        // WHY: Move an existing entry to a new slot/teacher/room.
        // Same UNIQUE constraint check as POST — if the new position conflicts,
        // the DB rejects it and we return a clean 409.
        $in = read_input();
        $id = $_GET['id'] ?? null;
        if (!$id) error_out('Missing id', 422);
        try {
            $stmt = db()->prepare(
                'UPDATE timetable_entries
                 SET class_id = ?, subject_id = ?, teacher_id = ?, room_id = ?, time_slot_id = ?
                 WHERE id = ?'
            );
            $stmt->execute([
                $in['class_id'], $in['subject_id'], $in['teacher_id'],
                $in['room_id'], $in['time_slot_id'], $id
            ]);
            respond(['ok' => true]);
        } catch (PDOException $e) {
            error_out('Conflict: teacher, class, or room already booked in this slot', 409);
        }
        break;

    case 'DELETE':
        $id = $_GET['id'] ?? null;
        if (!$id) error_out('Missing id', 422);
        db()->prepare('DELETE FROM timetable_entries WHERE id = ?')->execute([$id]);
        respond(['ok' => true]);
        break;

    default:
        error_out('Method not allowed', 405);
        break;
}

<?php
session_start();
require_once __DIR__ . '/../includes/db.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/scheduler.php';
require_login();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
    exit;
}

$pdo = db();

// WHY: All-or-nothing. If the scheduler throws mid-way we don't leave the
// timetable half-written. Clearing entries is only safe inside the same
// transaction as the insert, so a failure rolls the whole run back.
$pdo->beginTransaction();
try {
    $pdo->exec('DELETE FROM timetable_entries');
    $scheduler = new TimetableScheduler($pdo);
    $result = $scheduler->generate();

    $stmt = $pdo->prepare(
        'INSERT INTO timetable_entries (class_id, subject_id, teacher_id, room_id, time_slot_id)
         VALUES (?, ?, ?, ?, ?)'
    );
    foreach ($result['placements'] as $p) {
        $stmt->execute([
            $p['class_id'], $p['subject_id'], $p['teacher_id'], $p['room_id'], $p['time_slot_id'],
        ]);
    }
    $pdo->commit();
} catch (Exception $e) {
    $pdo->rollBack();
    http_response_code(500);
    echo json_encode(['error' => 'Generation failed: ' . $e->getMessage()]);
    exit;
}

echo json_encode([
    'ok' => true,
    'placed' => $result['placed'],
    'unplaced' => $result['unplaced'],
    'violations' => $result['violations'],
]);

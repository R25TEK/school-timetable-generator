<?php
// WHY: Single PDO instance everywhere. ERRMODE_EXCEPTION turns SQL errors
// into catchable exceptions so the API never leaks raw error text.
function db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $pdo = new PDO(
            'mysql:host=127.0.0.1;port=3307;dbname=timetable;charset=utf8mb4',
            'root', '',
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
        );
    }
    return $pdo;
}
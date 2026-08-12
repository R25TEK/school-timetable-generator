<?php
session_start();
header('Content-Type: application/json');
require_once __DIR__ . '/../includes/db.php';

$in = json_decode(file_get_contents('php://input'), true);
$username = $in['username'] ?? '';
$password = $in['password'] ?? '';

$stmt = db()->prepare('SELECT id, name, username FROM admins WHERE username = ? AND password = ?');
$stmt->execute([$username, $password]);
$user = $stmt->fetch(PDO::FETCH_ASSOC);

// WHY: We compare the whole row match (username+password) in SQL so a
// wrong username and a wrong password give the same 401 — no user enumeration.
if (!$user) {
    http_response_code(401);
    echo json_encode(['error' => 'Invalid credentials']);
    exit;
}

$_SESSION['user_id'] = $user['id'];
echo json_encode(['ok' => true, 'user' => $user]);
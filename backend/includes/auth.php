<?php
// WHY: Every API call except login/logout needs a session guard. Centralising
// it here keeps endpoints thin and consistent.
function require_login(): void {
    if (!isset($_SESSION['user_id'])) {
        http_response_code(401);
        header('Content-Type: application/json');
        echo json_encode(['error' => 'Not authenticated']);
        exit;
    }
}